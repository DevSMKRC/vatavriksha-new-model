# Module Context — family-tree

## 1. Module Overview
Family-tree **visualization + search + bounded graph traversal**. Paternal/maternal lineage, grandparents, siblings, **multiple spouses**, children, extended family. Distinguish **verified vs pending**. No unauthorized exposure. Pagination + bounded traversal.

## 2. Business Requirements
PRD §22, §10. Person/family/name/gothra/community/ancestral-location/relationship search. Tree shows paternal, maternal, grandparents, siblings, multiple spouses, children, extended. Verified vs pending distinguished. **No pending/private to unauthorized.** Pagination + bounded graph; avoid unbounded recursion. Built on normalized relationships.

## 3. Module Boundaries
Read/visualization over `persons` + `relationships`; not canonical mutation; not approval. Uses `person_profile` read model + `relationship_registry` (+assertions for pending view where authorized).

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/family-tree`, `backend/family-tree`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `person_master`, `person_profile`, `person_name_registry`, `relationship_registry`, `relationship_assertion`, `location_master`, `masterdata_value`, `family_group_member`. RLS. 

## 6. API Dependencies
`/api/v1/family-tree`, `/search`. Bounded `depth`/`limit`. verified/pending filter. `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Tree viewer; lineage panels; spouse cards; search; verified/pending styling; pagination.

## 8. Backend Dependencies
Graph service; bounded recursive CTE or layered queries; repository; authz; pagination; read model.

## 9. Business Rules
**Bounded traversal; pagination; verified vs pending; no unauthorized; multiple spouses; canonical source = relationship_registry; spouse JSON read-model only.**

## 10. Security and Authorization
RLS; resource-level; no pending/private leakage; safe previews; no contact exposure.

## 11. Integration Dependencies
`persons`, `relationships`, `spouses`, `ancestors`, `siblings`, `children`, `family-groups`(uam/admin), `notifications`. 

## 12. Testing
Traversal bounds; verified/pending; no leakage; multiple spouses; pagination; performance.

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
