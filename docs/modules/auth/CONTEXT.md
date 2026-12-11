# Module Context — auth

## 1. Module Overview
**PHASE 1 IMPLEMENTED + TESTED (backend).** Server-side authentication on **Supabase Auth (UAM)**: registration, login (user ID **or** email + password), logout, session management, forgot/reset password, password security, auth middleware, **RBAC**, no-secret responses. Frontend auth screens NOT yet built. **Google OAuth + TOTP not in this scope** (see `authenticator`, PRD Phase 2).

## 2. Business Requirements
PRD §7.1–§7.3,§7.5,§4.5,§6.1,§27. Registration fields + consent; unique email+username; strong password (≥12 + complexity); email verification; **default USER; public can't assign admin**; user id + email login; **username→account server-side; no enumeration**; Supabase Auth authoritative; secure session; **logout; session revoke; no secrets; rate-limit; no enumeration; reset revokes sessions; security event; audit.** **No fake auth; no hardcoded creds.**

## 3. Module Boundaries
`auth` (backend `modules/auth`, `middleware/authenticate`, `lib/supabaseUam`, `services/uamService`) on **UAM only**; `uam` RBAC; `authenticator` TOTP; `mfa`. No VVFT writes. No service-role to browser. **No claiming real provider tested.**

## 4. Folder and File Mapping
- backend: `backend/src/modules/auth/{auth.routes,auth.controller,auth.service,auth.schemas,auth.schemas.test,auth.service.test}.ts`; `backend/src/middleware/{authenticate,rateLimit,authenticate.test}.ts`; `backend/src/lib/supabaseUam.ts`; `backend/src/services/uamService.ts`. 
- frontend `frontend/src/modules/auth` (NOT built). 
- mounted `/api/v1/auth`. 

## 5. Database Dependencies
**UAM.** `user_profiles`,`role_master`,`permission_master`,`user_role_assignments`,`user_sessions`,`user_login_history`,`password_reset_audit`,`security_audit_logs`,`uam_audit_logs`. Supabase `auth.users`. `uam_app`. **Not VVFT.**

## 6. API Dependencies
`/api/v1/auth/{register,login,logout,forgot-password,reset-password}`; `/me`,`/sessions`,`/sessions/revoke`,`/roles`,`/roles/master`,`/permissions`,`/users`. `docs/api/openapi.json`. `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
NOT built. (registration/login/forgot/reset + protected routes + session persistence; no secrets in browser.) 

## 8. Backend Dependencies
`getSupabaseUam` (server-only `UAM_SUPABASE_*`); `uamService`; `uamDb`; `requireAuth`,`requireRole`,`rateLimit`; Zod; `errorHandler`. 

## 9. Business Rules
No self-approval etc n/a; default USER; no admin self-assign; no enumeration; no secrets; audit + login history + security; session token hashed; append-only. **`/api/health` not DB-backed.** 

## 10. Security and Authorization
Server-side verify; RBAC SA/ADMIN/SUPPORT/USER; **no UI-only; no service-role to frontend; no `.env`; no secrets in logs/responses; RLS; `uam_app NOBYPASSRLS`.** 

## 11. Integration Dependencies
`uam`,`authenticator`,`notifications`,`audit`,`user-dashboard`. Supabase Auth. 

## 12. Testing
`auth.schemas.test`(7) `auth.service.test`(6) `authenticate.test`(4) + app(3): **20 backend tests pass; `npm run build` pass.** **NOT tested against real Supabase Auth provider** (no provider config; no real signup; nothing printed). 

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-03 | auth.*, authenticate, rateLimit, supabaseUam, uamService, app | Phase 1 auth + RBAC | none | `/api/v1/auth/*`,`/me`,`/sessions`,`/roles`,`/permissions`,`/users` | no |
| 2026-12-08 | auth.registration.test, auth.service.test | Regression coverage for `POST /api/v1/auth/register`, invalid input, verification flow, unknown API 404s, health; no production change | none | no | no |

## 14. Current Implementation Status
`IN_PROGRESS` (backend Phase-1 tested; frontend + TOTP/Google + real-provider verification pending)

## UI-01 frontend release slice — consolidated PRD§§7/8/25.4
Public/information/auth responsive presentation and shared sidebar dashboard implemented without backend/schema/provider changes. Actual files and unmet consolidated requirements/tests/preview limits: docs/implementation/FRONTEND_REFRESH.md. UI uses existing API routes, no fake counts/records/contact/message actions. Admin link follows existing roles; backend remains security boundary. Login setSession error now blocks false redirect. Dashboard query keys partition recent-member cache by user ID; component test. New Branch isolates all prior unpublished security migrations/work from this UI PR. No production data/role/Auth/env modification or full-product completion claim.
