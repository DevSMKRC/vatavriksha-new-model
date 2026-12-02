# Module Context — evidence

## 1. Module Overview
Evidence & source management. `evidence_registry`. Evidence on individuals, names, attributes, relationship assertions, canonical relationships, submissions. Source type/description/storage key/language/contributor/source date/confidence/review status/associated entity. **Private Supabase Storage + signed URLs + authorization.** Originals preserved.

## 2. Business Requirements
PRD §18. Types FAMILY_DOCUMENT, PHOTOGRAPH, ORAL_TESTIMONY, PUBLIC_RECORD, HISTORICAL_DOCUMENT, ARCHIVAL_REFERENCE, OTHER. Store listed fields. **Preserve originals; source claims separate; nothing silently overwritten.** Validate uploaded type+content+size. Review status. 

## 3. Module Boundaries
Evidence records + storage; links from persons/names/claims/relationships/assertions/submissions. Review uses `approvals`. 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/evidence`, `backend/evidence`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `evidence_registry`, `relationship_evidence`, referenced by `person_name_registry`,`person_attribute_claim`,`relationship_assertion`,`relationship_registry`,`user_submission`. `VVFT_STORAGE_BUCKET_EVIDENCE`. RLS. 

## 6. API Dependencies
`/api/v1/evidence`. signed-URL endpoints. `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Upload; evidence view; link; review status. 

## 8. Backend Dependencies
routes/controllers/services; storage; signed URL + authz; validate; audit. 

## 9. Business Rules
**Private bucket; signed URL + authz; validate type+content+size; originals; no unauthorized.** 

## 10. Security and Authorization
RLS; resource-level; restricted docs audited; no public; no secrets. 

## 11. Integration Dependencies
`persons`, `relationships`, `approvals`, `submissions`, `user-import`, `admin-bulk-import`, `audit`. 

## 12. Testing
Private; signed URL; authz; validate; links; no leakage. 

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
