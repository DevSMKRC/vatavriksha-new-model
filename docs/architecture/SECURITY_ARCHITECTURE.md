# Security & Privacy Architecture

PRD §20.9, §21, §27, §4.5. Status: baseline. **Hiding frontend controls is not authorization.**

---

## 1. Mandatory security requirements (PRD §27)

1. **RLS on every table** exposed through Supabase APIs.
2. Validate **all server-side input** (Zod).
3. Least-privilege DB access.
4. **Service-role keys server-side only.**
5. Secure all endpoints.
6. **Rate limits** on auth + sensitive endpoints.
7. Secure session handling.
8. **SQL injection + XSS** protection.
9. **Private storage buckets.**
10. Validate uploaded **file types + content**.
11. **Encrypt sensitive auth data.**
12. Account lockout / progressive throttling.
13. Restrict admin ops by role.
14. Secure backups + recovery.
15. **Protect personal data of living individuals.**
16. Retention, correction, export, **deletion** policies.
17. Don't publicly expose sensitive Gothra/community/personal info without access policy.
18. **Prevent unauthorized notification delivery.**
19. **Prevent unauthorized messaging access.**
20. **Mask personal contact info** in user-to-user interaction.
21. **Audit privileged moderation.**
22. **No message content or auth secrets in ordinary logs.**

No secrets in frontend; nothing secret in `VITE_*`. No `.env` committed. **Prisma must not bypass Supabase RLS or authentication policies.**

## 2. Authentication/Authorization

See [AUTHENTICATION_ARCHITECTURE.md](AUTHENTICATION_ARCHITECTURE.md). Server-side token verification; RBAC + resource-level checks; least privilege; Supabase user UUID external reference.

## 3. RBAC matrix (PRD §4.1–4.5)

| Capability | Super Admin | Admin | Support | User |
|---|---|---|---|---|
| Manage Super Admin / roles / security settings | ✓ (only SA assigns SA; keep ≥1 active SA) | ✗ | ✗ | ✗ |
| Manage Admin/Support/user accounts | ✓ | Admin accts (not SA) | ✗ (escalate) | own account |
| Approve/reject submissions | ✓ | ✓ | ✗ | ✗ (never own) |
| Edit permitted family records | ✓ | ✓ | controlled workflow + notes | own drafts + permitted |
| Bulk import (unrestricted) | ✓ | authorized | ✗ | user-import only |
| Canonical identity merge | ✓ (authorized review) | ✓ | ✗ | ✗ |
| Delete canonical family record | ✓ | policy | ✗ | draft only |
| Master data manage | ✓ | ✓ (Gothra/community…) | ✗ | propose |
| Audit logs | ✓ | per permission | limited | own only |
| Moderation / reported content | ✓ | ✓ (authorized case; audited) | only assigned authorized case (audited) | ✗ |
| Private conversations | participant only | no | only assigned moderation case (audited) | participant only |

Family-group membership roles (e.g. owner/admin/contributor/viewer) are separate from platform roles; group access checks are resource-level.

## 4. Row Level Security (PRD §4.5, §27.1)

- Enable RLS on **every** table exposed through Supabase APIs (both projects). Default-deny. **Phase-1 baseline migration** enables RLS everywhere + append-only audit + a **least-privilege app role** policy (`uam_app`/`vvft_app`; `anon`/`authenticated` denied); **granular per-user RLS policies + RLS tests are layered in later phases**. Server-side app authorization applies regardless; **RLS is not bypassed.**
- Policies keyed on `auth.uid()` / app `user_uuid`; role checks against UAM mapping for privileged paths (or server-set claims); resource-level scope (own rows, family-group membership, conversation participation, published canonical rows, verified-only for unauthorized).
- **Messaging:** only participants read; requests checked; **blocked users blocked on every path**; no email/phone exposure.
- **Notifications:** recipient-only; **unauthorized recipients never receive**; preference checks; security-critical not silently disabled.
- **Canonical vs pending:** pending/private not exposed to unauthorized users.
- **Audit:** append-only; no user update/delete; restricted admin read.
- Prisma service connection uses least privilege; **not** used to bypass RLS/auth.
- Raw SQL policy migrations alongside Prisma models; tested (RLS/security tests).

## 5. Audit logging (PRD §21)

All important operations generate audit events **server-side or trusted DB triggers**; not frontend-generated. Tables: UAM `uam_audit_logs`, `security_audit_logs`; VVFT `vvft_audit_logs`; messaging `message_audit_logs`. Fields: `audit_id`, `actor_user_uuid`, `actor_role`, `action`, `module`, `entity_type`, `entity_uuid`, `old_values`, `new_values`, `request_id`, `source_ip` (lawfully), `user_agent`, `reason`, `timestamp`, `result_status`. **Before/after where appropriate.** **Append-only; normal users can't update/delete; restricted admin access.** **Redact passwords, TOTP secrets, tokens, recovery codes, credentials.** **No private message content in general audit.** **Failed privileged actions recorded.** **Sensitive reads** (sensitive personal data, admin records, exports, restricted docs, moderation) recorded; routine static assets not. Messaging moderation access + actions audited. Approvals logged; merges immutable. **Cross-DB ops recoverable.**

Operations captured per PRD §21.1 (user + administrative + sensitive reads).

## 6. Messaging privacy (PRD §20)

Masked identity (display name w/ masking or system contributor alias); **never expose email/phone/login id/auth/private data** in message APIs, payloads, search, notification previews; **no automatic identity reveal** (future reveal = explicit mutual consent + privacy review); authorized user discovery only; **rate limits + anti-spam** on requests/sending; **block + report**; moderation restricted + audited; sanitize content; retention/deletion policy; private attachments + signed URLs (later); **no E2EE claimed**; notification previews safe. See `docs/modules/messaging/CONTEXT.md` + [ADR-004](../decisions/ADR-004-MESSAGING-PRIVACY.md). Message privacy + retention documented (PRD §32.5.45).

## 7. Data protection & retention

Living-person protection; appropriate access on contact info; minimal sensitive collection (religion/community voluntary + handled); **originals preserved** but access-controlled; export/deletion/correction; backups secured + restore-tested; region + retention decisions = PRD §33 (see [OPEN-DESIGN-DECISIONS.md](../decisions/OPEN-DESIGN-DECISIONS.md)). Private storage + signed URLs + authorization. **No AI key / DB credential / service-role to browser; AI sends no unnecessary sensitive info.**

## 8. Storage (PRD §18, §20.9)

Private Supabase Storage buckets; signed URLs **with authorization checks**; validate type+content+size; evidence + import originals + (later) attachments private. See `docs/modules/evidence/CONTEXT.md`.
