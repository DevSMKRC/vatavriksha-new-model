# Deployment Architecture

Vercel + two Supabase projects + Prisma. PRD §5.2, §26, §31. Status: baseline; not yet deployed.

---

## 1. Topology

- **Frontend:** React + TS + Vite on **Vercel**; Git-based deployment from existing repo; no secrets in browser; only `VITE_*` non-secrets.
- **Backend:** Node + TS **Vercel Node.js Functions**, **Express-compatible**, **serverless-compatible**. Organize as a **serverless-compatible API entry point**; **do not require a permanently running Express server.** Stateless; no in-memory state; no request-scoped background work. (Final structure = PRD §33 #15; default: `api/` re-exporting `backend/src/app.ts`.)
- **Database:** two independent **Supabase PostgreSQL** projects (UAM `vvft-uam`, VVFT `vvft-family-tree`); managed auth; private storage; Realtime for messaging.
- **Async:** recoverable jobs (outbox + `import_job` + scheduled/protected processor or external queue). Not assume Vercel request can run indefinitely.
- Compatible Node runtime for Prisma; Prisma generate at build.

## 2. Environments

`development`, `preview`, `production`. Separate env vars per environment. Separate Supabase projects/keys per environment where possible. **Never commit `.env`.** `.env.example` documents names. See root README §Environment.

## 3. Environment variables (names only; values never committed)

**App:** `NODE_ENV`, `APP_ENV`, `APP_URL`, `API_URL`.
**UAM:** `UAM_SUPABASE_URL`, `UAM_SUPABASE_ANON_KEY`, `UAM_SUPABASE_SERVICE_ROLE_KEY`(server), `UAM_DATABASE_URL`(pooled), `UAM_DIRECT_URL`(migrations), `UAM_JWT_SECRET`, `UAM_SUPABASE_JWKS_URL`.
**Google OAuth:** `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`(server), `GOOGLE_OAUTH_REDIRECT_URL`.
**VVFT:** `VVFT_SUPABASE_URL`, `VVFT_SUPABASE_ANON_KEY`, `VVFT_SUPABASE_SERVICE_ROLE_KEY`(server), `VVFT_DATABASE_URL`(pooled), `VVFT_DIRECT_URL`, `VVFT_STORAGE_BUCKET_*`.
**Encryption:** `ENCRYPTION_KEY`, `ENCRYPTION_KEY_VERSION`, `SESSION_SECRET`, `MFA_ISSUER`.
**AI:** `AI_PROVIDER`, `AI_API_KEY`(server), `AI_MODEL`, `AI_BASE_URL`, `AI_MAX_INPUT_CHARS`, `AI_REQUEST_TIMEOUT_MS`.
**Jobs:** `JOB_WORKER_SECRET`, `VERCEL_CRON_SECRET`, `IMPORT_MAX_FILE_BYTES`, `IMPORT_MAX_ROWS`, `IMPORT_BATCH_SIZE`.
**Notifications:** `EMAIL_PROVIDER`, `EMAIL_API_KEY`(server), `EMAIL_FROM_ADDRESS`.
**Frontend:** `VITE_APP_NAME`, `VITE_API_BASE_URL`, `VITE_UAM_SUPABASE_URL`, `VITE_UAM_SUPABASE_ANON_KEY`(anon only).

Full list: `.env.example`. **No service-role key, DB URL, JWT secret, AI key in `VITE_*`.**

## 4. Prisma + serverless (PRD §26)

- **Use Prisma Client.** Reusable instance per serverless env. **Separate clients for UAM and VVFT.** Independent migration histories.
- **Supabase connection pooling** for runtime (`*_DATABASE_URL`, Supavisor/pgBouncer transaction mode; small `connection_limit`, `pgbouncer=true`, `?connection_limit=1` as appropriate). **Separate direct connection** for migrations (`*_DIRECT_URL`). Don't keep direct DB URLs client-side.
- **Prisma migrations** version-controlled; **do not run migrations on every request**; run `prisma migrate deploy` in CI/CD. Not assume Vercel auto-pools. Env per development/preview/production.
- **Don't assume** Prisma+Vercel auto handles pooling. Verify current Prisma/Supabase docs at implementation time. Layout `prisma/uam`, `prisma/vvft`.
- Suggested env names exactly per PRD §26.

## 5. Supabase configuration

Two projects; own creds; managed `auth.users` untouched; **RLS enabled**; app service role server-side only; private storage buckets + signed URLs; Realtime authorized; Google OAuth provider + redirects; TOTP MFA; email verification; backups + PITR; monitoring. No third project for TOTP.

## 6. Migrations

See [MIGRATION_GUIDELINES.md](../database/MIGRATION_GUIDELINES.md). Independent histories; `prisma migrate deploy`; never per request; test on scratch DB; raw SQL for RLS/triggers/expression indexes documented; don't edit applied migrations; `migration_lock.toml`.

## 7. Async jobs (PRD §5.2, §15.2, §24, §33 #15)

- Outbox `notification_event`, drained idempotently.
- `import_job` + `import_job_row`, batch processing, retries, cancellation.
- Trigger: **Vercel Cron** → `JOB_WORKER_SECRET`-protected endpoint, or external queue. Final = open decision. No indefinite requests.

## 8. Vercel deployment steps (later)

1. Connect repo; set env per environment; disable secret exposure to client.
2. Build frontend + backend functions; Prisma generate; output API entry.
3. `prisma migrate deploy` against `*_DIRECT_URL` in CI (not per request).
4. Configure crons for outbox + import processors (`VERCEL_CRON_SECRET`).
5. Supabase: RLS, auth, storage, realtime, OAuth, MFA, backups.
6. Smoke + security tests; verify no secrets in bundle.
