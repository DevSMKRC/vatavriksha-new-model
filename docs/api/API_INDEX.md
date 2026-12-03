# API Index

Domain modules per PRD §23. **No endpoints implemented yet.** Populate per-module as routes are created; link from module `CONTEXT.md`. Conventions: [API_CONVENTIONS.md](API_CONVENTIONS.md). Base `/api/v1`.

---

## Status legend
`NOT_STARTED` · `IN_PROGRESS` · `COMPLETED` · `NEEDS_REVIEW` · `DEPRECATED`. **Phase 1 (auth/uam) `IN_PROGRESS`; P0 VVFT `persons`/`relationships`/`approvals`/`family-tree` `IN_PROGRESS`; others `NOT_STARTED`.**

P0 VVFT (authenticated; RBAC; RLS; no self-approval; approved-only; no hard delete):
- `POST /api/v1/persons`, `GET /api/v1/persons`, `GET /api/v1/persons/search`, `GET /api/v1/persons/:uuid`, `PATCH /api/v1/persons/:uuid`, `POST /api/v1/persons/:uuid/archive`, `GET /api/v1/persons/admin/all`(SA/ADMIN)
- `POST /api/v1/relationships`, `GET /api/v1/relationships/person/:uuid`
- `GET /api/v1/approvals/pending`, `POST /api/v1/approvals/:uuid/approve`, `POST /api/v1/approvals/:uuid/reject` (SA/ADMIN)
- `GET /api/v1/family-tree/:uuid`, `.../ancestors`, `.../descendants`, `.../siblings`, `.../spouses`
- `POST /api/v1/auth/verify-email`, `GET /api/health` OpenAPI: `docs/api/openapi.json`.

## Proposed module route groups (PRD §23)

```
/api/v1
  /auth                register, login, logout, verify-email, forgot-password, reset-password, callback   [auth]
  /users               profile, account status, own account                                              [uam/user-dashboard]
  /roles               role master, assignments (SA/ADMIN)                                               [uam]
  /permissions         permission master, role-permission (SA)                                           [uam]
  /mfa                 TOTP enroll/verify/disable, recovery                                              [authenticator]
  /sessions            list/revoke own; admin revoke                                                     [authenticator/uam]
  /persons             CRUD permitted; search; duplicates                                                [persons]
  /profiles            profile + read model                                                              [persons]
  /names               name registry                                                                     [persons]
  /relationships       create/query; verify                                                              [relationships]
  /parents /siblings /spouses /children    typed sub-routes                                              [ancestors/siblings/spouses/children]
  /family-groups       groups, members, invitations                                                      [admin/family]
  /gothra /community   master data + propose                                                             [gothra-community]
  /locations           hierarchical locations                                                            [master-data]
  /evidence            evidence + signed URLs                                                            [evidence]
  /submissions         create/edit/withdraw/resubmit/list                                                [submissions]
  /approvals           queue, review, approve, reject, needs-correction                                  [approvals]
  /imports             user upload/validate/preview/confirm/status (+ template)                          [user-import]
  /imports/admin       admin bulk (validation-only/pending/approved-direct)                              [admin-bulk-import]
  /exports             controlled export                                                                 [reports]
  /notifications       list/read/archive/mark-all                                                        [notifications]
  /notification-preferences                                                                            [notifications]
  /discoveries         discovery events + recipients                                                     [discovery]
  /conversations       list/messages/archive/mute/delete-from-inbox                                       [messaging]
  /message-requests    send/accept/decline                                                                [messaging]
  /messages            send/list                                                                         [messaging]
  /blocks              block/unblock                                                                     [messaging]
  /message-reports     report                                                                            [messaging]
  /admin               admin dashboard + user/admin/support management + master data + settings           [admin]
  /support             support notes, escalate                                                           [support]
  /audit-logs          UAM + VVFT + message (restricted)                                                 [audit]
  /search              person/family/name/gothra/community/location/relationship                          [family-tree/persons]
  /family-tree         bounded traversal; verified vs pending                                            [family-tree]
  /ai /ai-family-capture   server-side paragraph extraction -> structured JSON (no auto-create)           [ai-family-capture]
  /jobs                async job status (imports/events); protected processor endpoints                  [admin/notifications/user-import]
```

## Per-endpoint required documentation
method · path · permission/role · request schema · response schema · errors · auth · rate limit · audit · pagination · module + dependent modules. Add row here + OpenAPI.

## Internal cross-module service interfaces
Modules call public service interfaces/events, not other modules' repositories. UAM identity service · Notification service · Discovery processor · Approval service · etc. See `docs/architecture/SYSTEM_ARCHITECTURE.md` §4.
