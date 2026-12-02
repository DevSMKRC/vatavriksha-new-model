# Authentication Architecture

Supabase Auth authoritative; two-project UAM/VVFT. PRD §6.4, §7. Status: baseline.

---

## 1. Separate Authenticator module (UAM, PRD §6.4)

Logically separated from user/role management. Submodules:

1. Authentication service
2. Password authentication
3. Google OAuth service
4. TOTP authenticator service
5. MFA enrollment service
6. MFA verification service
7. Recovery-code service
8. Session management service
9. Security-event logging service

Ownership: `frontend/authenticator`, `backend/mfa`, UAM tables. **No third Supabase project for TOTP.** Google OAuth (login) ≠ Google Authenticator (TOTP MFA). Module: `authenticator`. See `docs/modules/authenticator/CONTEXT.md`.

## 2. Authentication (Supabase Auth, PRD §7)

- **Registration** (§7.1): full name, email, user ID/username (unique), password + confirm, mobile optional, terms + privacy consent. **Email verification enabled.** Email unique. Password policy. Account status tracked. **Default role USER. Public registration can never assign admin roles.**
- **Login** (§7.2): user ID + password, email + password, **Sign in with Google**. Supabase Auth authoritative. **User ID login** = secure server-side username→account lookup before authenticating via Supabase Auth; **no email-enumeration endpoint.** Never reveal whether an email exists.
- **Google OAuth** (§7.3): Supabase Auth OAuth; Google Cloud creds; authorized redirect URLs; dev+prod callbacks; **account-linking policy**; email verification handling; secure session creation.
- **Session management:** secure session handling; `user_sessions` mirror + revocation; token verification server-side; rate limits; login/logout audit.

## 3. TOTP MFA (Google Authenticator, PRD §7.4)

Workflow: Security Settings → Enable Authenticator → server initiates TOTP enrollment → QR + manual setup key → user scans → enters code → server validates → MFA enabled → **recovery codes generated** → require MFA on protected logins per policy.

- **Use Supabase Auth MFA (TOTP) capabilities where supported instead of a parallel engine.** Authenticator info in protected UAM tables.
- **TOTP secrets encrypted at rest** server-side (`user_mfa_settings.secret_encrypted`, `ENCRYPTION_KEY`); **never exposed via API.**
- **Recovery codes hashed** (`user_mfa_recovery_codes.code_hash`); one-time; shown once.
- **MFA disablement requires re-authentication.** Secure recovery workflows. Log enrollment, verification failures, disablement, recovery. **Rate-limit verification attempts.** Security-critical notifications on MFA changes (not silently disableable).
- Store `supabase_factor_id` reference; `mfa_factor_reference`; `is_enabled`; `enrolled_at`; `last_verified_at`.

## 4. Forgot / reset password (PRD §7.5)

Request reset → email → secure link → set new password → validate → **appropriate existing sessions revoked** → **security event recorded**. **Never reveal whether an email exists** in initial request. `password_reset_audit`. No secrets in logs. Re-auth for sensitive changes.

## 5. RBAC (PRD §4.5)

Four platform roles: **SUPER_ADMIN, ADMIN, SUPPORT, USER**. Family-group membership roles are **separate**. Implement role master, permission master, role-permission mapping, user-role mapping, **resource-level access checks**. **Enforced by backend APIs + RLS**, not only frontend.

- Only **Super Admin** assigns/changes Super Admin. Super Admin demotion/suspension/deletion needs **additional safeguards**; **must not leave platform without an active Super Admin.**
- Admin **cannot** create/promote Super Admin; cannot change security-critical settings unless delegated; **cannot bypass audit/approval.**
- Support **cannot** approve submissions, merge identities, delete canonical records, change roles, unrestricted bulk import, modify security config, or read private conversations unless authorized for a specific moderation case (audited).
- Users **cannot approve their own submissions.**

Role/permission seed data + grants are part of UAM migrations. **Users must not directly approve own submissions** (also enforced in `approvals`, not just UI).

## 6. Security events (UAM, PRD §6.1, §21)

Registration, login/logout, MFA enrollment/change/recovery/verification-failure, password reset, new login, lockout, role/permission change, security config change → `security_audit_logs` / `uam_audit_logs` (+ notifications for security-critical events). Redact secrets. Append-only.

## 7. What lives where

- **UAM:** identity, credentials-adjacent references, roles, permissions, MFA, sessions, login history, security audit, notification preferences. **No auth secrets in VVFT.** Supabase-managed `auth.users` not Prisma-managed.
- **VVFT:** external `*_user_uuid` references to Supabase user UUID; no credentials.
