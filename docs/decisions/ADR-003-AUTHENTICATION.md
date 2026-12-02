# ADR-003: Supabase Auth, Google OAuth, TOTP MFA, RBAC

- **Status:** Accepted (PRD baseline v2.1)
- **Date:** 2026-12-01
- **PRD refs:** §4, §6.4, §7

## Context

Need secure registration/login, Google OAuth, TOTP MFA, session management, and role-based access, while keeping a **separate authenticator module** in UAM and never exposing secrets.

## Decision

**Supabase Auth is the authoritative authentication provider** on UAM.

- Registration: full name, unique email, unique user ID/username, password + confirm, optional mobile, terms + privacy consent; **email verification enabled**; secure password policy; account status; **default role USER**; **public registration can't assign admin roles**.
- Login: user ID + password, email + password, **Google OAuth** (Supabase). **User ID login** = secure server-side username→account lookup; **no email-enumeration endpoint**; **never reveal email existence**.
- **Google OAuth ≠ Google Authenticator.** OAuth uses Supabase OAuth + account-linking + verified email + secure session; redirect URLs dev/prod.
- **TOTP MFA (Google Authenticator):** Security Settings → enroll → QR + manual key → verify → enable → **recovery codes** → require per policy. **Use Supabase Auth MFA (TOTP) where supported instead of a parallel engine.** **TOTP secrets encrypted at rest; never returned; recovery codes hashed; disable requires re-auth; secure recovery; log enrollment/verification-failure/disable/recovery; rate-limit.** Authenticator info in protected UAM tables.
- **Forgot password:** request → email → secure link → validate new password → **revoke appropriate sessions** → **security event**; never reveal email existence.
- **Dedicated authenticator module (PRD §6.4)** in UAM with submodules (authn, password, OAuth, TOTP, enroll, verify, recovery, session, security-event). **No third Supabase project for TOTP.**
- **RBAC:** roles SUPER_ADMIN/ADMIN/SUPPORT/USER (+ separate family-group roles); role/permission master; mapping; resource-level checks; **backend + RLS**. Only **SA** assigns SA + safeguards + **≥1 active SA**; Admin can't create/promote SA; Support restricted; **no self-approval**. Sessions secure; revocable; rate-limit auth/MFA; lockout/throttle; audit; security notifications.

## Consequences

- Less custom auth to maintain; rely on Supabase correctness + verify.
- Server-side token verification + UAM role lookup required.
- Some MFA details depend on Supabase feature support; fallback protected UAM tables if needed (still no parallel engine if Supabase supports it).

## Alternatives considered

Custom auth engine (rejected). Parallel TOTP engine (rejected if Supabase supports MFA; PRD says prefer Supabase). Third project for TOTP (rejected). Admin assignable by non-SA (rejected).

## References

docs/architecture/AUTHENTICATION_ARCHITECTURE.md, docs/modules/authenticator/CONTEXT.md, ADR-001.
