# Module Context — duplicate-detection

## 1. Module Overview
Possible-duplicate identity detection + review. `identity_resolution`, `identity_merge_audit`. Signals: exact/normalized/alternate/phonetic name, approx birth, location, father, mother, spouse, siblings, family. Show possible matches. Options link-existing / new / submit-duplicate-review. **Score never auto-merges; merge = authorized review + immutable audit.** 

## 2. Business Requirements
PRD §16, §17.4. Before creating canonical, search. No self-candidates; unique unordered pair. `match_score` not trigger merge. **Merge authorized (SA/ADMIN per RBAC; Support can't); immutable `identity_merge_audit`; `person_master.record_status=MERGED` + `merged_into`.** Originals preserved. 

## 3. Module Boundaries
Matching + review + merge; canonical `persons`; approval `approvals`. 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/duplicate-review`, `backend/identity-resolution`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `identity_resolution`, `identity_merge_audit`, `person_*`, `relationship_*`. RLS. 

## 6. API Dependencies
`/api/v1/duplicates`. `docs/api/API_INDEX.md`. Admin review. 

## 7. Frontend Dependencies
Possible-match display; review; link/create/submit; merge review (admin). 

## 8. Backend Dependencies
matching service; scoring; review; transactional merge; immutable audit; `model_version`. 

## 9. Business Rules
**No auto-merge; score ≠ trigger; no self-candidate; unique unordered pair; authorized merge; immutable audit; originals.** 

## 10. Security and Authorization
RLS; no unauthorized; restricted merge; append-only audit; no contact exposure. 

## 11. Integration Dependencies
`persons`, `approvals`, `relationships`, `admin`, `notifications`, `audit`. `docs/workflows/APPROVAL_WORKFLOW.md`. 

## 12. Testing
Signals; no auto-merge; no self; unique pair; authorized merge; immutable audit. 

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
