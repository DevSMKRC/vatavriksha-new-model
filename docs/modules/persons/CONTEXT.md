# Module Context — persons

## 1. Module Overview
Canonical individual identity & profile. `person_master`, `person_profile`, `person_name_registry`, `person_attribute_claim`. Not identified solely by name. Names/aliases/language/script/transliteration/phonetic; birth/death + precision; contact (protected); notes; **duplicate warnings before creating canonical**; **unknowns stay null; nothing invented**.

## 2. Business Requirements
PRD §10, §16, §17.1, §17.6. Individual fields; names support original/normalized/given/middle/family/language/script/transliteration/phonetic/type/primary; no universal first/middle/last; **person not identified solely by name**; canonical identity even with multiple contributors; **originals preserved**; **submissions need approval before canonical**. Profile JSON read model (schema_version 1) generated transactionally; never trust client JSON.

## 3. Module Boundaries
Owns person identity/profile/names/attribute claims; **not** relationship canonicalization (`relationships`), not approval (`approvals`), not duplicate merge (`duplicate-detection`). Links via person ids. Master data via `master-data`. Evidence via `evidence`.

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/persons`, `backend/persons`. DB `prisma/vvft`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `person_master`, `person_profile`, `person_name_registry`, `person_attribute_claim`, `person_masterdata_mapping`, `location_master`, `evidence_registry`, + `relationship_*` read. `person_id` BIGINT identity + `person_uuid`. RLS. No cross-DB FK; `*_user_uuid` UAM external.

## 6. API Dependencies
`/api/v1/persons`, `/profiles`, `/names`. Search. Duplicate check. Authz; permitted edit. `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Person form; name manager; attribute claims; search; review/confirm; integration into family capture (`relationships`,`ancestors`,`spouses`,`siblings`,`children`).

## 8. Backend Dependencies
routes/controllers/services/repository; Zod; transactions; audit; duplicate service; read-model generator.

## 9. Business Rules
No name-only identity; unknown=null; no invented data; originals retained; canonical only after approval; symmetric etc in `relationships`; contact protected; **no auto-merge.**

## 10. Security and Authorization
RLS; resource-level; pending/private not exposed; contact access-controlled; living-person protection; no secrets; audit; sensitive reads.

## 11. Integration Dependencies
`relationships`, `duplicate-detection`, `submissions`, `approvals`, `evidence`, `master-data`, `family-tree`, `notifications`, `audit`. 

## 12. Testing
Validation; names; unknowns; no-invent; canonical-after-approval; RLS; duplicate; read-model.

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
