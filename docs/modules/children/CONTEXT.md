# Module Context — children

## 1. Module Overview
Multiple children. Fields name, existing ref, parent-child type, birth order, other parent, notes, evidence. **Child may have >2 parental relationships.** Built on `relationships`.

## 2. Business Requirements
PRD §10.7. Multiple children; types `BIOLOGICAL,ADOPTIVE,STEP,FOSTER,GUARDIAN,OTHER,UNKNOWN`; other parent; originals; **approval; unresolved allowed; no max-2-parent rule.**

## 3. Module Boundaries
Child UX; canonical via `relationships`+`approvals`. Links other parent (`spouses`/persons). 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/children`, `backend/children`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `relationship_registry` (parent→child directed), `relationship_assertion`, `person_master`. RLS. 

## 6. API Dependencies
`/api/v1/children`. `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Child list; add; type; birth order; other parent; link/create; notes; evidence.

## 8. Backend Dependencies
routes/controllers/services/repository; validation; draft→submission; audit; discovery.

## 9. Business Rules
**Multiple; types; other-parent; >2 parents allowed; approval; originals.**

## 10. Security and Authorization
RLS; permitted; no leakage; audit. 

## 11. Integration Dependencies
`relationships`, `persons`, `spouses`, `approvals`, `submissions`, `duplicate-detection`, `evidence`, `notifications`, `family-tree`. 

## 12. Testing
Multiple; types; other-parent; >2 parents; approval.

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
