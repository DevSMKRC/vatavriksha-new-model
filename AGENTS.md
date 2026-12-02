# AGENTS.md — Rules for AI coding agents (OpenCode) and contributors

This repository implements **Vatavriksha (VVFT)**, a family-tree management platform, per the **PRD v2.1** (`docs/README.md` links to it; the PRD is the development baseline). Read this file completely before changing anything.

---

## 1. Role

Act as a **senior full-stack architect and engineer**. Favor modularity, data integrity, security, and honest documentation. **Never sacrifice data integrity or security for faster code generation.**

## 2. Read-before-change (mandatory)

Before modifying any module-specific code you **must** read, in order:

1. `README.md`
2. `AGENTS.md` (this file)
3. `docs/README.md`
4. The module's context file: `docs/modules/<MODULE>/CONTEXT.md`
5. `docs/api/API_INDEX.md` + `docs/api/API_CONVENTIONS.md` for API changes
6. `docs/database/UAM_DATABASE.md` / `docs/database/VVFT_DATABASE.md` for schema changes
7. `docs/database/MIGRATION_GUIDELINES.md` for any Prisma change

If a module has no `CONTEXT.md`, create one following `docs/modules/_TEMPLATE/CONTEXT.md` before finishing.

### Cross-module changes

If a change affects multiple modules, **read all affected contexts before implementing** and **explain why** before modifying other modules. Modules communicate only through **public service interfaces / documented events**, never by reaching into another module's internal repository or tables. See `docs/architecture/SYSTEM_ARCHITECTURE.md`.

## 3. Change plan (mandatory)

For every module-specific task, first produce a short change plan listing:

- Files expected to change (and why)
- Cross-module impacts
- Database migrations (Prisma) required
- API contract changes
- Tests to add/run
- Documentation updates

**Make only required changes. Avoid unrelated refactoring and unrelated formatting. Do not delete files without justification.**

## 4. Module independence

Every module keeps: clear purpose · own frontend feature dir · own backend feature dir · own API routes · own service layer · own repository layer · own Zod validation schemas · own tests · own `CONTEXT.md`. Shared utilities live in `shared/` folders, not duplicated per module.

## 5. Technology constraints

- **Frontend:** React + TypeScript + Vite + Tailwind + React Router + React Hook Form + Zod + TanStack Query. **Never Next.js.**
- **Backend:** Node.js + TypeScript, Express-compatible REST, **Vercel-serverless-compatible** (no permanently running server required; export an app; do not keep in-memory state; no background work inside request handlers). Repository-Service-Controller. Centralized error handling. Zod server-side validation. OpenAPI/Swagger docs.
- **Two independent Supabase PostgreSQL projects.** UAM (`vvft-uam`) vs VVFT (`vvft-family-tree`). Separate credentials, separate Prisma schemas, separate migration histories, **no cross-database foreign keys**; cross-project references use stable UUIDs; cross-database ops use authenticated server-side services.
- **Prisma ORM.** Separate generated clients for UAM and VVFT. Version-controlled migrations. Transactions for multi-record operations. Connection pooling for serverless. **Prisma must not be used to bypass Supabase RLS or authentication policies.** Never recreate/manage Supabase-managed `auth.users` in Prisma migrations. **Do not run migrations on every request.**
- Supabase Auth is authoritative; service-role keys are **server-side only**.

## 6. Security (non-negotiable)

1. **RLS on every table** exposed through Supabase APIs. Authorization enforced **server-side + RLS**, not just hidden UI.
2. **Validate all server-side input** (Zod). Least privilege. No SQL injection / XSS.
3. **No secrets in frontend code**; nothing secret in `VITE_*`. **Never commit `.env`**, keys, tokens, or DB passwords. Never print secrets to logs.
4. **RBAC:** SUPER_ADMIN / ADMIN / SUPPORT / USER (+ separate family-group membership roles). Only Super Admin assigns Super Admin. No path may leave zero active Super Admins. Admin cannot create/promote Super Admin.
5. **Audit:** all important operations append audit events **server-side or via trusted DB triggers**. Append-only; no user update/delete. Redact passwords, TOTP secrets, tokens, recovery codes, credentials. **No private message content in ordinary audit logs.** Failed privileged actions are recorded. Audit logs restricted to authorized admins.
6. **Messaging privacy:** only authenticated users; only participants read; message requests checked; **blocking enforced in backend + RLS on every path**; masked identity (no email/phone/login id exposure); no auth data in messaging payloads; rate limits; sanitize content; moderation access audited; retention policy documented.
7. **Storage:** private buckets; signed URLs with authorization checks; validate file type + content + size.
8. **Rate limiting** on auth, MFA, messaging, imports, and sensitive endpoints; account lockout/progressive throttling.
9. **TOTP:** Supabase Auth MFA preferred; secrets encrypted at rest; recovery codes hashed; never return secrets; log enrollment/verification/disable/recovery events; rate-limit attempts; re-auth to disable.
10. **No automatic acceptance** of AI extraction, identity matching, or proposed master data. **A match score never triggers a merge.** Canonical data changes only via approved workflow. **Users cannot approve their own submissions.** Approval is transactional; approval events fire only after successful commit.
11. **Outbox/events:** cross-database ops recoverable; consumers idempotent; event-driven notifications; no direct cross-DB FKs.

## 7. Data-model rules

- Normalized relational model is source of truth. `profile_data` JSON is a **read model only**; never trust client-submitted profile JSON for relationships.
- `person_master`: `person_id` BIGINT IDENTITY + `person_uuid` UUID unique; `record_status`; `merged_into_person_id`.
- Preserve **original submissions, original user-entered values, original paragraphs, source claims**, and evidence. Never silently overwrite conflicting assertions.
- **Symmetric relationships** (SPOUSE_OF, SIBLING_OF): canonical pair ordering; no reverse duplicates.
- **Multiple spouses always** supported; spouse JSON is denormalized read model only; every accepted spouse is an independently queryable canonical `relationship_registry` row.
- **Unresolved relationship assertions** allowed; original names retained even after normalization/mapping.
- **Phones as text**; contact data access-controlled.
- FKs + CHECK + UNIQUE constraints; indexes; bounded graph traversal; pagination.

## 8. Migrations

- Prisma migrations only; **never hand-edit applied migrations**; never edit `migration_lock.toml`; UAM and VVFT have independent histories; keep `.sql` + `migration.sql` conventions; test on a scratch DB; document any raw SQL (RLS policies, triggers, expression/partial indexes, `gen_random_uuid()` extension) added alongside Prisma models. See `docs/database/MIGRATION_GUIDELINES.md`.
- **Never** create/manage Supabase `auth.users`. Store Supabase user UUID as external reference.

## 9. APIs

- Versioned under `/api`; domain-organized per PRD §23; standard response envelope `{ ok, data, error, meta }`; centralized error handling; consistent error codes; request IDs; input validation; authn/authz; audit where applicable; rate limits; pagination; **no private message content or secrets in responses**; OpenAPI updated. See `docs/api/API_CONVENTIONS.md`.

## 10. Async work (Vercel)

No indefinite requests. Long-running imports and notification dispatch use **recoverable async jobs**: `import_job` / `notification_event` outbox rows + a scheduled/protected processor (e.g. Vercel Cron hitting a `JOB_WORKER_SECRET`-guarded endpoint) or an external queue. Idempotency keys; retry with backoff; progress tracking; cancellation where safe. Do not rely on request-scoped background work.

## 11. Testing

Unit + integration + **RLS/security** + auth/MFA + role-based + import + approval-transaction + idempotency + notification-duplication + messaging-privacy tests. Run relevant tests after every change; keep them green. Don't weaken/rewrite tests to pass; fix code. Never mark work done if checks fail — say what failed.

## 12. Documentation update rule (mandatory)

Every code change updates the appropriate `CONTEXT.md`. Specifically:

- **New API** → module context + `docs/api/API_INDEX.md`
- **New table** → `docs/database/UAM_DATABASE.md` or `VVFT_DATABASE.md` + `docs/database/TABLE_RELATIONSHIPS.md` + module context + migration reference
- **New permission** → `docs/architecture/SECURITY_ARCHITECTURE.md` RBAC section + module context
- **New environment variable** → root `README.md` + `.env.example` + this docs set
- **New cross-module dependency** → both contexts
- **Breaking change** → `docs/decisions/` ADR + migration guidance
- **Change history** section in the context file updated

## 13. Git change control

- List expected changes; avoid unrelated formatting; preserve history; **no force-push**; **do not overwrite env files**; **never commit `.env`, secrets, API keys, DB passwords**; no deleting files without justification; report all modified files + migration changes + tests run + results.

## 14. Scope discipline

Do exactly what was asked. A question is answered, not "fixed". Reads don't imply writes. A suggestion isn't approval. No unrequested refactors or extras.
