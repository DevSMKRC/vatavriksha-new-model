# System Architecture

**Vatavriksha (VVFT)** — Family Tree Management Platform. PRD v2.1. Status: **architecture baseline; no implementation yet.**

---

## 1. High-level picture

```
                         USERS
                           |
                           v
                     VERCEL HOSTING
                           |
                  REACT + TYPESCRIPT (Vite)
                           |
                           v
                  SERVER-SIDE API (Node + TS, Express-compatible,
                  Vercel-serverless-compatible; stateless functions)
                           |
                 AUTHENTICATION LAYER (Supabase Auth; verify token)
                           |
                  AUTHORIZATION / RBAC (+ family-group scope checks)
                           |
               +-----------+-----------+
               |                       |
               v                       v
          UAM SUPABASE            VVFT SUPABASE
          (vvft-uam)              (vvft-family-tree)
               |                       |
        USER MANAGEMENT            FAMILY DATA
        AUTHENTICATION             PERSON MASTER
        ROLES                      RELATIONSHIPS
        PERMISSIONS                FAMILY GROUPS
        MFA / TOTP                 SUBMISSIONS
        SESSIONS                   EVIDENCE
        SECURITY AUDIT             NOTIFICATIONS
                                   MESSAGING
                                   MASTER DATA
                                   VVFT AUDIT / OUTBOX
               |                       |
               +-----------+-----------+
                           |
                     OUTBOX / EVENTS (idempotent consumers)
                           |
                  APPROVAL / DISCOVERY / NOTIFICATION
                           |
                    FAMILY TREE SERVICES
                           |
                    USER / ADMIN UI
```

See PRD §5.5. No cross-database foreign keys; cross-project references are **stable UUIDs**; cross-database operations go through authenticated server-side services.

## 2. Layers

| Layer | Responsibility |
|---|---|
| Frontend (React+TS+Vite) | Presentation, forms, client validation (Zod), never holds secrets, never talks to DB directly, authorization not enforced only in UI |
| API (server-side) | Stateless; authn + authz; input validation; service calls; centralized error handling; audit; rate limiting; standard envelope |
| Service | Business rules; orchestration; transactions; cross-module calls **only via public service interfaces/events** |
| Repository | DB access via Prisma; no business logic; per-module, not shared across modules |
| Database (Supabase PG) | Constraints, FKs, indexes, **RLS**, triggers, append-only audit, outbox |

**Repository-Service-Controller** pattern per module. Shared utilities live in `shared/`.

## 3. Module model (PRD §28.6)

Every module is independently understandable and owns:

- clearly defined purpose · own frontend feature dir · own backend feature dir
- own API routes · own service layer · own repository layer · own Zod schemas · own tests · own `docs/modules/<M>/CONTEXT.md`

**No module accesses another module's internal repository or DB tables directly.** Cross-module communication = public service interfaces or documented events. Shared code lives in `shared/`, not duplicated.

### Module inventory (PRD §28.2)

auth · uam · authenticator · user-dashboard · persons · family-tree · relationships · spouses · ancestors · siblings · children · gothra-community · ai-family-capture · submissions · approvals · user-import · admin · admin-bulk-import · notifications · discovery · messaging · evidence · duplicate-detection · master-data · audit · support · reports

Ownership + DB mapping per PRD §28.5; reconcile with actual paths as code is created. **Do not create duplicate implementations to match the suggested tree.**

## 4. Cross-module events (PRD §24)

Modules don't call each other's tables. Domain events flow through documented interfaces / a durable outbox.

| Source event | Consumer(s) | Result |
|---|---|---|
| Submission approved | discovery, notifications | evaluate discovery; notify contributor |
| Relationship verified | discovery | identify affected users |
| Discovery confirmed | notifications | create discovery alerts |
| Message request created | notifications | notify recipient |
| Message received | notifications | notify participant |
| User blocked | messaging | enforce restriction |
| MFA changed | notifications | security alert |
| Import completed | notifications | notify uploader |

**Transactional outbox** (PRD §24 "Cross-database operations must be recoverable; use an outbox/event pattern... Consumers must be idempotent."). VVFT `notification_event` is the outbox for family events; events are written in the same DB transaction as the state change; a scheduled/protected processor drains them. **Approval events fire only after successful commit.**

## 5. Async work on Vercel (PRD §5.2, §15.2, §25.4)

No request runs indefinitely. Long-running imports and notification delivery are **recoverable async jobs**:

- `import_job` + `import_job_row` + `import_error_log` (VVFT) for imports
- `notification_event` outbox + `notification_delivery` retry tracking
- Processor triggered by **Vercel Cron** hitting a `JOB_WORKER_SECRET`-protected endpoint, **or** an external queue. (Final mechanism = PRD §33 open decision #15; see `docs/decisions/OPEN-DESIGN-DECISIONS.md`.)
- **Idempotency keys**; retry with backoff; progress; cancellation where safe; nothing in-memory.

## 6. Family data model principles (PRD §17, §34)

- Normalized relational model is **authoritative**; `person_profile.profile_data` JSON is a generated **read model only**; never trust client-submitted profile JSON.
- One canonical identity per person; duplicates → `identity_resolution`; merges → authorized review + immutable `identity_merge_audit`; **a score never auto-merges**.
- Keep **source claims** (`relationship_assertion`, `person_attribute_claim`, original values, `original_paragraph`, original submission payload, evidence) **separate** from accepted canonical `relationship_registry`.
- Preserve originals even after normalization/mapping; keep conflicting assertions; nothing silently overwritten.
- **All user-created family submissions require admin approval** before becoming verified canonical data (unless explicitly authorized admin import policy; even then record admin/source/authority/reason).
- Profile JSON (`schema_version` 1, PRD §17.6) generated transactionally from accepted records. **Multiple spouses always.**

## 7. Family-tree reads (PRD §22)

Paternal/maternal lineage, grandparents, siblings, multiple spouses, children, extended family. Distinguish verified vs pending. Never expose pending/private to unauthorized users. **Pagination + bounded graph traversal; no unbounded recursive queries.** Apply RLS + authorization.

## 8. Real-time (PRD §20.10)

Messaging uses **Supabase Realtime** or equivalent, with authorization: only participants subscribe; blocked users cannot receive; unread counts update; no content leakage.

## 9. Scalability (PRD §25, capacity note)

Design target **50M+ person records within ~2 years** — a *planning* target, not a claim default Vercel/Supabase plans support it. BIGINT identity PK + UUID external id; indexes on searched/filtered columns; pagination; relationship query optimization; bounded traversal; connection pooling; async imports/notifications; backups + restore testing; monitor compute/connections/storage/egress; evaluate partitioning; **workload testing + capacity planning required before scale**. See PRD §33 #6/#7.

## 10. Deployment

See [DEPLOYMENT_ARCHITECTURE.md](DEPLOYMENT_ARCHITECTURE.md). Vercel frontend; Vercel Node functions for API; two Supabase projects; Git-based deployment; no secrets in browser; migrations not run per request.
