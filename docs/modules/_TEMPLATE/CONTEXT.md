# Module Context — <MODULE NAME>

> Copy to `docs/modules/<MODULE>/CONTEXT.md`. **Do not invent implementation file paths; document actual paths once created.** Read `README.md`, `AGENTS.md`, `docs/README.md`, this file before changing the module (PRD §29.7). Status must be one of `NOT_STARTED | IN_PROGRESS | COMPLETED | NEEDS_REVIEW | DEPRECATED`.

---

## 1. Module Overview
What it does and why it exists.

## 2. Business Requirements
Relevant PRD requirements (with § refs). The invariants that must never break.

## 3. Module Boundaries
What belongs to this module; what does **not**; how it talks to other modules (public service/events only; no reaching into internals).

## 4. Folder and File Mapping
Actual locations (or `not created yet`): frontend, backend, DB, API, tests. Proposed ownership per PRD §28.5 until code exists.

## 5. Database Dependencies
Supabase project (UAM/VVFT); tables; fields; FKs/references; Prisma models; migrations. No cross-DB FKs.

## 6. API Dependencies
Endpoints, methods, permissions, request/response, dependent modules. Link `docs/api/API_INDEX.md`.

## 7. Frontend Dependencies
Pages, components, hooks, forms, services.

## 8. Backend Dependencies
Routes, controllers, services, repositories, middleware, utilities.

## 9. Business Rules
Validations + rules that must never be broken.

## 10. Security and Authorization
Roles, RLS policies, data-access boundaries, secrets, masking, audit.

## 11. Integration Dependencies
Modules communicating with this one and how (events/services).

## 12. Testing
Unit, integration, security, e2e tests (relevant). 

## 13. Change History
| Date | Changed files | Description | Migration | API change | Breaking |
|---|---|---|---|---|---|

## 14. Current Implementation Status
`NOT_STARTED`
