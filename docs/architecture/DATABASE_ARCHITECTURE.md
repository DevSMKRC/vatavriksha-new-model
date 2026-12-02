# Database Architecture

Two **independent** Supabase PostgreSQL projects. PRD §6. Status: baseline; schemas prepared, no migrations applied.

---

## 1. Projects

| | UAM | VVFT |
|---|---|---|
| Suggested name | `vvft-uam` | `vvft-family-tree` |
| Purpose | identity, authn, authz, admin access, security | genealogy, persons, relationships, family groups, submissions, evidence, master data, imports, notifications, messaging, VVFT audit |
| Owns | Supabase Auth + app tables (§6.1) | family tables (§6.2) |
| Credentials | own; `UAM_*` env | own; `VVFT_*` env |
| Prisma schema | `prisma/uam/schema.prisma` | `prisma/vvft/schema.prisma` |
| Migrations | `prisma/uam/migrations/` | `prisma/vvft/migrations/` |
| Prisma client | generated `uam-client` | generated `vvft-client` |

**Separate database boundaries, not just schemas.**

## 2. Separation rules (PRD §6.3)

1. Two independent projects; own credentials/env per project.
2. Separate Prisma schema + migration history per project.
3. No shared tables; no direct cross-database FKs.
4. Cross-project references use **stable UUIDs** (e.g. Supabase user UUID ↔ `recipient_user_uuid`, `actor_user_uuid`, `contributor_user_uuid`, `submitter_user_uuid`, `created_by_user_uuid`, `asserted_by_user_uuid`, messaging `user_uuid`).
5. Cross-database operations use **authenticated server-side services**.
6. **No service-role key in frontend.**
7. Don't assume cross-DB FKs. **Dedicated UAM and VVFT service/repository boundaries**; Messaging must not query UAM auth tables directly — call UAM identity service.
8. Recoverable cross-DB ops; **outbox** + idempotent consumers (§24).

**Supabase Auth** managed `auth.users` remains under Supabase control. **Do not recreate/manage `auth.users` in Prisma migrations.** Use Supabase Auth user UUID as external identity reference. App table `user_profiles.user_uuid` mirrors it; no FK to `auth.*` in Prisma-managed tables (can add raw FK in raw SQL only if Supabase recommends; default: no).

## 3. UAM tables (PRD §6.1)

`user_profiles`, `role_master`, `permission_master`, `role_permissions`, `user_role_assignments`, `user_sessions`, `user_mfa_settings`, `user_mfa_recovery_codes`, `user_login_history`, `password_reset_audit`, `security_audit_logs`, `uam_audit_logs`, `user_notification_preferences`. Details: [UAM_DATABASE.md](../database/UAM_DATABASE.md).

## 4. VVFT tables (PRD §6.2)

Core identity: `person_master`, `person_profile`, `person_name_registry`, `person_attribute_claim`.
Relationships: `relationship_registry`, `relationship_assertion`, `relationship_evidence`, `identity_resolution`, `identity_merge_audit`.
Family: `family_group`, `family_group_member`, `family_group_invitation`.
Submissions: `user_submission`, `submission_review`, `submission_change_set`, `submission_comment`, `submission_status_history`.
Master data: `masterdata_category`, `masterdata_value`, `person_masterdata_mapping`, `location_master`.
Evidence/imports: `evidence_registry`, `import_job`, `import_job_row`, `import_error_log`.
Notifications/discovery: `notification_registry`, `notification_delivery`, `notification_event`, `discovery_event`, `discovery_recipient`.
Messaging: `message_conversation`, `message_participant`, `message_request`, `message_registry`, `user_block_registry`, `message_report`, `message_audit_logs`.
Audit: `vvft_audit_logs`. Details: [VVFT_DATABASE.md](../database/VVFT_DATABASE.md).

## 5. Key `person_master` design (PRD §17.1)

`person_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY`, `person_uuid UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE`, `record_status` (`ACTIVE|INACTIVE|MERGED|DELETED`), `merged_into_person_id BIGINT NULL → person_master`, `created_at`, `updated_at`. Not identified solely by name.

## 6. Relationship model (PRD §17.2–17.4)

- `relationship_registry`: `relationship_id`, `from_person_id`, `to_person_id`, `relationship_type`, `relationship_category`, `verification_status`, `confidence_score`, `is_user_confirmed`, `valid_from`, `valid_to`, `relationship_details JSONB`, timestamps.
- Directed types: `PARENT_OF, FATHER_OF, MOTHER_OF, ADOPTIVE_PARENT_OF, STEP_PARENT_OF, GUARDIAN_OF`. Symmetric: `SPOUSE_OF, SIBLING_OF`.
- **Symmetric canonical ordering** (e.g. `LEAST(from,to)`/`GREATEST(from,to)`) + unique index → no reverse duplicates. (Raw SQL migration; Prisma can't express.)
- Child parent-child types: `BIOLOGICAL, ADOPTIVE, STEP, FOSTER, GUARDIAN, OTHER, UNKNOWN`; a child may have >2 parental relationships. **No `BIOLOGICAL` spouse category.**
- Spouse categories `LEGAL_MARRIAGE, DOMESTIC_PARTNERSHIP, PARTNERSHIP, OTHER, UNKNOWN`; statuses `CURRENT, ENDED, UNKNOWN`; end reasons `DIVORCED, WIDOWED, ANNULLED, SEPARATED, OTHER, UNKNOWN`; details in `relationship_details`. Not forced to provide legal-marriage info. (Final vocabulary = PRD §33 #3.)
- `relationship_assertion`: source claims separate from canonical; `object_person_id` **nullable** (unresolved); preserve originals + evidence + `review_status`. Accepted spouse = canonical `relationship_registry` row; spouse JSON is read model only.
- `identity_resolution`: no self-candidates; unique unordered pair; score never auto-merges; `identity_merge_audit` immutable.
- Sibling types `FULL_SIBLING, HALF_SIBLING, STEP_SIBLING, ADOPTIVE_SIBLING, OTHER, UNKNOWN`.

## 7. Constraints & integrity (PRD §25.3)

FKs, CHECK, UNIQUE, partial unique, NOT NULL where appropriate; `gen_random_uuid()`; indexes on FKs + searched columns (`normalized_name`, `phonetic_code`, `person_uuid`, `relationship_type`, `verification_status`, `recipient_user_uuid`, `conversation_id`, `created_at`, ...); pagination; transactions for multi-record ops; **append-only audit**; `updated_at` triggers.

## 8. RLS (PRD §4.5, §27.1)

**Enable RLS on every table exposed through Supabase APIs.** Enforce **server-side + RLS**, not only frontend hiding. Prisma with a privileged/service connection must **not** be used to bypass RLS/auth; least-privilege DB roles. Append-only audit: no user UPDATE/DELETE. Restricted admin reads. Private storage + signed URLs. **Prisma is not a substitute for authorization.** Policies are raw SQL appended in migrations; document per table. See [SECURITY_ARCHITECTURE.md](SECURITY_ARCHITECTURE.md) + [MIGRATION_GUIDELINES.md](../database/MIGRATION_GUIDELINES.md).

## 9. Prisma + Vercel (PRD §26)

Reusable Prisma client per serverless env; **Supabase pooling** runtime (`*_DATABASE_URL`, transaction pooler, `pgbouncer=true`, `connection_limit=1` where appropriate); **separate direct connection** for migrations (`*_DIRECT_URL`); no client-side secrets; version-controlled migrations; **no migrations per request**; compatible Node runtime; **separate clients + independent histories**; env per development/preview/production. Reference Prisma/Supabase docs at implementation time (versions change). See [MIGRATION_GUIDELINES.md](../database/MIGRATION_GUIDELINES.md).

## 10. Two Supabase projects don't merge

UAM and VVFT are never one DB / shared tables; no third project for TOTP (PRD §6.4); notification preferences stored once (UAM) — no unsynchronized duplication (PRD §19.7).
