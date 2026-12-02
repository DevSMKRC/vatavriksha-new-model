# Prisma

Two **independent** Supabase PostgreSQL projects, two schemas, two generated clients, **independent migration histories**. PRD §26, §6.3. See `docs/database/MIGRATION_GUIDELINES.md`.

```
prisma/uam/schema.prisma        UAM  -> uam-client   -> env UAM_DATABASE_URL / UAM_DIRECT_URL
prisma/uam/migrations/          independent history
prisma/vvft/schema.prisma       VVFT -> vvft-client  -> env VVFT_DATABASE_URL / VVFT_DIRECT_URL
prisma/vvft/migrations/         independent history
```

Supabase-managed `auth.users` is not modeled. No cross-DB FKs.

## Commands

```bash
npx prisma generate   --schema prisma/uam/schema.prisma
npx prisma generate   --schema prisma/vvft/schema.prisma
npx prisma validate   --schema prisma/uam/schema.prisma
npx prisma validate   --schema prisma/vvft/schema.prisma
npx prisma migrate dev    --schema prisma/uam/schema.prisma  --name <change>   # against scratch/dev DB
npx prisma migrate dev    --schema prisma/vvft/schema.prisma --name <change>
npx prisma migrate deploy --schema prisma/uam/schema.prisma                    # CI/CD; NOT per request
npx prisma migrate deploy --schema prisma/vvft/schema.prisma
```

## Migrations present

- `..._init` — generated `migrate diff --from-empty`. 
- `..._rls_constraints` — raw SQL: extension, app role + grants, **RLS on every table** (default-deny; policy to app role only), append-only audit + immutable merge triggers, `updated_at`, symmetric no-dup + canonical ordering, CHECK, partial unique, `gen_random_uuid`, RBAC seeds, master-data seeds. 
- `migration_lock.toml`. **Not applied in this environment.**

## Notes

- `*_DATABASE_URL` pooled runtime; `*_DIRECT_URL` direct for migrations. Supabase pooling + `pgbouncer=true`, small `connection_limit`.
- Raw SQL appended in migrations for **RLS**, `append-only` triggers, `updated_at`, `gen_random_uuid()`, `CREATE EXTENSION`, **expression/partial unique indexes**. Not expressible in Prisma schema.
- `person_id` BIGINT IDENTITY + `person_uuid`; phones TEXT; `profile_data` read model only.
- **Generated clients:** output `backend/generated/uam-client` + `backend/generated/vvft-client` (gitignored). run `prisma generate`. Runtime `@prisma/client`. Not committed.
