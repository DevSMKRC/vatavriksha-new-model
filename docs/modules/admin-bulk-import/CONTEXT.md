# Module Context — admin-bulk-import

## 1. Module Overview
Admin bulk upload; **separate from user-import.** Large `.xlsx`/`.csv`; templates; validate; preview; duplicates; map existing + import new; people/spouses/children/ancestors/gothra; detailed reports; **async**; modes VALIDATION_ONLY / PENDING_SUBMISSIONS / APPROVED_DIRECT; **approved-direct authorized; record admin+source+authority+reason; never silently overwrite canonical; idempotent; no approval bypass.**

## 2. Business Requirements
PRD §15. Admin/SA only. `import_job.job_type=ADMIN_BULK`. Async job id/status/row status/retry/failure/dup/progress/cancellation/summary. **Not one synchronous Vercel request.** SA+Admin per RBAC; Support can't; unrestricted restricted. 

## 3. Module Boundaries
Admin import; shares async pattern with `user-import`; **not user scope;** canonical still not silently overwritten; approved-direct recorded + audited. 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/admin-import`, `backend/imports/admin`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `import_job`, `import_job_row`, `import_error_log`, canonical, `user_submission`, `vvft_audit_logs`. Private storage. `mode`,`source_authority`,`approving_admin_user_uuid`. 

## 6. API Dependencies
`/api/v1/imports/admin`. `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Admin import page; modes; preview; duplicates; mapping; reports. 

## 8. Backend Dependencies
routes/controllers/services; `requireRole` SA/ADMIN; async processor; idempotency; audit; `JOB_WORKER_SECRET`. 

## 9. Business Rules
**Separate; async; modes; approved-direct authorized + recorded; never silent overwrite; idempotent; no bypass.** 

## 10. Security and Authorization
RLS; SA/ADMIN; restricted; validate; private; audit. 

## 11. Integration Dependencies
`admin`, `approvals`, `duplicate-detection`, `submissions`, `master-data`, `audit`, `notifications`. `docs/workflows/IMPORT_WORKFLOW.md`. 

## 12. Testing
Modes; approved-direct recording; no overwrite; idempotent; async; RBAC. 

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
