# Module Context — uam

## 1. Module Overview
User Access Management on **UAM Supabase project (`vvft-uam`)**: user profiles, account status, **role master, permission master, role-permission mapping, user-role mapping**, admin/support/user account management, resource-level access, security events, login history, notification preferences. Authoritative identity service for other modules. Supabase Auth authoritative for credentials.

## 2. Business Requirements
PRD §4 (roles + RBAC §4.5), §6.1, §7. Four platform roles SUPER_ADMIN/ADMIN/SUPPORT/USER; family-group roles separate. **Only SA assigns SA + safeguards + ≥1 active SA.** Admin can't create/promote SA; can't change security-critical unless delegated; can't bypass audit/approval. Support restricted. **Public registration can't assign admin.** RBAC enforced backend + RLS. User account status.

## 3. Module Boundaries
UAM ≠ VVFT family data. **No auth secrets shared.** Cross-module uses stable `user_uuid`. Other modules call UAM **identity service**; **messaging doesn't query UAM auth tables.** Notification prefs authoritative in UAM. No cross-DB FK.

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/uam`, `backend/uam`. (PRD §28.5.) DB `prisma/uam`.

## 5. Database Dependencies
**UAM.** `user_profiles`, `role_master`, `permission_master`, `role_permissions`, `user_role_assignments`, `user_sessions`, `user_notification_preferences`, `user_login_history`, `security_audit_logs`, `uam_audit_logs`. Supabase `auth.users`. See `docs/database/UAM_DATABASE.md`.

## 6. API Dependencies
`/api/v1/users`, `/roles`, `/permissions`, `/admin`, `/support`, `/sessions`. Per `docs/api/API_INDEX.md`. SA/ADMIN/SUPPORT scoped. Notification prefs. **No email/phone exposure cross-module.**

## 7. Frontend Dependencies
User management; admin/support management; roles/permissions; account; notification prefs. (admin UI mostly in `admin`.)

## 8. Backend Dependencies
routes/controllers/services/repository; `requireRole`/permission middleware; resource-level checks; Zod; audit; rate limits.

## 9. Business Rules
RBAC invariants; SA safeguards; no secrets; audit role/permission changes; **default USER**; account status transitions audited.

## 10. Security and Authorization
RLS; least privilege; append-only audit; no user update/delete audit; SA-only SA; **no self-escalation**; restricted admin.

## 11. Integration Dependencies
`auth`, `authenticator`, `admin`, `support`, `notifications`, `messaging`, `audit`, all modules (authz). 

## 12. Testing
RBAC matrix; SA safeguards; no enumeration; RLS; audit; no secrets.

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`IN_PROGRESS` — Phase 1: RBAC + session + `/me`,`/sessions`,`/roles`,`/permissions`,`/users` + `uamService` + `authenticate`/`requireRole` + `uam_app NOBYPASSRLS`; `uamRouter` tested (backend 20 tests pass). Super-Admin assignment UI + role-permission admin + real-provider verification pending.
