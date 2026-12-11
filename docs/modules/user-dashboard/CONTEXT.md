# Module Context — user-dashboard

## 1. Module Overview
Dedicated user dashboard + overview. Sections: overview, my profile, my family groups, add family member, family tree, my submissions, import, notifications, messages, account settings, security settings. **Admin dashboard is separate (`admin`); authorization + navigation separated.** Scoped to authorized data only.

## 2. Business Requirements
PRD §8. Overview shows (only within authorized scope): total authorized family members; pending/approved/rejected submissions; drafts; recent family updates; import history; unread notifications; unread message count. 

## 3. Module Boundaries
Composes other modules' public APIs; owns no canonical data. **Separate from admin.** Only display stats in user's authorized scope.

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/user-dashboard`, `backend/dashboard`. (PRD §28.5.)

## 5. Database Dependencies
**UAM + VVFT (via APIs).** Reads `user_profiles`, `user_role_assignments`, `notification_registry`, + VVFT `person_*`, `family_group*`, `user_submission`, `import_job`, `message_*`. No cross-DB joins; no direct repository access across modules. RLS.

## 6. API Dependencies
`/api/v1/dashboard` (+ `/users`, `/family-groups`, `/persons`, `/submissions`, `/imports`, `/notifications`, `/conversations`...). Per `docs/api/API_INDEX.md`. Authorized only.

## 7. Frontend Dependencies
Dashboard page; sections; widgets; notification bell; routing; hooks (TanStack Query).

## 8. Backend Dependencies
`dashboard` service aggregating via public services; no cross-module repository access.

## 9. Business Rules
**Only authorized stats;** no pending/private leakage; unread counts correct; separate admin.

## 10. Security and Authorization
Authn; RLS; resource-level; no unauthorized family info; **not rely on UI.**

## 11. Integration Dependencies
`uam`, `persons`, `family-tree`, `submissions`, `user-import`, `notifications`, `messaging`, `auth`, `authenticator`, `admin`. 

## 12. Testing
Scoped stats; unread; no leakage; separation from admin.

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`

## UI-01 frontend release slice — consolidated PRD§§7/8/25.4
Public/information/auth responsive presentation and shared sidebar dashboard implemented without backend/schema/provider changes. Actual files and unmet consolidated requirements/tests/preview limits: docs/implementation/FRONTEND_REFRESH.md. UI uses existing API routes, no fake counts/records/contact/message actions. Admin link follows existing roles; backend remains security boundary. Login setSession error now blocks false redirect. Dashboard query keys partition recent-member cache by user ID; component test. New Branch isolates all prior unpublished security migrations/work from this UI PR. No production data/role/Auth/env modification or full-product completion claim.
