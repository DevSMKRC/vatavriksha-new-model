# Module Context — ancestors

## 1. Module Overview
Paternal + maternal ancestry. Father, paternal grandfather/grandmother; mother, maternal grandfather/grandmother; **additional ancestors repeatable/progressive**; per ancestor **search existing / link existing / add new / unresolved assertion**. Built on `relationships`.

## 2. Business Requirements
PRD §10.3, §10.4, §9.3. Paternal + maternal supported; original names retained; **unknown identity → unresolved relationship assertion** (`object_person_id` nullable); **not auto-canonical; approval**; no invented names/relationships (AI hypotheses distinguished). 

## 3. Module Boundaries
Ancestry UX + paternal/maternal workflow; canonical via `relationships` + `approvals`; person resolution via `persons`/`duplicate-detection`. Provisional-vs-assertion = PRD §33 #2. Siblings/children/spouses separate.

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/ancestors`, `backend/ancestors`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `relationship_registry` (PARENT_OF/FATHER_OF/MOTHER_OF/...), `relationship_assertion`, `person_master`, `person_name_registry`. RLS. 

## 6. API Dependencies
`/api/v1/parents`, `/relationships`; link/add/unresolved. `docs/api/API_INDEX.md`. Approval-gated. 

## 7. Frontend Dependencies
Paternal/maternal panels; repeatable ancestors; search/create/link/unresolved; review.

## 8. Backend Dependencies
routes/controllers/services/repository; validation; draft→submission; transactional; audit; discovery.

## 9. Business Rules
**Both sides; unresolved allowed; originals retained; no invented; approval; canonical via relationships.**

## 10. Security and Authorization
RLS; permitted; pending not exposed; no unauthorized; audit. 

## 11. Integration Dependencies
`relationships`, `persons`, `approvals`, `submissions`, `duplicate-detection`, `family-tree`, `notifications`. 

## 12. Testing
Paternal/maternal; repeatable; unresolved; link/create; no-invent; approval.

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
