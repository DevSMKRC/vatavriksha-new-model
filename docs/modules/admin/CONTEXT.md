# Module Context — admin

## 1. Module Overview
Separate administrative dashboard + administration. Sections: admin dashboard, user mgmt, admin mgmt, support mgmt, submission approvals, family data mgmt, bulk upload, gothra, community, location, duplicate review, family groups, audit logs, reports, notification admin, messaging moderation/reports, system settings. **Separate from user dashboard; RBAC-separated navigation + authz.** UAM + VVFT APIs. 

## 2. Business Requirements
PRD §13, §4.1, §4.2, §4.3. SA + Admin permissions; **SA-only SA; Admin can't create/promote SA; security-critical restricted; can't bypass audit/approval; Support restricted.** Admin/SA only on admin endpoints. 

## 3. Module Boundaries
Admin shell + management UI; uses `approvals`, `admin-bulk-import`, `duplicate-detection`, `master-data`, `audit`, `notifications`, `messaging`, `reports`, `uam`. **Support separate `support`.** 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/admin`, `backend/admin`. (PRD §28.5.)

## 5. Database Dependencies
**UAM + VVFT (via APIs/services).** Role/permission, users, submissions, master data, audit, family groups, moderation. RLS. No cross-DB joins. 

## 6. API Dependencies
`/api/v1/admin/*`. `docs/api/API_INDEX.md`. SA/ADMIN scoped. 

## 7. Frontend Dependencies
Admin dashboard; management sections; separate routes/nav; not authorized for User. 

## 8. Backend Dependencies
routes/controllers/services; `requireRole`; resource-level; no cross-module repository; audit. 

## 9. Business Rules
**Separate + authorized; RBAC; SA safeguards; no bypass; audit.** 

## 10. Security and Authorization
RLS; SA/ADMIN; SA-only SA; restricted; **no self-escalation;** append-only audit; moderation audit; **not rely on UI.** 

## 11. Integration Dependencies
`uam`, `approvals`, `admin-bulk-import`, `duplicate-detection`, `master-data`, `audit`, `notifications`, `messaging`, `reports`, `support`. 

## 12. Testing
RBAC; SA safeguards; no bypass; no leakage; audit; separation. 

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
