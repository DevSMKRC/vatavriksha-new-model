# Vatavriksha (VVFT) — Family Tree Management Platform

**Vatavriksha** is a genealogy and family-tree management platform for capturing, organizing, verifying, and preserving family lineage across generations: individual profiles, paternal/maternal ancestry, siblings, **multiple spouses**, children, **Gothra/Pravara/community**, evidence, duplicate-identity review, admin approval, notifications/discovery, and private messaging — built for multiple contributors with admin-approved canonical data.

- **PRD:** Vatavriksha PRD **v2.1** (development baseline). See `docs/README.md`.
- **Rules for agents/contributors:** read [AGENTS.md](AGENTS.md).

---

## 1. Project overview

Capture individual identity & family history via structured forms + **AI-assisted paragraph extraction**; support paternal + maternal ancestry, siblings, **zero/one/multiple spouses**, children, Gothra/community, evidence; **user submissions reviewed + approved by authorized admins** before becoming verified canonical data; **Super Admin / Admin / Support / User** roles; **notifications + family-discovery**; **private user-to-user messaging** with masking; **complete audit logging**; search + family-tree visualization; module-level technical docs. Modular, secure, scalable, maintainable. **Capacity target:** design for **50M+ person records** within ~2 years (planning target; not a claim default plans suffice; requires workload testing + capacity planning + infra upgrades).

## 2. Technology stack

| Layer | Choice |
|---|---|
| Frontend | **React.js + TypeScript + Vite + Tailwind CSS + React Router + React Hook Form + Zod + TanStack Query**, reusable components. **Not Next.js.** |
| Hosting | **Vercel** (frontend + **Vercel Node.js Functions** for API); Git-based deployment |
| Backend | **Node.js + TypeScript**, **Express-compatible REST**, **Vercel-serverless-compatible**; Repository-Service-Controller; centralized errors; **Zod**; Supabase Auth verification; **OpenAPI/Swagger** |
| Database | **Two independent Supabase PostgreSQL projects** (UAM `vvft-uam`, VVFT `vvft-family-tree`); **RLS**; private storage; Realtime |
| ORM | **Prisma ORM**; **separate clients**; version-controlled migrations; transactions; **connection pooling** for serverless; no RLS/auth bypass |
| Auth | **Supabase Auth**, **Google OAuth**, email/password, **TOTP MFA** |
| Async | recoverable async jobs; **transactional outbox + idempotency**; not indefinite requests |

See `docs/architecture/`. **Mandatory:** React frontend (not Next.js). No service-role key in browser.

## 3. System architecture

```
USERS -> VERCEL -> REACT+TS (Vite) -> SERVER-SIDE API (Node+TS, stateless, Vercel functions)
                                   -> AUTHN (Supabase Auth verify) -> AUTHZ/RBAC + resource checks
        -> UAM SUPABASE (identity/auth/roles/permissions/MFA/sessions/security audit/prefs)
        -> VVFT SUPABASE (persons/relationships/family groups/submissions/evidence/master data/
                          imports/notifications/messaging/VVFT audit/outbox)
        -> OUTBOX/EVENTS (idempotent) -> approval/discovery/notification -> family-tree services
```

Two-project separation, no cross-DB FKs, stable UUIDs, server-side privileged ops. **RLS + backend authz.** See [docs/architecture/SYSTEM_ARCHITECTURE.md](docs/architecture/SYSTEM_ARCHITECTURE.md) + [DATABASE_ARCHITECTURE.md](docs/architecture/DATABASE_ARCHITECTURE.md).

## 4. Repository folder structure

```
vatavriksha/
├── README.md                 # this file (project index)
├── AGENTS.md                 # rules for AI agents + contributors
├── .env.example              # env template (never commit real .env)
├── package.json              # workspaces: frontend, backend; prisma scripts
├── vercel.json               # Vercel baseline
├── api/index.ts              # Vercel Node serverless entry (re-exports backend app)
├── frontend/                 # React+TS+Vite app (PRD §30); see frontend/package.json
│   └── src/{app,components,layouts,routes,modules,hooks,services,schemas,types,utils}
│       modules/<module>/...  # feature-based; one dir per module
├── backend/                  # Node+TS Express-compatible, Vercel-serverless (PRD §30)
│   ├── src/{config,middleware,modules,services,routes,utils,db}
│   │   modules/<module>/{routes,controllers,services,repositories,schemas,tests}
│   └── generated/{uam-client,vvft-client}   # prisma generate output (gitignored)
├── prisma/                   # PRD §26
│   ├── uam/{schema.prisma,migrations/}
│   └── vvft/{schema.prisma,migrations/}
├── docs/                     # see docs/README.md
│   ├── architecture/ database/ api/ workflows/ decisions/ modules/<MODULE>/CONTEXT.md
├── tests/{unit,integration,security,e2e}
```

**Module ownership** per PRD §28.5; exact paths documented per module as created. Shared code in shared folders; **no duplicate implementations.**

## 5. Setup instructions

```bash
node --version                  # Node 20+ (repo tested on Node 22)
npm install                     # workspaces
npx prisma generate --schema prisma/uam/schema.prisma && npx prisma generate --schema prisma/vvft/schema.prisma   # needs env (.env)
cp .env.example .env            # fill values; NEVER commit .env
# provision two Supabase projects + connect: see docs/CONNECT_SUPABASE.md (CLI automation scripts/setup-supabase.ps1 or manual)
# set *_DATABASE_URL / *_DIRECT_URL; backend loads .env (dotenv); Prisma CLI reads .env
npx prisma migrate deploy --schema prisma/uam/schema.prisma   # against UAM direct url
npx prisma migrate deploy --schema prisma/vvft/schema.prisma  # against VVFT direct url
npm run dev -w frontend         # Vite http://localhost:5173
npm run dev -w backend          # API (prod uses serverless functions; no permanent server)
```

## 6. Environment variables

See [`.env.example`](.env.example) (names only; **no secrets in repo**). Per-env (`development`/`preview`/`production`). **Never commit `.env`.** New env vars documented here + `docs/`. Summary:

- **App:** `NODE_ENV`,`APP_ENV`,`APP_URL`,`API_URL`.
- **UAM:** `UAM_SUPABASE_URL`,`UAM_SUPABASE_ANON_KEY`,`UAM_SUPABASE_SERVICE_ROLE_KEY`(server-only),`UAM_DATABASE_URL`(pooled),`UAM_DIRECT_URL`(migrations),`UAM_JWT_SECRET`,`UAM_SUPABASE_JWKS_URL`.
- **Google OAuth:** `GOOGLE_OAUTH_CLIENT_ID`,`GOOGLE_OAUTH_CLIENT_SECRET`(server),`GOOGLE_OAUTH_REDIRECT_URL`.
- **VVFT:** `VVFT_SUPABASE_URL`,`VVFT_SUPABASE_ANON_KEY`,`VVFT_SUPABASE_SERVICE_ROLE_KEY`(server-only),`VVFT_DATABASE_URL`(pooled),`VVFT_DIRECT_URL`,`VVFT_STORAGE_BUCKET_*`.
- **Encryption/session:** `ENCRYPTION_KEY`,`ENCRYPTION_KEY_VERSION`,`SESSION_SECRET`,`MFA_ISSUER`,`PASSWORD_MIN_LENGTH`,lockout.
- **AI:** `AI_PROVIDER`,`AI_API_KEY`(server),`AI_MODEL`,`AI_BASE_URL`,`AI_MAX_INPUT_CHARS`,`AI_REQUEST_TIMEOUT_MS`.
- **Jobs:** `JOB_WORKER_SECRET`,`VERCEL_CRON_SECRET`,`IMPORT_MAX_FILE_BYTES`,`IMPORT_MAX_ROWS`,`IMPORT_BATCH_SIZE`.
- **Email/notifications:** `EMAIL_PROVIDER`,`EMAIL_API_KEY`(server),`EMAIL_FROM_ADDRESS`.
- **Observability:** `LOG_LEVEL`,`REQUEST_ID_HEADER`,`VVFT_STANDALONE`,`PORT`.
- **Frontend `VITE_*` (non-secret only):** `VITE_APP_NAME`,`VITE_API_BASE_URL`,`VITE_UAM_SUPABASE_URL`,`VITE_UAM_SUPABASE_ANON_KEY`. **No service-role key, DB URL, JWT secret, AI key in `VITE_*`.**

`docs/architecture/DEPLOYMENT_ARCHITECTURE.md`. Backend env validated by `backend/src/config/env.ts` (no secret printing).

## 7. Supabase configuration

- **Two independent projects.** UAM (`vvft-uam`) + VVFT (`vvft-family-tree`). Separate credentials. Own `*_SUPABASE_URL`/keys. **No service-role key to browser.** No third project for TOTP. **Supabase-managed `auth.users` not Prisma-managed.** Stable UUID external refs. No cross-DB FKs. See `docs/database/`.
- **Auth (UAM):** email verification; password policy; **Google OAuth** (creds + authorized redirects dev/prod; account-linking); **TOTP MFA** (prefer Supabase Auth MFA; secrets encrypted; recovery hashed); session handling; rate limits; lockout.
- **RLS:** enable on **every** table exposed via Supabase APIs; default deny; server + RLS authz; **Prisma not used to bypass RLS/auth**; append-only audit. Raw SQL policies in migrations; **least-privilege app DB role** (`uam_app`/`vvft_app`, NOLOGIN + out-of-band login/password; runtime `*_DATABASE_URL` bound to it; **not** service_role for queries). **service-role key server-side only** (Supabase Auth admin ops).
- **Storage:** private buckets; signed URLs + authz; validate type/content/size. Evidence/import/messaging buckets.
- **Realtime:** messaging; authorized subscribe; participant-only.
- Backups + restore testing; region + retention; monitoring. (PRD §33 #5/#6.)

## 8. Prisma setup

PRD §26. `prisma/uam`, `prisma/vvft`. Separate generated clients (`backend/generated/uam-client`, `vvft-client`; gitignored; explicit `prisma generate`; runtime `@prisma/client`). `*_DATABASE_URL` pooled runtime; `*_DIRECT_URL` direct migrations. Supabase pooling (`pgbouncer=true`, small `connection_limit`). Reusable client/serverless env. Compatible Node runtime. **No DB creds client-side.** Prisma Client; `$transaction`; constraints; indexes. **No migrate-per-request.** Raw SQL for RLS/triggers/expression+partial indexes/extensions. `docs/database/MIGRATION_GUIDELINES.md`. `docs/decisions/ADR-002-PRISMA-ORM.md`. Verify current Prisma/Supabase docs at implementation time. Pinned **Prisma 6**.

## 9. Database migration commands

```bash
npx prisma generate --schema prisma/uam/schema.prisma
npx prisma generate --schema prisma/vvft/schema.prisma
npx prisma validate --schema prisma/uam/schema.prisma     # works on prepared schemas
npx prisma validate --schema prisma/vvft/schema.prisma
npx prisma migrate dev    --schema prisma/uam/schema.prisma --name <change>   # dev scratch; needs live DB
npx prisma migrate dev    --schema prisma/vvft/schema.prisma --name <change>
npx prisma migrate deploy --schema prisma/uam/schema.prisma                    # CI/CD; NOT per request
npx prisma migrate deploy --schema prisma/vvft/schema.prisma
```

**Migrations in repo:** per project `..._init` (generated `migrate diff`) + `..._rls_constraints` (raw SQL). Independent histories; `migration_lock.toml`; never hand-edit applied; never edit lock; raw SQL documented; review SQL; **not applied in this env (no live DB).** See `docs/database/MIGRATION_GUIDELINES.md`.

## 10. Local development commands

```bash
npm install
cp .env.example .env
npm run dev -w frontend     # http://localhost:5173
npm run dev -w backend      # http://localhost:3000 (VVFT_STANDALONE=true; prod uses serverless)
npm run build               # backend + frontend
npm run lint                # ESLint
npm run format              # Prettier
```

## 11. Vercel deployment

Connect repo; per-env env vars; **no secrets in browser**; `npm install`; `prisma generate`; build frontend (`tsc -b && vite build`); Prisma `migrate deploy` against `*_DIRECT_URL` in CI (not per request); **serverless API** `api/index.ts` re-exporting Express app (no permanent server); **async jobs** via recoverable mechanism (Vercel Cron → `JOB_WORKER_SECRET`/`VERCEL_CRON_SECRET`-protected processor or external queue; `import_job`/`notification_event` outbox; idempotent); `vercel.json`. Supabase: RLS, auth, storage, realtime, OAuth, MFA, backups. `docs/architecture/DEPLOYMENT_ARCHITECTURE.md`. **Final API structure + job mechanism = PRD §33 #15.**

## 12. Testing instructions

```bash
npm test -w frontend
npm test -w backend
# unit / integration / security(RLS/roles/messaging-privacy) / e2e under tests/
```

Required (PRD §25.4/§32 + AGENTS.md §11): unit + integration; **RLS/security**; **RBAC**; auth/MFA; **approval transaction**; **import idempotency**; **notification no-dup + retry**; **messaging privacy/blocking**; no self-approval; no auto-merge; no secret exposure. Run relevant tests; keep green; don't weaken tests. (Harness wired per-phase.)

## 13. Module directory

All modules have `docs/modules/<MODULE>/CONTEXT.md` (PRD §28.4; template `_TEMPLATE`). **Read before changing.** Ownership PRD §28.5. Index `docs/README.md`. **`NOT_STARTED`.**

| Module | Context | Primary ownership | DB |
|---|---|---|---|
| auth | [link](docs/modules/auth/CONTEXT.md) | frontend/auth, backend/auth | UAM |
| uam | [link](docs/modules/uam/CONTEXT.md) | frontend/uam, backend/uam | UAM |
| authenticator | [link](docs/modules/authenticator/CONTEXT.md) | frontend/authenticator, backend/mfa | UAM |
| user-dashboard | [link](docs/modules/user-dashboard/CONTEXT.md) | frontend/user-dashboard, backend/dashboard | UAM+VVFT |
| persons | [link](docs/modules/persons/CONTEXT.md) | frontend/persons, backend/persons | VVFT |
| family-tree | [link](docs/modules/family-tree/CONTEXT.md) | frontend/family-tree, backend/family-tree | VVFT |
| relationships | [link](docs/modules/relationships/CONTEXT.md) | frontend/relationships, backend/relationships | VVFT |
| spouses | [link](docs/modules/spouses/CONTEXT.md) | frontend/spouses, backend/spouses | VVFT |
| ancestors | [link](docs/modules/ancestors/CONTEXT.md) | frontend/ancestors, backend/ancestors | VVFT |
| siblings | [link](docs/modules/siblings/CONTEXT.md) | frontend/siblings, backend/siblings | VVFT |
| children | [link](docs/modules/children/CONTEXT.md) | frontend/children, backend/children | VVFT |
| gothra-community | [link](docs/modules/gothra-community/CONTEXT.md) | frontend/master-data, backend/master-data | VVFT |
| master-data | [link](docs/modules/master-data/CONTEXT.md) | frontend/master-data, backend/masterdata | VVFT |
| ai-family-capture | [link](docs/modules/ai-family-capture/CONTEXT.md) | frontend/ai-family-capture, backend/ai | VVFT |
| submissions | [link](docs/modules/submissions/CONTEXT.md) | frontend/submissions, backend/submissions | VVFT |
| approvals | [link](docs/modules/approvals/CONTEXT.md) | frontend/approvals, backend/approvals | VVFT |
| user-import | [link](docs/modules/user-import/CONTEXT.md) | frontend/user-import, backend/imports/user | VVFT |
| admin | [link](docs/modules/admin/CONTEXT.md) | frontend/admin, backend/admin | UAM+VVFT |
| admin-bulk-import | [link](docs/modules/admin-bulk-import/CONTEXT.md) | frontend/admin-import, backend/imports/admin | VVFT |
| notifications | [link](docs/modules/notifications/CONTEXT.md) | frontend/notifications, backend/notifications | VVFT + UAM prefs |
| discovery | [link](docs/modules/discovery/CONTEXT.md) | frontend/discovery, backend/discovery | VVFT |
| messaging | [link](docs/modules/messaging/CONTEXT.md) | frontend/messaging, backend/messaging | VVFT + UAM identity |
| evidence | [link](docs/modules/evidence/CONTEXT.md) | frontend/evidence, backend/evidence | VVFT + Storage |
| duplicate-detection | [link](docs/modules/duplicate-detection/CONTEXT.md) | frontend/duplicate-review, backend/identity-resolution | VVFT |
| audit | [link](docs/modules/audit/CONTEXT.md) | frontend/audit, backend/audit | UAM+VVFT |
| support | [link](docs/modules/support/CONTEXT.md) | frontend/support, backend/support | UAM+VVFT |
| reports | [link](docs/modules/reports/CONTEXT.md) | frontend/reports, backend/reports | UAM+VVFT |

## 14. Git workflow

Per `AGENTS.md` §13 + PRD §29.5. Feature branches; small focused PRs; **no force-push**; **no deleting files without justification**; **never commit `.env`/secrets/keys/DB passwords**; **don't overwrite env files**; **preserve history**; list files expected to change; avoid unrelated formatting; run relevant tests; update `CONTEXT.md` + docs; report modified files + migration changes + tests + results. Review generated migration SQL. **No migrate-per-request.**

## 15. Security guidelines

Full: `docs/architecture/SECURITY_ARCHITECTURE.md`.

- **RLS everywhere**; backend authz + resource-level; no UI-only authz. Least-privilege app DB role; **not** service_role for queries; service-role server-only.
- **No secrets in frontend**; nothing secret in `VITE_*`; **no `.env` commits**; **no secrets in logs**.
- Validate all input (Zod); sanitize; no SQLi/XSS; private storage + signed URLs + validate files; **no message content/secrets in ordinary logs**.
- **RBAC + least privilege**; SA safeguards (only SA assigns SA; **≥1 active SA**); **no self-approval**; **no auto-accept AI**; **no auto-merge**; **proposed master data pending**.
- **Audit** append-only; server-side/triggers; redacted; restricted; **no message content**; sensitive reads + failed privileged; **not frontend-generated.**
- **Messaging privacy:** masked identity; **no email/phone/login/auth exposure**; **no auto reveal**; blocking on every path; **no E2EE claim**; moderation restricted + audited.
- **TOTP** secrets encrypted; recovery hashed; never returned; re-auth disable; no parallel engine if Supabase supports; rate-limit.
- **Rate limits + lockout**; secure sessions; **no email-enumeration**; reset revokes sessions; encryption in transit + at rest.
- **Async** recoverable; no secrets in jobs; idempotency.
- **Living-person protection**; retention/correction/export/deletion; sensitive minimal; **don't expose sensitive Gothra/community/personal publicly.**

## 16. Known limitations

- **No feature modules implemented.** Phase 1 foundation scaffold only. **No live Supabase connection applied; migrations generated + validated but NOT deployed** (no credentials in this env); RLS policies are baseline (granular per-user policies + RLS tests layered in later phases); no provider creds (Supabase/Google/AI/email); async-job wiring not connected; OpenAPI not yet emitted; no test harness outputs yet. **Not deployed.**
- **PRD §33 open design decisions** unresolved before production — see [docs/decisions/OPEN-DESIGN-DECISIONS.md](docs/decisions/OPEN-DESIGN-DECISIONS.md).
- **50M+ scale is a planning target**, not current capacity.
- **Not E2EE** messaging; **no automatic acceptance** of AI/identity/proposed data; **final vocabulary** not fixed (PRD §33 #3).
- **Final Vercel API structure + background-job mechanism** (PRD §33 #15) baseline only.

## 17. Current implementation status

**Phase 0 — Architecture baseline complete** + **Phase 1 — Project Foundation scaffold in progress.**

- Architecture: README, AGENTS.md, full docs tree, **two validated Prisma schemas**, module contexts (27, `NOT_STARTED`), ADRs, workflows, open-decisions, env template.
- **Running foundation:** React+TS+Vite frontend (`frontend/`, `npm run build -w frontend` ✓), Express-compatible **Vercel-serverless** backend (`backend/`, `api/index.ts`, `npm run build -w backend` ✓), centralized env (`backend/src/config/env.ts`), request-id + error-handler middleware, **reusable dual Prisma clients** (`backend/src/db/prisma.ts`, generated `backend/generated/*`, **not** used to bypass RLS/auth), `vercel.json`, ESLint+Prettier. Both `npm run build` workspaces succeed.
- **Prisma migrations:** initial `migrate diff` SQL generated for both DBs + raw-SQL `rls_constraints` migration (**RLS on every table, default-deny, append-only audit, symmetric no-dup, CHECK, partial unique, `updated_at`, `gen_random_uuid`, app role + grants, RBAC + master-data seeds**); `migration_lock.toml`; explicit `prisma generate`. **Not applied — no live Supabase DB in this environment.**
- **No feature modules implemented** (Phases 2+). See roadmap + `docs/README.md`.

### Implementation roadmap (PRD §31 phases; dependencies)

1. **Phase 1 Foundation:** repo, Vercel, 2 Supabase, **Prisma dual schemas + initial migrations + RLS + seeds**, architecture, env, docs. → *dep: none.*
2. **Phase 2 UAM & Auth:** registration, login (user id/email + Google), forgot/reset, email verify, **TOTP**, sessions, user mgmt, roles/permissions, **4 roles**. → *dep: Phase 1, authenticator.*
3. **Phase 3 Family capture:** person/profile/names, paternal+maternal, siblings, **multiple spouses**, children, Gothra/community, locations, evidence, **search + duplicate warnings**. → *dep: Phase 1/2.*
4. **Phase 4 AI capture:** paragraph→structured JSON→validation→form→user confirm→submit. → *dep: Phase 3.*
5. **Phase 5 User Excel import:** template, validate, preview, errors, async job, **approval**, idempotency. → *dep: Phase 3/6.*
6. **Phase 6 Admin + approvals:** admin dashboard, queue, review, approve/reject/correction, master-data approval, **duplicate review**, **admin bulk import**. → *dep: Phase 3.*
7. **Phase 7 Audit + reports + family tree:** append-only audit, search, bounded tree, exports. → *dep: earlier phases.*
8. **Phase 8 QA + prod:** tests (unit/integration/RLS/roles/import/auth-MFA), security, perf, **Vercel deploy**, backups/restore, docs. → *dep: all.*
9. **Phase 9 Notifications + discovery:** schema, service, prefs, outbox discovery, in-app, email, retry, tests. → *dep: approvals.*
10. **Phase 10 Private messaging:** schema, requests, APIs, masking, real-time, blocking/reporting, notifications, privacy tests. → *dep: UAM + notifications.*
11. **Phase 11 Module context + docs completion.** → *dep: all.*

### Unresolved architecture decisions (must resolve before production; PRD §33)

Full list + baselines: `docs/decisions/OPEN-DESIGN-DECISIONS.md`. Highlights: family-group ownership/sharing; unresolved-relative model; **final relationship/spouse vocabulary**; dedicated union entity; **retention/consent (living persons)**; **hosting region + backup/SLO**; **50M scale workload + budget**; notification retention + email provider; **discovery recipient rules**; messaging search visibility; **message retention + moderation**; attachments; **masking governance**; **AI provider + data terms + cost**; **final Vercel API structure + background jobs**. Plus PRD §29.6 baseline requirements are met; production items tracked.

---

**Phase 1 in progress.** Next: provision two Supabase projects + set `*_DATABASE_URL`/`*_DIRECT_URL`, `npx prisma migrate deploy` both, verify connection + `GET /api/health`, confirm RLS tests, then **Phase 2 UAM & Authentication**.
