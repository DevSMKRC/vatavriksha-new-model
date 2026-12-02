# Module Context — submissions

## 1. Module Overview
User submission lifecycle + preservation. `user_submission`, `submission_change_set`, `submission_status_history`, `submission_comment`. Statuses DRAFT/SUBMITTED/UNDER_REVIEW/APPROVED/REJECTED/NEEDS_CORRECTION/RESUBMITTED/WITHDRAWN. **Original submission + evidence preserved; nothing silently overwritten; approval before canonical.** Review logic in `approvals`.

## 2. Business Requirements
PRD §14.1–14.2. User creates → submits → pending; admin review; approve→canonical; reject (reason)→notify→correct→resubmit; needs-correction; withdrawn; edit draft/rejected; rejected kept; user can't approve own; notifications. Source MANUAL/AI_EXTRACTION/IMPORT/ADMIN. Preserve original payload + paragraph. 

## 3. Module Boundaries
Owns submission record + history + changes; **canonical mutation in `approvals`**; review tables managed via `approvals`. Imports create submissions. 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/submissions`, `backend/submissions`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `user_submission`, `submission_change_set`, `submission_status_history`, `submission_comment`, `submission_review`, `person_*`, `relationship_*`, `evidence_registry`, `family_group`. RLS. 

## 6. API Dependencies
`/api/v1/submissions` (create/list/edit/withdraw/resubmit/status/history). `docs/api/API_INDEX.md`. Approval via `approvals`. 

## 7. Frontend Dependencies
My submissions; statuses; edit draft/rejected; history; comments. 

## 8. Backend Dependencies
routes/controllers/services/repository; Zod; status machine; history; audit; emit events (post-commit). 

## 9. Business Rules
**Preserve original; nothing silently overwritten; approval before canonical; no self-approval; statuses; rejected kept; history.**

## 10. Security and Authorization
RLS; own + authorized; **not self-approve;** restricted; audit. 

## 11. Integration Dependencies
`approvals`, `persons`, `relationships`, `evidence`, `user-import`, `admin-bulk-import`, `ai-family-capture`, `notifications`, `audit`. 

## 12. Testing
Status machine; preservation; history; no self-approve; RLS.

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
