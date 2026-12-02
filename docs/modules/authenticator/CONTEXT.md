# Module Context — authenticator

## 1. Module Overview
**Separate authenticator module** in UAM (PRD §6.4): TOTP enrollment/verification, recovery codes, MFA disablement, session security events. Logically separated from `auth`/`uam`. **Google Authenticator (TOTP) ≠ Google OAuth login.** Prefer **Supabase Auth MFA**; no parallel engine; no third Supabase project.

## 2. Business Requirements
PRD §6.4, §7.4, §27. Workflow Security Settings→enable→enroll→QR+manual key→verify→enable→recovery codes→require per policy. Secrets encrypted at rest; never exposed; **disable requires re-auth**; secure recovery; log enrollment/verify-failure/disable/recovery; **rate-limit**; security notification. Protected UAM tables. Submodules: authn, password, OAuth, TOTP, enroll, verify, recovery, session, security-event.

## 3. Module Boundaries
Owns TOTP + recovery + security-event logging; uses `auth` (session), `uam`; notifies `notifications`. **No E2EE etc.** No family data.

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/authenticator`, `backend/mfa`. (PRD §28.5.)

## 5. Database Dependencies
**UAM.** `user_mfa_settings`, `user_mfa_recovery_codes`, `user_sessions`, `security_audit_logs`, `uam_audit_logs`, `user_login_history`. `ENCRYPTION_KEY`. Supabase Auth MFA factor ref. No third project. No cross-DB FK.

## 6. API Dependencies
`/api/v1/mfa/*`, `/sessions`. Per `docs/api/API_INDEX.md`. Rate-limited. No secret returned. Re-auth for disable/recovery. 

## 7. Frontend Dependencies
Security Settings; enable/disable; QR; manual key entry; recovery codes; re-auth.

## 8. Backend Dependencies
TOTP service; enroll; verify; recovery; session; security-event; encryption; rate-limit; Zod; audit. **No secret in responses.**

## 9. Business Rules
No parallel engine if Supabase supports; secrets encrypted; recovery hashed+one-time; never expose; re-auth disable; audit + notify; rate-limit; **can't silently disable security notices.**

## 10. Security and Authorization
Protected tables; RLS; server-side encryption key; append-only security audit; no secret in logs; restricted; re-auth.

## 11. Integration Dependencies
`auth`, `uam`, `notifications` (security alerts), `audit`. Supabase Auth MFA.

## 12. Testing
Enroll/verify; recovery; disable re-auth; no secret exposure; rate-limit; audit; RLS.

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
