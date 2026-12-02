# Messaging Workflow

PRD §20. `docs/modules/messaging`, `notifications`, `audit`. **No E2EE claim.** See `docs/decisions/ADR-004-MESSAGING-PRIVACY.md`.

---

## Identity (masked)
Only authenticated. UAM authoritative identity; **no auth secrets in VVFT.** **No email/phone/login id/private data exposed.** Display name masking or **system contributor alias** (`display_alias`); **no auto reveal**; future reveal = mutual consent + privacy review. **No email/phone in APIs, payloads, search, notification previews.**

## User discovery
Authorized search (display name, alias, family group where permitted, shared tree); no contact info; rate-limited; anti-spam.

## Message request (PRD §20.4)
Not previously communicated: A sends request + initial message → notify B → B **accept / decline** → messaging after acceptance. Requests checked before accepting messages. Anti-spam limits. **Blocked users can't request.**

## Conversations (PRD §20.5–20.6)
Send/receive; history; timestamps; read/unread; sender alias; pagination; text; (attachments later, private + signed URL). View/search/archive/mute/block/report/**delete-from-own-inbox**. **Deletion from one inbox doesn't delete other party's messages or moderation records.** Participant-only read. **Real-time** (Supabase Realtime/equivalent; authorized subscribe; unread updates; incoming notifications).

## Blocking & reporting (PRD §20.7)
Block → blocked can't send / request; **backend + RLS enforce on every path; not bypassable.** Unblock audited. Report: category, reason, conversation/message ref, optional explanation. **Moderation restricted; only assigned + authorized; access + actions audited; no content in ordinary logs.**

## Security (PRD §20.9)
Authn; participant-only; requests checked; **block enforced; RLS + server authz; sanitize; rate-limit; restrict attachments; private storage + signed URL; no content in ordinary audit; restricted moderation; `message_audit_logs`; retention + deletion; encryption in transit + at rest.** **Not E2EE.**

## Messaging notifications (PRD §19.2D)
New message; request received; request accepted; reply; safe previews; prefs (essential safety/account always).

## Retention
Define + document (PRD §33 #11); delete-from-inbox ≠ moderation retention; append-only audit.
