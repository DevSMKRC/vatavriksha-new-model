# Registration & Authentication Workflow

PRD §7, §29.4; `docs/modules/auth`, `uam`, `authenticator`.

---

## Registration
1. Collect full name, unique email, unique user ID/username, password + confirm, optional mobile, terms + privacy consent.
2. Server-side Zod validation + password policy; **no admin role assignment**; **default USER**.
3. Supabase Auth `signUp`; **email verification enabled**; create `user_profiles`; assign USER role; **audit registration**; security notification as applicable.
4. Verify email → `PENDING_VERIFICATION → ACTIVE`.
5. Uniqueness enforced (DB + Supabase); no enumeration leaks.

## Login
- **User ID + password:** server-side username→account resolution (no public enumeration) → Supabase Auth; **email + password**; **Google OAuth**. Supabase Auth authoritative. Secure session.
- **MFA:** if enrolled, require TOTP step (or recovery) per policy. Rate-limit; lockout/throttle. **Login/logout + new-login security audit + notification.**

## TOTP MFA enroll (PRD §7.4)
Security Settings → Enable Authenticator → server initiates enrollment (**Supabase Auth MFA preferred**) → QR + manual key → user enters code → validate → enable → **generate recovery codes (hashed; shown once)** → require per policy. Secrets encrypted at rest; never returned; **disable requires re-auth**; secure recovery; **log + notify**; rate-limit. `user_mfa_settings` + `user_mfa_recovery_codes`. Security-critical notification not silently disableable.

## Forgot / reset password (PRD §7.5)
Request (email) → **always generic response; never reveal email exists** → Supabase reset email → secure link → validate new password → update → **revoke appropriate sessions** → **security event + `password_reset_audit`**. No secrets in logs. Re-auth for sensitive changes.

## Google OAuth
Supabase OAuth; Google Cloud creds; authorized redirects (dev/prod); account-linking policy; verified email handling; secure session. **Separate from TOTP.**

## Session
Secure; verified server-side; revocable; `user_sessions`; **reset revokes**; logout audited.
