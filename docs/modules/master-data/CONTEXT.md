# Module Context — master-data

## 1. Module Overview
Configurable vocabularies + hierarchical locations. `masterdata_category`, `masterdata_value`, `person_masterdata_mapping`, `location_master`. Supports Gothra/Pravara/community/etc (see `gothra-community`) + configurable attributes; canonical mapping retaining originals; proposed-value review; admin manages master data.

## 2. Business Requirements
PRD §11, §17.5, §13. Configurable master data; searchable; **original user-entered values retained + mapped to canonical without destroying original;** proposed master data pending → admin approve/reject/map; **not auto-published;** hierarchical `location_master`; **final controlled vocabulary = PRD §33 #3 (open).** Admin manages (SA + Admin for Gothra/community etc per RBAC).

## 3. Module Boundaries
Owns vocabulary + locations + mapping mechanics. `gothra-community` = Gothra-specific UX on top. **No auto-publish; no unauthorized exposure of sensitive data.** 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/master-data`, `backend/masterdata`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `masterdata_category`, `masterdata_value`, `person_masterdata_mapping`, `location_master`. RLS. 

## 6. API Dependencies
`/api/v1/locations`, `/gothra`, `/community`, `/master-data`, `/admin` master data. `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Location hierarchy; autocomplete; propose; admin manage. 

## 8. Backend Dependencies
routes/controllers/services/repository; normalization; originals; pending; review; audit. 

## 9. Business Rules
**Retain original; canonical map; no auto-publish; admin review; hierarchical locations; sensitive protected.** 

## 10. Security and Authorization
RLS; admin-only publish; sensitive access; audit. 

## 11. Integration Dependencies
`gothra-community`, `persons`, `approvals`, `admin`, `notifications`, `audit`. 

## 12. Testing
Mapping; originals; pending; hierarchy; admin; RLS. 

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
