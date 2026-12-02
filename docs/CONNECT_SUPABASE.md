# Connect Supabase (two projects)

**PRD §6, §26, §27.** Vatavriksha needs **two independent Supabase PostgreSQL projects**: **UAM** `vvft-uam` + **VVFT** `vvft-family-tree`. Separate credentials. No cross-DB FKs. No service-role key in browser. **Prisma must not bypass RLS.** No third project for TOTP.

This guide gets you from zero to `GET /api/health` + `prisma migrate deploy` + connectivity check. **A local `.env` (gitignored) skeleton has been created; no secrets committed; generated app secrets written, not echoed.**

---

## 0. Prerequisites

- Node 20+; `npm install` already run. Prisma clients generated (`npx prisma generate ...`).
- A **Supabase account + organization**.
- **Supabase CLI** (optional; auto mode): `npx supabase login` **or** set `SUPABASE_ACCESS_TOKEN` (https://supabase.com/dashboard/account/tokens). `SUPABASE_ORG_ID` from `npx supabase orgs list`. **Do not paste tokens into repo files; `.env` is gitignored; `SUPABASE_ACCESS_TOKEN` is separate from app env.**

---

## Option A — Automated CLI (`scripts/setup-supabase.ps1`, Windows PowerShell 7+)

```powershell
npx supabase login                                   # interactive, once
$env:SUPABASE_ORG_ID = "<org-id-from `npx supabase orgs list`>"
pwsh scripts/setup-supabase.ps1                      # creates both projects + fills .env + prints next steps
# or, if you already created projects:
pwsh scripts/setup-supabase.ps1 -SkipCreate
```

> Script uses `npx supabase projects create ... --org-id --region --db-password`. **Choose a valid region** (`us-east-1`, `eu-west-1`, …; not literally `any` on CLI; list via dashboard/`npx supabase regions` if available). **Untested against your account — verify `npx supabase orgs list` first.** It writes generated app-role passwords + `SESSION_SECRET`/`ENCRYPTION_KEY`/`JOB_WORKER_SECRET` to local `.env` (not echoed, not committed). **No `SUPABASE_ACCESS_TOKEN` written to `.env`.**

Then complete `.env` (below) + run migrations + roles + verify (below). **If CLI project creation fails, use Option B.**

## Option B — Manual dashboard (most reliable)

1. **Create project UAM** `vvft-uam`; note **database password**; pick region; save project ref.
2. **Create project VVFT** `vvft-family-tree`; note database password; same org; pick region.
3. For each, copy from **Project Settings → API**: `Project URL`, `anon` key, `service_role` key (server-only!).
4. Copy **Database → Connection string**: 
   - **Pooled** (Supavisor, transaction mode, `pgbouncer=true`, port **6543**) → runtime `*_DATABASE_URL`. 
   - **Direct** (port **5432**) → migrations `*_DIRECT_URL`. 
   - Pooled username format `<role>.<project-ref>`; password = DB password (or app-role password after step below).

---

## 1. Fill local `.env` (gitignored; never commit)

`.env` exists. Set (names from `.env.example`):

```env
# UAM project (vvft-uam)
UAM_SUPABASE_URL=https://<uam-ref>.supabase.co
UAM_SUPABASE_ANON_KEY=<uam anon>
UAM_SUPABASE_SERVICE_ROLE_KEY=<uam service_role>      # SERVER-SIDE ONLY; never VITE_*; not for DB queries
UAM_DATABASE_URL=postgresql://uam_app.<uam-ref>:<app-pw>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1
UAM_DIRECT_URL=postgresql://postgres.<uam-ref>:<uam-db-pw>@aws-0-<region>.pooler.supabase.com:5432/postgres
# (or direct host db.<uam-ref>.supabase.co:5432)

# VVFT project (vvft-family-tree)
VVFT_SUPABASE_URL=https://<vvft-ref>.supabase.co
VVFT_SUPABASE_ANON_KEY=<vvft anon>
VVFT_SUPABASE_SERVICE_ROLE_KEY=<vvft service_role>    # SERVER-SIDE ONLY
VVFT_DATABASE_URL=postgresql://vvft_app.<vvft-ref>:<app-pw>@aws-0-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1
VVFT_DIRECT_URL=postgresql://postgres.<vvft-ref>:<vvft-db-pw>@aws-0-<region>.pooler.supabase.com:5432/postgres

# Frontend (non-secret only)
VITE_UAM_SUPABASE_URL=https://<uam-ref>.supabase.co
VITE_UAM_SUPABASE_ANON_KEY=<uam anon>
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

**`UAM_APP_DB_PASSWORD`/`VVFT_APP_DB_PASSWORD`** in `.env` are for `ALTER ROLE ... PASSWORD`; the generated values match nothing in Supabase until you set them (next). Keep `UAM_DATABASE_URL`/`VVFT_DATABASE_URL` runtime password = app-role password. 

**service_role key:** server-side only; **not** for Prisma queries (bypasses RLS); used only for Supabase Auth admin ops. **`postgres` superuser also bypasses RLS → don't use for runtime `*_DATABASE_URL`; use `uam_app`/`vvft_app`.** `*_DIRECT_URL` (migrations) uses `postgres`/direct; not runtime.

## 2. Generate Prisma clients

```bash
npx prisma generate --schema prisma/uam/schema.prisma
npx prisma generate --schema prisma/vvft/schema.prisma
```

## 3. Apply migrations (independent histories; **not** per request; **not** applied automatically)

```bash
npx prisma migrate deploy --schema prisma/uam/schema.prisma     # uses UAM_DIRECT_URL
npx prisma migrate deploy --schema prisma/vvft/schema.prisma    # uses VVFT_DIRECT_URL
```

Applies `..._init` + `..._rls_constraints`. **RLS enabled everywhere; append-only; etc.** 

## 4. Create least-privilege app DB role + password (out-of-band; NOBYPASSRLS; **not** in migration)

Migration already `CREATE ROLE uam_app/vvft_app NOLOGIN`. Set login + password + grants (needs `psql`, or run SQL in Supabase SQL editor):

```sql
ALTER ROLE uam_app WITH LOGIN PASSWORD '<UAM_APP_DB_PASSWORD>';   ALTER ROLE uam_app NOBYPASSRLS;
ALTER ROLE vvft_app WITH LOGIN PASSWORD '<VVFT_APP_DB_PASSWORD>'; ALTER ROLE vvft_app NOBYPASSRLS;
-- grants are applied by migration; or rerun scripts/setup-app-roles.sql
```

psql script (per project, direct URL):
```bash
psql "$UAM_DIRECT_URL"  -v app_role=uam_app  -v app_role_password="$UAM_APP_DB_PASSWORD"  -f scripts/setup-app-roles.sql
psql "$VVFT_DIRECT_URL" -v app_role=vvft_app -v app_role_password="$VVFT_APP_DB_PASSWORD" -f scripts/setup-app-roles.sql
```

Then set runtime `UAM_DATABASE_URL`/`VVFT_DATABASE_URL` to `uam_app`/`vvft_app` (pooled). `psql` not guaranteed on Windows; use Supabase SQL editor. 

## 5. Auth + storage + realtime (UAM + VVFT; later phases)

- **UAM Auth:** enable email verification; password policy; **Google OAuth** (Google Cloud creds + authorized redirects dev/prod); **TOTP MFA** (Supabase Auth MFA); site URL + redirects. 
- **Storage:** private buckets `evidence-private`, `imports-private`, `messaging-attachments-private`; signed URLs; no public. 
- **Realtime:** messaging authorized; participant-only. 
- `ENCRYPTION_KEY`,`SESSION_SECRET`,`MFA_ISSUER`,`JOB_WORKER_SECRET`,`VERCEL_CRON_SECRET` set (some generated). 

## 6. Verify

```bash
node scripts/verify-db.mjs      # connects both + checks applied migrations; no secrets printed
VVFT_STANDALONE=true npm run dev -w backend
curl http://localhost:3000/api/health     # 200 {"ok":true,...}
npx prisma migrate status --schema prisma/uam/schema.prisma
npx prisma migrate status --schema prisma/vvft/schema.prisma
```

**RLS smoke (later; not applied here):** as `anon`/`authenticated`, `SELECT` returns nothing; app role + app authz required; append-only audit rejects UPDATE/DELETE; etc. 

---

## Honest status

- I **cannot create your Supabase projects or log you in for you**; CLI needs `npx supabase login` + `SUPABASE_ACCESS_TOKEN` + `SUPABASE_ORG_ID`, and a **valid region**. 
- **No live connection applied here.** Migrations generated + validated; **not deployed.** App roles created in migration; **login + password out-of-band; NOBYPASSRLS.** 
- **service_role never in browser; no `.env` committed; no secrets echoed.** 
- Confirm current Supabase + Prisma pooling docs at apply time (formats change). PRD §33 decisions still open before production.
