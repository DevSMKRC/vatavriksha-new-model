# Module Context — messaging

## 1. Module Overview
Independent VVFT private messaging. `message_conversation`, `message_participant`, `message_request`, `message_registry`, `user_block_registry`, `message_report`, `message_audit_logs`. **Only authenticated; participant-only; request→accept; blocked enforced backend+RLS every path; masked identity; no email/phone/login/auth exposure; no content in ordinary audit; real-time; retention; moderation audited. NOT E2EE.** UAM authoritative identity. 

## 2. Business Requirements
PRD §20. Privacy-preserving display identity / system alias; **no auto reveal (future=mutual consent+privacy review).** No email/phone in APIs/payloads/search/notifications. Authorized user discovery; rate-limit + anti-spam. Requests when not previously communicated. Conversations: history/timestamps/read-unread/alias/pagination/text; attachments later (private+signed). Manage view/search/archive/mute/block/report/**delete-from-inbox**; deletion not delete other's/moderation. Block + report; moderation restricted+audited. Sanitize; rate-limit; retention; encryption. Real-time. 

## 3. Module Boundaries
Messaging module independent; **identity via UAM service; not querying UAM auth tables;** notifications via `notifications`; moderation with `admin`/`support` + `audit`. **No E2EE claim.** 

## 4. Folder and File Mapping
Not created yet. Proposed: `frontend/messaging`, `backend/messaging`. (PRD §28.5.)

## 5. Database Dependencies
**VVFT.** `message_conversation`,`message_participant`,`message_request`,`message_registry`,`user_block_registry`,`message_report`,`message_audit_logs`. **UAM external `user_uuid`; no credentials.** RLS. 

## 6. API Dependencies
`/api/v1/conversations`, `/message-requests`, `/messages`, `/blocks`, `/message-reports`. `docs/api/API_INDEX.md`. 

## 7. Frontend Dependencies
Conversations; requests; compose; history; read; archive/mute; block/report; delete-from-inbox; pagination; real-time. 

## 8. Backend Dependencies
routes/controllers/services; `requireAuth`; participant check; block check; request check; rate-limit; sanitize; real-time auth; audit; no content in logs. 

## 9. Business Rules
**Only auth; participant-only; requests checked; blocked no send/request on every path; masked; no PII exposure; no auto reveal; sanitize; rate-limit; no content in ordinary audit; delete-from-inbox not delete other; retention; NOT E2EE.** 

## 10. Security and Authorization
RLS + server authz; blocked enforced; moderation restricted + audited; no secrets; safe notifications; no message content in ordinary logs. 

## 11. Integration Dependencies
`uam`, `notifications`, `audit`, `admin`, `support`, `user-dashboard`. `docs/workflows/MESSAGING_WORKFLOW.md`. `docs/decisions/ADR-004-MESSAGING-PRIVACY.md`. 

## 12. Testing
Participant-only; request; block every path; no PII; no content in audit; delete-from-inbox; real-time authz; rate-limit; moderation audit; **no E2EE claim.**

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|
| 2026-12-01 | (docs) CONTEXT.md | Initial context | none | none | no |

## 14. Current Implementation Status
`NOT_STARTED`
