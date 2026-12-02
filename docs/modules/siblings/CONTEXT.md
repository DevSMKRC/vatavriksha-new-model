# Module Context — siblings

## 1. Module Overview
Multiple siblings. Fields name, relationship type, birth order, existing person ref, notes, evidence. Symmetric SIBLING_OF canonical. Built on `relationships`.

## 2. Business Requirements
PRD §10.5. Multiple entries; types `FULL_SIBLING,HALF_SIBLING,STEP_SIBLING,ADOPTIVE_SIBLING,OTHER,UNKNOWN`; existing-person link; originals; **approval before canonical; unresolved allowed.**

## 3. Module Boundaries
Sibling UX; canonical via `relationships`+`approvals`. Symmetric ordering + no-dup. 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/siblings`, `backend/siblings`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `relationship_registry` (SIBLING_OF symmetric), `relationship_assertion`, `person_master`. RLS. 

## 6. API Dependencies
`/api/v1/siblings`. `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Sibling list/cards; add; type; birth order; link/create; notes; evidence.

## 8. Backend Dependencies
routes/controllers/services/repository; ordering; validation; draft→submission; audit.

## 9. Business Rules
**Multiple; symmetric no-dup; ordering; type vocab; approval.**

## 10. Security and Authorization
RLS; permitted; no leakage; audit. 

## 11. Integration Dependencies
`relationships`, `persons`, `approvals`, `submissions`, `duplicate-detection`, `evidence`, `notifications`. 

## 12. Testing
Multiple; types; ordering; no-dup; approval.

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
