# Prisma Migration Guidelines

PRD §8, §26, §29.4. **Two independent databases, two independent migration histories.**

---

## Layout

```
prisma/
  uam/schema.prisma       + migrations/      # client: uam-client, env UAM_DATABASE_URL / UAM_DIRECT_URL
  vvft/schema.prisma      + migrations/      # client: vvft-client, env VVFT_DATABASE_URL / VVFT_DIRECT_URL
```

UAM and VVFT are **separate Supabase projects**; never share a migration folder, schema, client, or DB. **No cross-database FKs.**

## Workflow

```bash
# generate clients
npx prisma generate --schema prisma/uam/schema.prisma
npx prisma generate --schema prisma/vvft/schema.prisma

# author a migration (dev, against a scratch/local DB or dev Supabase)
npx prisma migrate dev  --schema prisma/uam/schema.prisma  --name <change>
npx prisma migrate dev  --schema prisma/vvft/schema.prisma --name <change>

# validate
npx prisma validate --schema prisma/uam/schema.prisma
npx prisma validate --schema prisma/vvft/schema.prisma

# apply in CI/CD (NOT per request)
npx prisma migrate deploy --schema prisma/uam/schema.prisma
npx prisma migrate deploy --schema prisma/vvft/schema.prisma
```

## Rules

1. **Version-controlled migrations only.** Commit `migration.sql`. **Never hand-edit an applied migration.** Add a new corrective migration. **Never edit `migration_lock.toml`.**
2. **Never run migrations on every request.** `migrate deploy` in CI/CD only.
3. **Runtime uses pooled `*_DATABASE_URL`; migrations use direct `*_DIRECT_URL`.** Supabase pooling + `pgbouncer=true`, small `connection_limit`. **Do not require direct DB URLs client-side.**
4. **Don't manage Supabase `auth.users`.** No Prisma model / no migration touching `auth.*`. Store UUID external refs. (Raw FK to `auth.users` only if Supabase explicitly recommends; default no.)
5. **Extensions:** `CREATE EXTENSION IF NOT EXISTS pgcrypto;` / `uuid-ossp` for `gen_random_uuid()`. Prisma `@default(uuid())` generates in client; DB default `gen_random_uuid()` for raw SQL. Choose and document per table; keep consistent.
6. **RLS:** Prisma doesn't generate RLS. Append raw SQL in migrations: `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;` + `CREATE POLICY ...`. **Default deny.** Least privilege. **Prisma service connection must not bypass RLS/auth.** Keep policy SQL alongside the model change. Audit tables append-only (no user UPDATE/DELETE policy).
7. **Triggers:** `updated_at` auto-touch; `append-only` guard on audit tables; raw SQL.
8. **Expression/partial indexes** Prisma can't express → raw SQL, e.g.:
   ```sql
   CREATE UNIQUE INDEX uq_spouse_pair ON relationship_registry
     (LEAST(from_person_id,to_person_id), GREATEST(from_person_id,to_person_id), relationship_type)
     WHERE relationship_type IN ('SPOUSE_OF','SIBLING_OF');
   CREATE UNIQUE INDEX uq_primary_name ON person_name_registry(person_id) WHERE is_primary;
   CREATE UNIQUE INDEX uq_active_role ON user_role_assignments(user_uuid, role_id) WHERE is_active;
   ```
9. **Constraints:** FKs, CHECK, UNIQUE, NOT NULL. e.g. `CHECK (from_person_id <> to_person_id)`; `CHECK (source_person_id <> candidate_person_id)`; spouse vocabulary checks (unless app-controlled; **final vocabulary = open decision**, keep app-level + DB check aligned).
10. **Transactions** for multi-record ops. **Idempotency keys** on retryable ops (`import_job.idempotency_key`, `notification_event.idempotency_key`, `user_submission`, ...). Preserve originals.
11. **Enums vs TEXT:** prefer PostgreSQL enums for stable vocabularies; keep extensibility; **record current defaults; final vocabulary = PRD §33 #3.**
12. **Test** on a scratch DB; reset + `migrate dev`; run integration + RLS tests; review generated SQL before applying. **Backup before production `migrate deploy`.**
13. **No destructive changes without justification + backup + migration guidance; document breaking changes** (ADR + this file). Don't drop columns/data silently. **Preserve audit + originals.**
14. Keep client generated code out of source control (`.gitignore`); `prisma generate` at build.

## Supabase specifics

- Supabase projects are PostgreSQL; RLS + `auth.uid()`. Service role bypasses RLS → **server-only**, and **not** used to skip app authorization. **Prisma is not a substitute for auth.**
- Region/backup/restore + pooling settings per environment; verify current Supabase + Prisma docs at implementation time. (PRD §26 reference links.)
