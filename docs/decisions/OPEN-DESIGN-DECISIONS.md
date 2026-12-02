# Open Design Decisions (PRD §33)

These must be **documented and resolved before production release**. Status: **baseline defaults chosen for development; not yet production-resolved.** Numbers match PRD §33.

| # | Decision | Current baseline / default | Must resolve before production |
|---|---|---|---|
| 1 | Exact family-group ownership and sharing rules | `family_group` + `family_group_member` with membership roles (OWNER/ADMIN/CONTRIBUTOR/VIEWER); resource-level checks; notification scope follows access | Final ownership/transfer + sharing model; who can share which data; visibility rules |
| 2 | Unresolved relatives: provisional person records or assertions until identity established | Support **unresolved relationship assertions** (`object_person_id` nullable, original name retained); provisional `person_master` allowed pending review; **not auto-canonical** | Final policy: assertion-only vs provisional record; merge path |
| 3 | Final controlled vocabulary for relationship types + marriage/partnership status | PRD-specified sets + OTHER/UNKNOWN (directed/symmetric; sibling; spouse categories CURRENT/ENDED/UNKNOWN; end reasons; child types); vocabulary master | Final controlled vocabulary; extensibility policy; DB checks aligned |
| 4 | Whether marriage details require a dedicated union/partnership entity for multiple events between same pair | `relationship_details` on `relationship_registry`; symmetric no-duplicate; one canonical spouse pair | Dedicated union/partnership entity vs details; multiple events same pair |
| 5 | Data retention + consent policy for living persons + sensitive attributes | Protect living persons; minimal sensitive collection; religion/community voluntary + handled; access controls; originals preserved but protected | Formal retention, consent, correction, export, **deletion** policy; living-person rules |
| 6 | Production hosting region, backup objectives, SLOs | Region TBD; backups + restore tested; monitoring | Region; **RPO/RTO; SLOs; backup schedule** |
| 7 | Workload assumptions + budget for 50M+ scale target | **Planning target only**; design scalable; not claim default plans suffice | **Workload testing + capacity planning + infra upgrades + budget** |
| 8 | Notification retention + delivery-provider selection | In-app + email; multi-channel architecture; `notification_delivery` retries; retention TBD | **Retention; email provider; future push/WhatsApp (consent)** |
| 9 | Discovery rules defining which family members are notified about a new connection | Notify **authorized** affected users only; access + prefs checked; idempotent; verified vs pending vs possible-match vs AI distinguished | **Exact discovery rules** + recipient definition |
| 10 | User search visibility rules for messaging | Authorized search only; masked; no email/phone; rate-limited | Final user-search visibility + alias policy |
| 11 | Message retention + moderation policy | Append-only moderation; retention TBD; no content in ordinary logs; delete-from-inbox ≠ delete for moderation | **Retention + moderation + deletion policy** |
| 12 | Whether attachments are included in first messaging release | Text first; **attachments later** (private + signed URL; restricted type/size) | Final attachment scope |
| 13 | Whether identity masking is user-configurable or centrally governed | Masked alias + display-name masking; **no auto reveal**; reveal needs mutual consent + privacy review | User-configurable vs centrally governed masking |
| 14 | AI provider, model, data-processing terms, cost controls | Replaceable provider; **no unnecessary sensitive info sent**; no auto-accept; original preserved; `AI_*` server-side; timeout; max input | **Provider + model + data-processing terms + cost controls + retention by provider** |
| 15 | Final Vercel serverless API structure + background-job mechanism | Express-compatible serverless app; `api/` entry; **Vercel Cron → protected processor or external queue**; outbox; idempotent; no indefinite requests | **Final API structure + background-job mechanism** |

## Notes

- Nothing here overrides PRD **hard lines**: RLS, no self-approval, no auto-merge, no secrets to browser, append-only audit, no E2EE claim, no Super-Admin-less state, two-project separation.
- Record resolution as an **ADR** when decided; update affected module `CONTEXT.md` + docs.
