# ADR-001: Two Independent Supabase PostgreSQL Projects (UAM / VVFT)

- **Status:** Accepted (PRD baseline v2.1)
- **Date:** 2026-12-01
- **PRD refs:** §5.4, §6, §26

## Context

Vatavriksha needs identity/access management separated from genealogy data, strong security boundaries, independent scaling, and clear ownership. PRD mandates two independent Supabase projects, not two schemas in one DB.

## Decision

Use **two independent Supabase PostgreSQL projects**: **UAM** (`vvft-uam`: identity, Supabase Auth, roles/permissions, MFA, sessions, security audit, notification preferences) and **VVFT** (`vvft-family-tree`: persons, relationships, family groups, submissions, evidence, master data, imports, notifications, messaging, VVFT audit). Separate credentials/env per project; separate Prisma schema + migration history; no cross-DB FKs; cross-project refs via stable UUIDs; cross-DB ops via authenticated server-side services; no service-role key in frontend; recoverable ops via outbox + idempotent consumers. No third project for TOTP. Supabase-managed `auth.users` not Prisma-managed.

## Consequences

- Stronger isolation + least privilege; independent migrations/scaling/backups.
- More operational overhead; eventual consistency across DBs; need outbox + idempotency; two pools; authoritative prefs stored once.
- Notifications authoritative prefs in UAM; messaging identity via UAM service.

## Alternatives considered

Single DB two schemas (rejected; violates PRD + isolation). Single project (rejected). External auth provider only (rejected; Supabase Auth on UAM).

## References

docs/architecture/DATABASE_ARCHITECTURE.md, docs/database/*, MIGRATION_GUIDELINES.md.
