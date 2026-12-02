# ADR-004: Private Messaging, Masking, Blocking, No E2EE in v1

- **Status:** Accepted (PRD baseline v2.1)
- **Date:** 2026-12-01
- **PRD refs:** §20, §27

## Context

Users need private communication without exposing personal contact info, with abuse controls and moderation, on VVFT with UAM as identity source. End-to-end encryption is out of scope initially.

## Decision

**Independent VVFT messaging module**; **UAM authoritative identity**; store messaging tables in VVFT; no auth credentials in VVFT.

- **Only authenticated users; only participants read; requests checked before accepting; blocking enforced backend + RLS on every path; not bypassable.**
- **Personal information masking (mandatory):** users never automatically see another user's email, phone, login user ID, auth details, private account info. **Privacy-preserving display identity:** display name with masking or **system-generated contributor alias** (`display_alias`). **No email/phone in message APIs, payloads, search, notification previews.** **No automatic identity reveal;** future reveal requires **explicit mutual consent + privacy review.** Notification previews safe.
- **User discovery** authorized only (display name/alias/family-group/shared tree where permitted); no email/phone; rate limits + anti-spam.
- **Message requests** when not previously communicated: A→B initial message→notify→B accept/decline→messaging after acceptance; anti-spam limits; **blocked prevented.**
- **Conversations:** history, timestamps, read/unread, sender alias, pagination, text first; attachments later (private + signed URL; restricted type/size); manage (view/search/archive/mute/block/report/**delete-from-own-inbox**; deletion doesn't remove other party's messages or moderation records).
- **Blocking + reporting:** blocked can't send/request; backend + RLS; report category/reason/refs/optional explanation; **moderation restricted; only assigned + authorized; access audited; no content in ordinary logs.**
- **Security:** sanitize; rate-limit send; restrict attachments; **no message content in ordinary audit logs**; retention + deletion policy (PRD §33 #11); encryption in transit + at rest; **Real-time via Supabase Realtime/equivalent with authz (participant-only); unread updates; incoming notifications.**
- **NOT E2EE. Do not claim E2EE unless implemented + independently verified** (PRD §3.2 out-of-scope; §20.9).
- **Message audit** `message_audit_logs`; `message_report`; messaging notifications. Masking governance (PRD §33 #13).

## Consequences

- Strong privacy; need alias generation + careful API shaping + RLS + audit + realtime authz.
- Not E2EE in v1; document.
- Moderation restricted + audited.

## Alternatives considered

Expose real identity (rejected). E2EE v1 (rejected; out of scope; must not claim). No blocking (rejected).

## References

docs/modules/messaging/CONTEXT.md, docs/architecture/SECURITY_ARCHITECTURE.md §6, docs/workflows/MESSAGING_WORKFLOW.md.
