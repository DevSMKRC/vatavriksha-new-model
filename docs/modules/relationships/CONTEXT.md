# Module Context — relationships

## 1. Module Overview
Canonical relationship model + assertions. `relationship_registry`, `relationship_assertion`, `relationship_evidence`. Directed + symmetric types; **symmetric canonical ordering; no reverse duplicates**; verification status; source claims separate; **unresolved assertions**; evidence. Concrete modules `spouses/ancestors/siblings/children` build on this.

## 2. Business Requirements
PRD §17.2–17.4, §16. Directed PARENT_OF/FATHER_OF/MOTHER_OF/ADOPTIVE_PARENT_OF/STEP_PARENT_OF/GUARDIAN_OF; symmetric SPOUSE_OF/SIBLING_OF. `relationship_details`. `verification_status`,`confidence_score`,`is_user_confirmed`,`valid_from/to`. Assertion preserves source; `object_person_id` nullable; **original names retained; conflicts not silently overwritten; approval before canonical.** Child types; >2 parents. No `BIOLOGICAL` spouse. 

## 3. Module Boundaries
Owns relationship canonical + assertions + evidence links; **not** persons, approval, discovery. Specific UIs in spouses/siblings/children/ancestors. Canonical change only via `approvals`.

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/relationships`, `backend/relationships`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `relationship_registry`, `relationship_assertion`, `relationship_evidence`, `person_master`, `evidence_registry`, `user_submission`. CHECK from<>to; symmetric unique; RLS. 

## 6. API Dependencies
`/api/v1/relationships` + `/parents /siblings /spouses /children`. Per `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Relationship pickers; assertion UI; evidence; unresolved handling; integration.

## 8. Backend Dependencies
routes/controllers/services/repository; ordering; validation; transactional apply; audit; discovery event emit (post-commit).

## 9. Business Rules
Symmetric no-dup; canonical ordering; **no auto-accept; approval; conflicts visible; unresolved allowed; no BIOLOGICAL spouse; multiple spouses.**

## 10. Security and Authorization
RLS; resource-level; pending not exposed; no unauthorized; audit; evidence access.

## 11. Integration Dependencies
`persons`, `spouses`, `ancestors`, `siblings`, `children`, `approvals`, `duplicate-detection`, `discovery`, `notifications`, `evidence`, `audit`. 

## 12. Testing
Ordering; no-dup; directed/symmetric; unresolved; conflict; approval gating; discovery idempotency.

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
