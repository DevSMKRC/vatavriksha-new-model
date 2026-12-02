# Module Context — notifications

## 1. Module Overview
Centralized notification module. `notification_registry`, `notification_delivery`, `notification_event` (outbox). Categories family-discovery / submission / family-activity / messaging / security. In-app + email; multi-channel. **Unread count, dropdown, view all, mark read, mark all, archive, filter, timestamp, navigate, pagination.** Preferences in UAM. **No unauthorized; safe previews; no masked PII; verified vs pending vs possible-match vs AI.** Security-critical not silently disabled. Notification bell in header.

## 2. Business Requirements
PRD §19. Notify on discovery/submission/family-activity/messaging/security events. Prefs (family discoveries/submission/family activity/new messages on-off; email per category; **security-critical not silently disabled; messaging prefs don't disable essential safety**). Delivery tracking + retry. Idempotent; no duplicates. Provider-agnostic; prefs authoritative once. 

## 3. Module Boundaries
Owns notification records + delivery; **recipient resolution + access + prefs**; discovery logic in `discovery`; prefs in UAM `user_notification_preferences`. **No message content / unauthorized family info.** 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/notifications`, `backend/notifications`. (PRD §28.5.) **Prefs in UAM.**

## 5. Database Dependencies
**VVFT** `notification_registry`,`notification_delivery`,`notification_event`,`discovery_event`,`discovery_recipient`; **UAM** `user_notification_preferences`. RLS recipient-only. 

## 6. API Dependencies
`/api/v1/notifications`, `/notification-preferences`. `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Bell; unread; dropdown; view all; mark read/all; archive; filter; pagination; prefs UI.

## 8. Backend Dependencies
routes/controllers/services; idempotency; delivery; retry; outbox; prefs via UAM; safe previews; audit. `JOB_WORKER_SECRET`. 

## 9. Business Rules
**No unauthorized; safe previews; idempotent; no dup; retry; prefs; security-critical; verified vs pending; in-app+email.** 

## 10. Security and Authorization
RLS recipient-only; no PII; no message content; prefs; restricted; audit pref changes. 

## 11. Integration Dependencies
`discovery`, `submissions`, `messaging`, `uam`, `authenticator`, `audit`, `family-tree`. `docs/workflows/DISCOVERY_WORKFLOW.md`. 

## 12. Testing
No unauthorized; no dup; prefs; security-not-disable; safe previews; retry; read/archive; unread. 

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
