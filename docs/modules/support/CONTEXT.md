# Module Context — support

## 1. Module Overview
Support role module. View permitted user/family info; registration/login help; submission status; support notes; controlled corrections; escalate; **review reported messaging only when assigned + authorized (audited).** UAM + VVFT APIs. Separate from admin.

## 2. Business Requirements
PRD §4.3. **Cannot approve; cannot merge; cannot delete canonical; cannot change roles; no unrestricted bulk; no security config; no private conversations unless authorized moderation case.** Add support notes; escalate. Support-critical audit. 

## 3. Module Boundaries
Support workflows; no canonical/admin powers. Moderation via `messaging`+`audit`. 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/support`, `backend/support`. (PRD §28.5.)

## 5. Database Dependencies
**UAM + VVFT (via APIs).** support notes (where created); `message_report` (assigned); `security_audit_logs`,`uam_audit_logs`,`vvft_audit_logs`,`message_audit_logs`. RLS. 

## 6. API Dependencies
`/api/v1/support`. `docs/api/API_INDEX.md`. SUPPORT scoped; no approval/role/security. 

## 7. Frontend Dependencies
Support dashboard; notes; escalate; permitted views. 

## 8. Backend Dependencies
routes/controllers/services; `requireRole SUPPORT`; no privilege escalation; audit. 

## 9. Business Rules
**Cannot approve/merge/delete/change-role/unrestricted-import/security; private convos only assigned+authorized; audit.** 

## 10. Security and Authorization
RLS; restricted; **no power escalation;** moderation audited. 

## 11. Integration Dependencies
`uam`, `submissions`(view), `messaging`, `admin`, `audit`. 

## 12. Testing
Cannot approve/merge/delete/role; assigned-only moderation; no leakage; audit. 

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
