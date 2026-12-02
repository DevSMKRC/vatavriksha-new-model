# Module Context — user-import

## 1. Module Overview
User Excel/CSV import. `.xlsx`/`.csv`; official template (multi-sheet); validate; preview; row-level errors; correct/re-upload; error report; confirm; **create submission + async import job; through normal approval.** `import_job`, `import_job_row`, `import_error_log`. **Async, batch, idempotent, original preserved, no silent discard, no approval bypass.** Admin bulk is separate `admin-bulk-import`.

## 2. Business Requirements
PRD §12. Workflow Open→template→fill→upload→validate→preview→errors→correct/re-upload→confirm→job→approval→status. Validation mandatory/type/date/duplicates/relationship/invalid-spouse/unsupported/size/row-limits. Multiple spouse/sibling rows; stable refs. **No silently discard invalid; error report; idempotency; no dup on re-upload; original file; import history.** 

## 3. Module Boundaries
User-scope import; creates **submissions** (not direct canonical); async processing shared pattern with `admin-bulk-import`; **not approval.** 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/user-import`, `backend/imports/user`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `import_job`, `import_job_row`, `import_error_log`, `user_submission`, `evidence_registry`. Private import storage. RLS. Idempotency. `import_job_row.duplicate_person_id`. 

## 6. API Dependencies
`/api/v1/imports` (template, upload, validate, preview, confirm, status, error-report). `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Import page; template download; upload; preview; errors; error report; status. 

## 8. Backend Dependencies
routes/controllers/services/repository; validation; batch; async processor; idempotency; storage; audit; submission creation. `JOB_WORKER_SECRET`. 

## 9. Business Rules
**Async; batch; idempotent; no dup; original preserved; no silent discard; no approval bypass; row-level errors; error report; size/row limits.** 

## 10. Security and Authorization
RLS; authenticated; own imports; validate type+content; private storage; **no approval bypass;** audit. 

## 11. Integration Dependencies
`submissions`, `approvals`, `duplicate-detection`, `notifications`, `audit`, `master-data`. `docs/workflows/IMPORT_WORKFLOW.md`. 

## 12. Testing
Validation; preview; errors; no silent discard; idempotency; no dup; approval; async; limits. 

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
