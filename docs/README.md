# Vatavriksha (VVFT) Documentation

> **Connecting Supabase?** See [CONNECT_SUPABASE.md](CONNECT_SUPABASE.md) (two projects, env mapping, `prisma migrate deploy`, app-role, verify; `scripts/setup-supabase.ps1`, `scripts/setup-app-roles.sql`, `scripts/verify-db.mjs`).

**Product:** Vatavriksha — Family Tree Management Platform
**PRD version:** 2.1 (development baseline)
**Implementation status:** Phase 0 architecture baseline complete; **Phase 1 foundation scaffold in progress** (running React+TS+Vite frontend, Vercel-serverless backend, dual Prisma clients, generated + raw-SQL migrations, `api/` serverless entry, `vercel.json`, env, smoke tests; no feature modules; no live DB applied).

This directory is the technical reference. The root [README.md](../README.md) is the project index.

---

## Architecture

| Document | Contents |
|---|---|
| [SYSTEM_ARCHITECTURE.md](architecture/SYSTEM_ARCHITECTURE.md) | High-level architecture, layers, module boundaries, event model, async jobs |
| [DATABASE_ARCHITECTURE.md](architecture/DATABASE_ARCHITECTURE.md) | Two-project Supabase design, separation rules, Prisma layout, RLS |
| [AUTHENTICATION_ARCHITECTURE.md](architecture/AUTHENTICATION_ARCHITECTURE.md) | Supabase Auth, Google OAuth, TOTP MFA, sessions, RBAC wiring, recovery |
| [SECURITY_ARCHITECTURE.md](architecture/SECURITY_ARCHITECTURE.md) | Security & privacy, RBAC matrix, RLS, audit, messaging privacy, storage |
| [DEPLOYMENT_ARCHITECTURE.md](architecture/DEPLOYMENT_ARCHITECTURE.md) | Vercel + Supabase deployment, serverless API, environments, async jobs |

## Database

| Document | Contents |
|---|---|
| [UAM_DATABASE.md](database/UAM_DATABASE.md) | UAM project tables, fields, references, RLS, Prisma models, migrations |
| [VVFT_DATABASE.md](database/VVFT_DATABASE.md) | VVFT project tables, fields, references, RLS, Prisma models, migrations |
| [TABLE_RELATIONSHIPS.md](database/TABLE_RELATIONSHIPS.md) | Cross-table and cross-project reference map |
| [MIGRATION_GUIDELINES.md](database/MIGRATION_GUIDELINES.md) | Prisma migration workflow, raw SQL, RLS, rollback, two-database rules |

## API

| Document | Contents |
|---|---|
| [API_INDEX.md](api/API_INDEX.md) | Endpoint index by module (populated as routes are implemented) |
| [API_CONVENTIONS.md](api/API_CONVENTIONS.md) | Envelope, errors, pagination, auth, versioning, validation, audit |

## Workflows

| Document | Contents |
|---|---|
| [REGISTRATION_WORKFLOW.md](workflows/REGISTRATION_WORKFLOW.md) | Registration, email verification, username login, Google OAuth, MFA, password reset |
| [APPROVAL_WORKFLOW.md](workflows/APPROVAL_WORKFLOW.md) | Submission lifecycle, review, transactional approval, integrity rules |
| [DISCOVERY_WORKFLOW.md](workflows/DISCOVERY_WORKFLOW.md) | Event-driven discovery, recipient resolution, idempotency, notification delivery |
| [MESSAGING_WORKFLOW.md](workflows/MESSAGING_WORKFLOW.md) | Message requests, conversations, masking, blocking, reporting, moderation, retention |
| [IMPORT_WORKFLOW.md](workflows/IMPORT_WORKFLOW.md) | User + admin import, validation, async processing, idempotency, approval integration |

## Decisions (ADRs)

| Document | Title |
|---|---|
| [ADR-001-DATABASE-SEPARATION.md](decisions/ADR-001-DATABASE-SEPARATION.md) | Two independent Supabase projects (UAM / VVFT) |
| [ADR-002-PRISMA-ORM.md](decisions/ADR-002-PRISMA-ORM.md) | Prisma ORM, dual clients, migrations, pooling, no RLS bypass |
| [ADR-003-AUTHENTICATION.md](decisions/ADR-003-AUTHENTICATION.md) | Supabase Auth, Google OAuth, TOTP MFA, RBAC |
| [ADR-004-MESSAGING-PRIVACY.md](decisions/ADR-004-MESSAGING-PRIVACY.md) | Private messaging, masking, blocking, no E2EE in v1 |
| [OPEN-DESIGN-DECISIONS.md](decisions/OPEN-DESIGN-DECISIONS.md) | PRD §33 unresolved decisions, defaults, and what must be resolved before production |

## Module contexts

Every module has `docs/modules/<MODULE>/CONTEXT.md`. Template: [modules/_TEMPLATE/CONTEXT.md](modules/_TEMPLATE/CONTEXT.md).

| Module | Context | Primary ownership |
|---|---|---|
| auth | [auth](modules/auth/CONTEXT.md) | frontend/auth, backend/auth → UAM |
| uam | [uam](modules/uam/CONTEXT.md) | frontend/uam, backend/uam → UAM |
| authenticator | [authenticator](modules/authenticator/CONTEXT.md) | frontend/authenticator, backend/mfa → UAM |
| user-dashboard | [user-dashboard](modules/user-dashboard/CONTEXT.md) | frontend/user-dashboard, backend/dashboard → UAM+VVFT |
| persons | [persons](modules/persons/CONTEXT.md) | frontend/persons, backend/persons → VVFT |
| family-tree | [family-tree](modules/family-tree/CONTEXT.md) | frontend/family-tree, backend/family-tree → VVFT |
| relationships | [relationships](modules/relationships/CONTEXT.md) | frontend/relationships, backend/relationships → VVFT |
| spouses | [spouses](modules/spouses/CONTEXT.md) | frontend/spouses, backend/spouses → VVFT |
| ancestors | [ancestors](modules/ancestors/CONTEXT.md) | frontend/ancestors, backend/ancestors → VVFT |
| siblings | [siblings](modules/siblings/CONTEXT.md) | frontend/siblings, backend/siblings → VVFT |
| children | [children](modules/children/CONTEXT.md) | frontend/children, backend/children → VVFT |
| gothra-community | [gothra-community](modules/gothra-community/CONTEXT.md) | frontend/master-data, backend/master-data → VVFT |
| master-data | [master-data](modules/master-data/CONTEXT.md) | frontend/master-data, backend/masterdata → VVFT |
| ai-family-capture | [ai-family-capture](modules/ai-family-capture/CONTEXT.md) | frontend/ai-family-capture, backend/ai → VVFT |
| submissions | [submissions](modules/submissions/CONTEXT.md) | frontend/submissions, backend/submissions → VVFT |
| approvals | [approvals](modules/approvals/CONTEXT.md) | frontend/approvals, backend/approvals → VVFT |
| user-import | [user-import](modules/user-import/CONTEXT.md) | frontend/user-import, backend/imports/user → VVFT |
| admin | [admin](modules/admin/CONTEXT.md) | frontend/admin, backend/admin → UAM+VVFT |
| admin-bulk-import | [admin-bulk-import](modules/admin-bulk-import/CONTEXT.md) | frontend/admin-import, backend/imports/admin → VVFT |
| notifications | [notifications](modules/notifications/CONTEXT.md) | frontend/notifications, backend/notifications → VVFT + UAM prefs |
| discovery | [discovery](modules/discovery/CONTEXT.md) | frontend/discovery, backend/discovery → VVFT |
| messaging | [messaging](modules/messaging/CONTEXT.md) | frontend/messaging, backend/messaging → VVFT + UAM identity |
| evidence | [evidence](modules/evidence/CONTEXT.md) | frontend/evidence, backend/evidence → VVFT + Storage |
| duplicate-detection | [duplicate-detection](modules/duplicate-detection/CONTEXT.md) | frontend/duplicate-review, backend/identity-resolution → VVFT |
| audit | [audit](modules/audit/CONTEXT.md) | frontend/audit, backend/audit → UAM+VVFT |
| support | [support](modules/support/CONTEXT.md) | frontend/support, backend/support → UAM+VVFT |
| reports | [reports](modules/reports/CONTEXT.md) | frontend/reports, backend/reports → UAM+VVFT |
