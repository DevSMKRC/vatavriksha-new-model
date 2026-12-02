# ADR-002: Prisma ORM, Dual Clients, Migrations, Pooling, No RLS Bypass

- **Status:** Accepted (PRD baseline v2.1)
- **Date:** 2026-12-01
- **PRD refs:** §5.4, §26, §29.4

## Context

Application DB access must be type-safe, version-controlled, serverless-friendly, and secure on Vercel + Supabase, across two independent projects, without weakening Supabase RLS/auth.

## Decision

Use **Prisma ORM** for application DB access.

- **Use Prisma Client.** **Generate separate Prisma clients for UAM and VVFT** (`uam-client`, `vvft-client`). Independent schemas `prisma/uam`, `prisma/vvft` + independent migration histories.
- **Version-controlled Prisma migrations.** `migrate dev` authoring; `migrate deploy` in CI/CD. **Not run per request.** Never hand-edit applied migrations; never edit `migration_lock.toml`. Raw SQL appended for RLS, triggers, expression/partial indexes, extensions.
- **Transactions** for multi-record operations. Constraints + indexes.
- **Connection pooling for serverless:** reusable client per serverless env; **Supabase pooling** runtime `*_DATABASE_URL` (`pgbouncer=true`, small `connection_limit`); **separate direct `*_DIRECT_URL`** for migrations. Compatible Node runtime. Don't assume Vercel auto-pools. Env per development/preview/production. No DB creds client-side.
- **Prisma must not be used to bypass Supabase RLS or authentication policies.** Least-privilege DB role; app-level authz still required; server-side service role not exposed. **Never manage/recreate Supabase `auth.users`.**
- Cross-project references stable UUIDs; no cross-DB FKs; dedicated UAM/VVFT repository boundaries.

## Consequences

- Strong typing + migration safety + pooling guidance.
- Need raw SQL for RLS/triggers/expression indexes; can't express everything in Prisma schema.
- Prisma + RLS require care not to use service role to bypass checks.
- Verify current Prisma/Supabase docs at implementation time (versions change; PRD links).

## Alternatives considered

Raw SQL only (rejected; PRD mandates Prisma). Single client (rejected; two DBs). Migrate-on-request (rejected; unsafe + perf).

## References

docs/database/MIGRATION_GUIDELINES.md, docs/architecture/DEPLOYMENT_ARCHITECTURE.md, ADR-001.
