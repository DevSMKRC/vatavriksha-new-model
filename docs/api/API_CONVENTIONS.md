# API Conventions

PRD §23. Versioned REST under `/api`. Standard envelope, errors, validation, auth, pagination, audit. OpenAPI/Swagger. **No private message content or secrets in responses.**

---

## Base & versioning
- Base `/api`, versioned e.g. `/api/v1`. Domain-organized per PRD §23 module list.
- Content-Type `application/json`; UTF-8.

## Standard response envelope

Success:
```json
{ "ok": true, "data": {}, "meta": { "requestId": "...", "pagination": null } }
```
Error:
```json
{ "ok": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "details": [] , "requestId": "..." } }
```
(`ok`, `data`, `error`, `meta`.) Human-readable `message`; stable `code`; no stack/secrets in prod; `requestId` (`x-request-id`).

## Errors
Centralized error handler. Codes e.g. `VALIDATION_ERROR(400)`, `UNAUTHENTICATED(401)`, `FORBIDDEN(403)`, `NOT_FOUND(404)`, `CONFLICT(409)`, `RATE_LIMITED(429)`, `INTERNAL_ERROR(500)`. **Never leak internals; redact secrets; don't reveal email existence; failed privileged actions audited.**

## AuthN / AuthZ
- Supabase Auth token verified server-side; `Authorization: Bearer <token>`. No secrets client-side beyond anon key.
- Every endpoint: input validation + (where required) authn + **authz** + **RLS** + resource-level checks + audit. No reliance on UI hiding.
- **RBAC** SA/ADMIN/SUPPORT/USER + family-group scope. **No self-approval.**

## Validation
**Zod** server-side on every input (body/query/params/files). Reject unknown; strict types; limits (string length, file size, row counts); sanitize. Validation errors → `VALIDATION_ERROR` with field details. Client validation is convenience only.

## Pagination
Cursor or offset; `page`/`limit` (bounded `maxLimit`, default e.g. 20/50); `meta.pagination { page, limit, total, hasMore, nextCursor }`. **Paginate large results; bounded graph traversal; no loading entire trees/conversation histories.**

## Filtering / sorting
Whitelisted fields; safe sort. Search params explicit.

## Idempotency
`Idempotency-Key` header / `idempotency_key` for retryable ops; import jobs; events; approvals; merges. **No duplicate creation on retry.**

## Rate limiting
Auth, MFA, messaging, imports, sensitive endpoints. `429`. Lockout/throttle.

## Audit
Audit where applicable (server-side); request id; sensitive reads; no secrets/message content. See `docs/architecture/SECURITY_ARCHITECTURE.md`.

## Async jobs
Long-running imports → `import_job`; return `202` + job id; poll job status; not indefinite. Outbox events. Protected processor (`JOB_WORKER_SECRET`/`VERCEL_CRON_SECRET`).

## Masking & privacy
Messaging APIs expose only masked alias; **no email/phone/login id/auth**. No unauthorized notifications/messages. Signed URLs + authz for storage.

## OpenAPI
Swagger/OpenAPI maintained; generated from routes/schemas; **documented per endpoint** (method, path, permission, request/response, errors). Update API index on new endpoints.

## Endpoint template (per PRD §23)
`GET/POST /api/v1/<domain>`, `GET/PUT/PATCH/DELETE /api/v1/<domain>/{id}`, plus domain verbs (e.g. `/submissions/{id}/approve`, `/message-requests/{id}/accept`, `/conversations/{id}/messages`). Each: validation, authn, authz, envelope, errors, audit, rate-limit, tests.
