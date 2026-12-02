# UAM Database (`vvft-uam`)

Independent Supabase PostgreSQL project #1. PRD §6.1. **Supabase Auth + app tables.** RLS on every exposed table. No cross-DB FKs; Supabase user UUID is external reference. Schema: `prisma/uam/schema.prisma`. Migrations: `prisma/uam/migrations/`. Status: schema prepared; no migration applied.

---

## Supabase Auth

`auth.users` managed by Supabase; **not recreated or managed via Prisma.** Identity UUID referenced as `user_uuid`. Password + email verification + Google OAuth + TOTP MFA via Supabase Auth. No auth secrets in VVFT.

## Conventions

- PK `*_id BIGINT GENERATED ALWAYS AS IDENTITY`; external `*_uuid UUID`. `user_uuid` = Supabase user UUID.
- `created_at`, `updated_at TIMESTAMPTZ`. `updated_at` trigger. Append-only audit tables.
- Secrets: `secret_encrypted`, `*_hash`, `token_hash`, `code_hash`; **never returned**; redacted in audit.

## Tables

### `user_profiles`
User account profile (1:1 with Supabase user). `user_uuid` UUID UNIQUE NOT NULL; `username`/`user_id` unique (case-insensitive; server-side username→account lookup; **no enumeration**); `email` unique (mirror; authoritative in Supabase Auth; **never exposed cross-module/messaging**); `full_name`; `mobile_number` TEXT nullable (**as text; access-controlled**); `account_status` (`PENDING_VERIFICATION,ACTIVE,SUSPENDED,DEACTIVATED,LOCKED`); `terms_accepted_at`; `privacy_consent_at`; `last_login_at`; `profile_data JSONB {}`; `created_at`,`updated_at`. **Default role USER; public registration can't assign admin.** RLS: self + authorized admin.

### `role_master`
`role_id`; `role_code` UNIQUE (`SUPER_ADMIN,ADMIN,SUPPORT,USER`); `role_name`; `description`; `is_system`. Seeded.

### `permission_master`
`permission_id`; `permission_code` UNIQUE; `module`; `action`; `description`. Seeded.

### `role_permissions`
`role_permission_id`; `role_id`→role_master; `permission_id`→permission_master; UNIQUE(`role_id`,`permission_id`).

### `user_role_assignments`
`assignment_id`; `user_uuid`; `role_id`→role_master; `assigned_by_user_uuid` nullable; `assigned_at`; `revoked_at` nullable; `is_active`. Partial unique active (`user_uuid`,`role_id`). **Only SA assigns SA; ≥1 active SA always; Admin can't create/promote SA; audited.** Family-group roles separate (VVFT `family_group_member`).

### `user_sessions`
`session_id`; `user_uuid`; `session_token_hash`; `ip_address` nullable; `user_agent` nullable; `created_at`; `last_seen_at`; `expires_at`; `revoked_at` nullable; `revoked_reason`. Token hashed. (Supabase Auth manages real session; this mirrors for revocation/admin.) **Password reset revokes sessions.** Audit login/logout.

### `user_mfa_settings`
`setting_id`; `user_uuid` UNIQUE; `mfa_type` (`TOTP`); `is_enabled`; `enrolled_at`; `disabled_at`; `last_verified_at`; `supabase_factor_id`/`mfa_factor_reference` nullable; `secret_encrypted` nullable (**encrypted at rest; server key; never returned**); `recovery_*`. Prefer Supabase Auth MFA; no parallel engine. **Disable requires re-auth.** Audit + notify. **No third Supabase project.**

### `user_mfa_recovery_codes`
`recovery_id`; `user_uuid`; `code_hash` UNIQUE; `created_at`; `used_at` nullable; `revoked_at` nullable. **Hashed; one-time; never returned after generation.** Audit recovery.

### `user_login_history`
`login_id`; `user_uuid` nullable; `attempted_identifier` masked/hashed nullable; `login_method` (`PASSWORD,USERNAME_PASSWORD,EMAIL_PASSWORD,GOOGLE_OAUTH,TOTP,RECOVERY_CODE`); `result` (`SUCCESS,FAILURE`); `failure_reason`; `ip_address`; `user_agent`; `created_at`. **No secrets.** Feeds lockout + security notifications.

### `password_reset_audit`
`password_reset_audit_id`; `user_uuid` nullable; `email_hash` nullable; `requested_at`; `completed_at` nullable; `result_status`; `ip_address`; `request_id`. **Never reveal email existence.** No reset token stored in clear. Audit.

### `security_audit_logs` (append-only)
`audit_id`; `actor_user_uuid` nullable; `event_type`; `severity`; `description`; `metadata JSONB` redacted; `request_id`; `source_ip`; `user_agent`; `created_at`. Security events: login/logout, lockout, MFA changes, reset, role/permission change, security config, failed privileged. **No secrets.** No user update/delete; restricted admin read. (Could partition later.)

### `uam_audit_logs` (append-only)
Full audit schema (PRD §21.2): `audit_id`,`actor_user_uuid`,`actor_role`,`action`,`module`,`entity_type`,`entity_uuid`,`old_values`,`new_values`,`request_id`,`source_ip`,`user_agent`,`reason`,`timestamp`,`result_status`. Redacted; append-only; restricted admin read.

### `user_notification_preferences`
`preference_id`; `user_uuid` UNIQUE; `family_discoveries` bool; `submission_updates` bool; `family_activity` bool; `new_messages` bool; `email_family_discoveries` bool; `email_submission_updates` bool; `email_family_activity` bool; `email_new_messages` bool; `email_security` bool; **`security_notifications` always on (not silently disableable); messaging prefs don't disable essential safety/account notices**; `preferences JSONB`; `updated_at`. **Authoritative; not duplicated across DBs (PRD §19.7).** Audit changes. (PRD suggests UAM.) See `notifications`.

## Cross-DB references
`user_uuid` (Supabase UUID) referenced in VVFT `*_user_uuid`; no cross-DB FK. **UAM identity service** for user data; messaging doesn't query UAM auth tables directly.

## Indexes
Unique on username/email/user_uuid; active role unique; user_uuid on assignments/sessions/mfa/login; created_at on audit; event_type on security logs. RLS everywhere.

## RLS (raw SQL migration)
Default deny; self access; admin-scoped reads; **audit append-only; no update/delete by users; prefs self; MFA self + server.**
