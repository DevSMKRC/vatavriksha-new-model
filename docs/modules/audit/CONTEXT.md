# Module Context — audit

## 1. Module Overview
Mandatory complete audit logging. UAM `uam_audit_logs`, `security_audit_logs`; VVFT `vvft_audit_logs`; messaging `message_audit_logs`. **Append-only; server-side or trusted DB triggers; no user update/delete; restricted admin read; redacted; no private message content; sensitive reads; failed privileged actions.** Audit search/filters (admin). 

## 2. Business Requirements
PRD §21. Capture user + administrative + sensitive reads (PRD §21.1). Schema §21.2. **Not frontend-generated; no secrets (passwords/TOTP/tokens/recovery/credentials); before/after; request id; source ip (lawful); user agent; reason; result; append-only; restricted; no message content.** Registration/login/logout/profile/relationship/draft-delete/submission/upload/import/MFA/prefs/messaging/user-created+deactivated/role/permission/approval/reject/canonical/merge/bulk/master/deletion/security-config/moderation. 

## 3. Module Boundaries
Owns audit reading/query; **writing is server-side/triggers across modules**; no frontend audit. UAM + VVFT. 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/audit`, `backend/audit`. (PRD §28.5.)

## 5. Database Dependencies
**UAM + VVFT.** `uam_audit_logs`,`security_audit_logs`,`vvft_audit_logs`,`message_audit_logs`. append-only. RLS restricted admin. 

## 6. API Dependencies
`/api/v1/audit-logs`. `docs/api/API_INDEX.md`. SA/ADMIN per permission. 

## 7. Frontend Dependencies
Audit log viewer; filters; search; (restricted). 

## 8. Backend Dependencies
repository; restricted; query; **no write-through from clients;** trigger integration. 

## 9. Business Rules
**Append-only; no user update/delete; no secrets; no message content; redacted; sensitive reads; failed privileged; restricted; trusted source.** 

## 10. Security and Authorization
RLS; append-only DB; restricted admin; no secret; moderation audit; sensitive reads. 

## 11. Integration Dependencies
All modules (emit); `admin`, `uam`, `messaging`, `approvals`, `duplicate-detection`. 

## 12. Testing
Append-only; no update/delete; redaction; no message content; sensitive reads; restricted; triggers. 

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
