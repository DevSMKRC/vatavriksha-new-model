# Module Context — discovery

## 1. Module Overview
Separate **discovery-processing service.** Receive approved family-data events; identify affected family groups + authorized users; decide relevant discovery; **check access + prefs; prevent duplicate events; create notifications; deliver; track + retry.** **Event-driven, idempotent; does NOT approve or change canonical.** `discovery_event`, `discovery_recipient`, outbox. Verified vs pending vs possible-match vs AI distinguished. 

## 2. Business Requirements
PRD §19.6, §19.7, §24. Triggers listed §19.2A. Flow APPROVED→DISCOVERY→AFFECTED GROUPS→CHECK ACCESS→CHECK PREFS→CREATE NOTIFICATION→IN-APP/EMAIL. **No auto-approve; no canonical mutation; no unauthorized; no duplicate; recoverable; retry safe.** 

## 3. Module Boundaries
Discovery evaluation + recipient resolution; notification creation via `notifications`; approval in `approvals`; canonical in `relationships`. Consumes outbox; emits notifications. **Discovery rules = PRD §33 #9.** 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/discovery`, `backend/discovery`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `notification_event`,`discovery_event`,`discovery_recipient`,`notification_registry`,`relationship_registry`,`family_group*`,`person_*`; **UAM** prefs. RLS. 

## 6. API Dependencies
`/api/v1/discoveries`. Protected processor endpoint. `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Discovery views; status; (mostly via `notifications`). 

## 8. Backend Dependencies
processor service; idempotency; access checks; prefs; notify; retry; audit. `JOB_WORKER_SECRET`. 

## 9. Business Rules
**No canonical change; no auto-approve; access+prefs; no dup; recoverable; idempotent; verified/pending distinguished.** 

## 10. Security and Authorization
RLS; no unauthorized recipients; access_checked; safe previews. 

## 11. Integration Dependencies
`approvals`, `relationships`, `notifications`, `uam`, `family-tree`, `audit`. `docs/workflows/DISCOVERY_WORKFLOW.md`. 

## 12. Testing
Idempotency; no canonical change; access; prefs; no dup; retry; verified/pending. 

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
