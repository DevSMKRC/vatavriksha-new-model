# Module Context — ai-family-capture

## 1. Module Overview
AI-assisted natural-language family capture. Large paragraph input at top of capture page; **server-side extraction service**; structured JSON; validation engine; populate React form; user reviews/corrects/confirms; submit for approval. **Never auto-create approved canonical; no invented data; original paragraph preserved; confidence/uncertainty; explicit vs inferred; extraction metadata for audit; minimal sensitive info to AI; replaceable provider.**

## 2. Business Requirements
PRD §9. Extract where supplied: individual name, alternate names, father, mother, paternal/maternal grandparents, siblings, **multiple spouses**, marriage/partnership details, children, Gothra, Pravara, community, family name, ancestral village, voluntary religion, other attributes. Missing → null/unknown. Distinguish explicitly-supplied vs inferred suggestion. User confirmation before submission. Workflow USER PARAGRAPH→SERVER-SIDE EXTRACTION→STRUCTURED JSON→VALIDATION→POPULATE FORM→REVIEW→CORRECT/CONFIRM→SUBMIT. 

## 3. Module Boundaries
**Not** a separate truth source. Output feeds `persons`/`relationships`/`submissions` draft; **nothing canonical without `approvals`.** AI not auto-accept; proposed master data pending. `submission.original_paragraph` preserved; `source=AI_EXTRACTION`. `original_payload` preserved. 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/ai-family-capture`, `backend/ai`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `user_submission.original_paragraph`,`original_payload`,`proposed_changes`,`source`; `person_attribute_claim`; `relationship_assertion`. Extraction metadata stored. No AI secrets in DB/frontend. 

## 6. API Dependencies
`/api/v1/ai-family-capture` (server-side extraction). Auth; rate-limit; size; no secrets. Returns structured + confidence + explicit/inferred + validation. `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Large input; populate form; review UI; confidence display; correct; confirm; submit.

## 8. Backend Dependencies
Extraction service (replaceable `AI_PROVIDER`/`AI_API_KEY` server; timeout; max input); Zod validation; no sensitive leakage; audit; `submissions`. 

## 9. Business Rules
**No auto-canonical; no invented names/relationships; null unknown; preserve original; confirm required; distinguish explicit vs inferred; metadata; no unnecessary sensitive to AI; replaceable provider; not auto proposed-masterdata.**

## 10. Security and Authorization
Server-side only; **no AI key to browser;** authz; rate-limit; minimize sensitive data; audit; no secret logging; output validated before form. 

## 11. Integration Dependencies
`persons`, `relationships`, `spouses`, `ancestors`, `siblings`, `children`, `master-data`, `submissions`, `approvals`, `audit`. Provider choice = PRD §33 #14. 

## 12. Testing
Extraction accuracy; no-invent; null; explicit vs inferred; original preserved; validation; no auto-submit; no secret exposure; provider swap.

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
