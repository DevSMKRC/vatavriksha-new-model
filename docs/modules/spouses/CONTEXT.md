# Module Context — spouses

## 1. Module Overview
**Critical: zero, one, or multiple spouses.** Independent spouse cards; Add Spouse; edit/remove; search+link existing; create new; unresolved assertions; spouse-specific details. **Spouse JSON array is denormalized read model only; every accepted spouse = canonical `relationship_registry` row (SPOUSE_OF, symmetric).**

## 2. Business Requirements
PRD §10.6, §17.2. **UI never restricts to single spouse; Add Spouse visible after list.** Spouse fields: person ref; relationship category; marriage/partnership date + precision; location; status; end date; end reason; notes. Categories `LEGAL_MARRIAGE,DOMESTIC_PARTNERSHIP,PARTNERSHIP,OTHER,UNKNOWN`; statuses `CURRENT,ENDED,UNKNOWN`; end reasons `DIVORCED,WIDOWED,ANNULLED,SEPARATED,OTHER,UNKNOWN`. **Not forced legal-marriage.** No `BIOLOGICAL`. **Approval before canonical.**

## 3. Module Boundaries
Spouse UX + spouse-specific details; canonical write via `relationships` + `approvals`. Multiple spouse events open decision PRD §33 #4. Person resolution via `persons`/`duplicate-detection`.

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/spouses`, `backend/spouses`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `relationship_registry` (SPOUSE_OF, symmetric ordering, `relationship_details`, `valid_from/to`), `relationship_assertion`, `person_master`, `person_profile`. No separate spouse table. RLS. 

## 6. API Dependencies
`/api/v1/spouses` (+ `/relationships` SPOUSE_OF). Add/edit/remove draft; link/create/unresolved. `docs/api/API_INDEX.md`. Approval-gated canonical.

## 7. Frontend Dependencies
Spouse cards; Add Spouse; edit/remove; search/create/link; details; unresolved; review.

## 8. Backend Dependencies
routes/controllers/services/repository; ordering; validation; draft→submission; transactional apply; audit; discovery.

## 9. Business Rules
**Multiple spouses always; symmetric no-dup; canonical ordering; read-model-only JSON; approval; no BIOLOGICAL; no forced legal marriage; unresolved allowed.**

## 10. Security and Authorization
RLS; permitted edit; no unauthorized; pending not exposed; audit. 

## 11. Integration Dependencies
`relationships`, `persons`, `approvals`, `submissions`, `duplicate-detection`, `notifications`, `discovery`, `family-tree`. 

## 12. Testing
Multiple spouses; add/remove; ordering; no-dup; details; unresolved; approval; no legal-marriage forcing.

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
