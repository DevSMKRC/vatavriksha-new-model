# Module Context — approvals

## 1. Module Overview
Admin approval workflow. Queue, review screen, **approve / reject (mandatory reason) / needs-correction**, internal comments, history; **transactional canonical update**; **no self-approval; only authorized Admin/SA; Support can't**; every decision logged; **events after commit.** Proposed master-data approval too. 

## 2. Business Requirements
PRD §14, §16, §11.3. View complete submission + contributor; **compare existing vs proposed**; relationships; evidence; **duplicate check**; approve; reject reason; request corrections; internal comments; history. **Users can't approve own; Support can't; only Admin/SA; logged; transactional; canonical+relationships consistent; conflicts not silently overwritten; rejected kept; events after successful commit; no auto-approval.** 

## 3. Module Boundaries
Review + decision + transactional apply; submission data in `submissions`; canonical in `persons`/`relationships`; discovery/notify via events post-commit. Admin bulk `approved-direct` uses authorized policy + records. 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/approvals`, `backend/approvals`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `submission_review`, `submission_status_history`, `submission_comment`, `submission_change_set`, `user_submission`, canonical tables, `vvft_audit_logs`, `notification_event`. RLS. UAM roles via service. 

## 6. API Dependencies
`/api/v1/approvals` (queue, review, approve, reject, needs-correction, comment, history). `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Admin queue; review screen; diff; duplicate; comments; history. 

## 8. Backend Dependencies
routes/controllers/services/repository; **`$transaction`**; authz; audit; outbox emit post-commit; conflict handling. 

## 9. Business Rules
**No self-approval; only Admin/SA; Support no; mandatory reject reason; transactional; consistent; conflicts visible; logged; post-commit events; no auto-approval; rejected kept.**

## 10. Security and Authorization
RLS; role + resource; **no self-approval;** restricted admin; append-only audit; sensitive read audit. 

## 11. Integration Dependencies
`submissions`, `persons`, `relationships`, `duplicate-detection`, `evidence`, `discovery`, `notifications`, `audit`, `admin`, `master-data`. 

## 12. Testing
No self-approval; roles; mandatory reason; **transaction rollback**; conflict; history; post-commit idempotent events.

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
