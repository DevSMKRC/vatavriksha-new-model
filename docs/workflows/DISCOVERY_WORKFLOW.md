# Discovery Workflow

PRD §19.6, §19.7, §24. `docs/modules/discovery`, `notifications`. **Event-driven, idempotent, does not approve/change canonical.**

---

## Purpose
Centralized notifications about relevant new info for users authorized to access it. **Verified discoveries distinguished from pending / possible-match / AI-suggestion.** No unauthorized notification.

## Family discovery triggers (PRD §19.2A)
New family member connected to authorized tree; previously unknown ancestor identified + approved; new paternal/maternal connection; new sibling verified; new spouse/child approved; disconnected branch connected; **possible duplicate for review**; relevant info via authorized family-group connection; family member adds relevant historical info. + submission/family-activity/messaging/security categories.

## Service responsibilities (PRD §19.6)
1 Receive relevant **approved** family-data events. 2 Identify affected family groups + authorized users. 3 Determine if approved relationship creates relevant discovery. 4 **Check recipient access.** 5 Check notification preferences. 6 **Prevent duplicate events.** 7 Create notification records. 8 Deliver via configured channels. 9 Track delivery + failures. 10 Retry eligible failures safely.

## Flow
```
NEW RELATIONSHIP APPROVED (post-commit, from outbox)
 -> DISCOVERY PROCESSOR -> IDENTIFY AFFECTED FAMILY GROUPS
 -> CHECK USER ACCESS -> CHECK NOTIFICATION PREFERENCES
 -> CREATE NOTIFICATION -> IN-APP / EMAIL (+ track delivery; retry)
```
**Never independently approve relationships or mutate canonical genealogy.**

## Idempotency / durability (PRD §24)
- Transactional outbox `notification_event` (`idempotency_key`, written in same txn; fired **after commit**). Consumers idempotent. `notification_event.processing_status`. **No duplicate notification events.**
- `discovery_event` + `discovery_recipient`; `notification_id` linkage; `access_checked_at`.
- **Cross-database recoverable.** Discovery (VVFT) reads UAM prefs via service; emits notifications. Retry with backoff; no partial silent loss.

## Notification preferences (PRD §19.5; UAM `user_notification_preferences`)
Family discoveries / submission updates / family activity / new messages on-off; email per category; **security-critical not silently disabled; messaging prefs don't disable essential safety/account notices.** Audit changes.

## Output
`notification_registry` entries; `notification_delivery`; `discovery_recipient`; information_status; safe previews (no masked PII / unauthorized family info). See `notifications`.
