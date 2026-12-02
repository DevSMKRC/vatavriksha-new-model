# Module Context — reports

## 1. Module Overview
Operational + family reports + controlled exports. UAM + VVFT APIs. Scoped to authorized data; **no PII/message-content leakage; export controls; audit sensitive reads + exports.** SA + Admin per RBAC; Support limited. 

## 2. Business Requirements
PRD §4.1/4.2 (Generate reports; platform-wide for SA; operational audit per permission), §13, §21.3 (sensitive reads/exports audited). Reports on submissions/imports/notifications/messaging moderation/audit etc per permission. 

## 3. Module Boundaries
Read-only aggregation + export; **no canonical mutation.** Uses public services. Export = controlled + audited. 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/reports`, `backend/reports`. (PRD §28.5.)

## 5. Database Dependencies
**UAM + VVFT.** read-only. RLS. No message content. No secrets. 

## 6. API Dependencies
`/api/v1/reports`, `/exports`. `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Report views; filters; export. 

## 8. Backend Dependencies
aggregation; authz; pagination; export; audit. 

## 9. Business Rules
**Authorized scope; no PII/message leakage; export controls; audit sensitive reads/exports.** 

## 10. Security and Authorization
RLS; role + resource; restricted; no secrets; no message content; sensitive-read audit. 

## 11. Integration Dependencies
`audit`, `admin`, `uam`, `submissions`, `user-import`, `admin-bulk-import`, `notifications`, `messaging`, `master-data`. 

## 12. Testing
Scope; no leakage; export controls; audit. 

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
