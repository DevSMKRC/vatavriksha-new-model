# Module Context — gothra-community

## 1. Module Overview
Gothra & community module. **Gothra, Pravara, community, sub-community, family name, lineage, family deity/tradition, ancestral village, configurable attributes.** Searchable dropdowns/autocomplete of approved values; **propose new Gothra/community**; proposed master-data approval workflow. Distinct from general `master-data` mechanics; maps via `person_masterdata_mapping` + `person_attribute_claim`.

## 2. Business Requirements
PRD §11. Existing values searchable. Not listed? Add new Gothra / Add new Community. Provide new name, **alternate spelling variations**, language, description, associated community, source/notes. **Proposed master data submitted as pending; admin approve/reject/map to existing; approved values appear; not auto-published; originals preserved after normalization/mapping.** **Sensitive cultural data protected.** 

## 3. Module Boundaries
Gothra/community-specific UX + proposal workflow on top of `master-data`; canonical mapping via `master-data`. **No auto-publish.** Privacy on sensitive community/religion info.

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/master-data`, `backend/master-data`. (PRD §28.5.) 

## 5. Database Dependencies
**VVFT.** `masterdata_category`, `masterdata_value`, `person_masterdata_mapping`, `person_attribute_claim`, `location_master`. proposal_status; alternate_spellings; mapped_to. RLS. 

## 6. API Dependencies
`/api/v1/gothra`, `/community`, `/master-data`. searchable; propose; admin review (`approvals`/`admin`). `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Autocomplete; propose-new forms; review. 

## 8. Backend Dependencies
routes/controllers/services/repository; duplicate check; pending; admin approve/map; audit. 

## 9. Business Rules
**No auto-publish; originals retained; duplicate check; admin maps; sensitive protected.** 

## 10. Security and Authorization
RLS; not publicly expose sensitive; access policy; admin-only publish; audit. 

## 11. Integration Dependencies
`master-data`, `persons`, `approvals`, `admin`, `notifications`, `audit`. 

## 12. Testing
Search; propose; pending; approve/reject/map; originals; duplicate; RLS. 

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
