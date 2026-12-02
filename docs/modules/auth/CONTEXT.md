# Module Context — auth

## 1. Module Overview
Frontend + backend authentication entry points: registration, login (user ID / email + password), Google OAuth, email verification, forgot/reset password, logout, session bootstrap. Wraps **Supabase Auth**. No auth secrets in browser.

## 2. Business Requirements
PRD §7.1–§7.3, §7.5. Registration fields + consent; unique email + username; password policy; email verification; default USER; no public admin assignment; user ID + email login; username→account lookup server-side w/o enumeration; Google OAuth + linking + verified email; secure session; **never reveal email existence**. MFA handoff to `authenticator`. **Separate authenticator module.**

## 3. Module Boundaries
Auth ≠ RBAC (`uam`) ≠ TOTP (`authenticator`) ≠ Google OAuth (login) vs Google Authenticator (MFA). No family data here. Uses UAM identity service.

## 4. Folder and File Mapping
Not created yet. Proposed ownership: `frontend/auth`, `backend/auth`. (PRD §28.5.)

## 5. Database Dependencies
**UAM.** `user_profiles`, `user_login_history`, `password_reset_audit`, `security_audit_logs`, `uam_audit_logs`, `user_sessions`, `user_role_assignments`. Supabase `auth.users` (managed; not Prisma). No VVFT tables. No cross-DB FK.

## 6. API Dependencies
`/api/v1/auth/*` (register, login, logout, verify-email, forgot-password, reset-password, callback, session). Per `docs/api/API_INDEX.md`. Authn; no secrets in responses. Calls `uam`, `authenticator`. See `REGISTRATION_WORKFLOW.md`.

## 7. Frontend Dependencies
Pages: register, login, verify-email, forgot/reset, OAuth callback. Components/forms (RHF+Zod); hooks; service calling API. No service-role key; only anon key + tokens.

## 8. Backend Dependencies
routes/controllers/services/repository; `requireAuth` middleware; `uam` identity service; `authenticator` handoff; Zod schemas; centralized errors; rate limits; audit.

## 9. Business Rules
No enumeration; no admin self-assign; verify email; uniqueness; reset revokes sessions; security event; never log secrets; **not auto-approve anything.**

## 10. Security and Authorization
RLS; server token verify; rate limit; lockout; no secrets; audit; security notifications; **not rely on UI.**

## 11. Integration Dependencies
`uam`, `authenticator`, `notifications` (security alerts), `audit`, `user-dashboard`. Supabase Auth. 

## 12. Testing
Registration validation; uniqueness; no enumeration; OAuth; reset; session; rate-limit; security tests.

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
