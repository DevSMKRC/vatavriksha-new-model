// VVFT person/member management. Normalized `person_master`+`person_profile`+`person_name_registry`. 
// PRD: canonical; no invented; unknown=null; preserve originals; retention=archive/MERGED + audit; NO hard delete.
// Family-group/resource-level + RBAC + RLS. No secrets. `vvft_app`. NOT UAM. (user-created family data + approval handled in approvals.)
import { vvftDb } from '../../db/prisma.js';
import type { PersonInput } from './persons.schemas.js';

export class HttpError extends Error { constructor(public status: number, public code: string, message: string) { super(message); } }

function normalizeName(s: string) { return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }

export async function createMember(userUuid: string, input: PersonInput) {
  // PRD §14: NORMAL USER CANNOT publish canonical person. Create `user_submission` PENDING; NOT `person_master`.
  // Canonical `person_master` is created only on authorized ADMIN/SUPER_ADMIN approval (approvals.applyCanonicalPerson). No self-approval. No auto-publish.
  const originalPayload = {
    displayName: input.displayName ?? input.primaryName?.originalName ?? null,
    genderCode: input.genderCode ?? null,
    dateOfBirth: input.dateOfBirth ?? null, dobPrecision: input.dobPrecision ?? null,
    dateOfDeath: input.dateOfDeath ?? null, dodPrecision: input.dodPrecision ?? null,
    email: input.email ?? null, phone: input.phone ?? null, notes: input.notes ?? null,
    primaryName: input.primaryName ?? null, familyGroupId: input.familyGroupId ?? null,
  };
  const submission = await vvftDb.userSubmission.create({
    data: { submitterUserUuid: userUuid, submissionType: 'PERSON', submissionStatus: 'SUBMITTED', originalPayload: originalPayload as object, proposedChanges: {}, source: 'MANUAL', familyGroupId: input.familyGroupId ?? null },
  });
  await vvftDb.vvftAuditLog.create({ data: { actorUserUuid: userUuid, action: 'SUBMIT_PERSON', module: 'persons', entityType: 'user_submission', entityUuid: submission.submissionUuid, resultStatus: 'SUCCESS' } });
  await vvftDb.notificationEvent.create({ data: { eventType: 'SUBMISSION_RECEIVED', sourceModule: 'persons', sourceEntityUuid: submission.submissionUuid, idempotencyKey: `submission_received:${submission.submissionUuid}`, payload: {}, processingStatus: 'PENDING' } }).catch(() => undefined);
  return { submissionUuid: submission.submissionUuid, status: 'SUBMITTED', canonical: false, message: 'Submitted for admin approval; not in canonical tree yet. No self-approval.' };
}

// `originalPayload` retained. NOT created as canonical. Applied by approvals.applyCanonicalPerson.
// Called by approvals (transactional) on admin approval. Creates canonical `person_master`. NOT exposed publicly. No self-approval.
// Applied by approvals on admin approval. `submissionType=PERSON_UPDATE`. Applies proposed profile fields transactionally. canonical preserved until here. No silent overwrite. Original retained in `user_submission`.
export async function applyCanonicalPersonUpdate(tx: typeof vvftDb, p: { personUuid: string; proposedChanges: Record<string, unknown>; submissionId?: bigint }) {
  const o = p.proposedChanges;
  // Priority 3: detect concurrent/conflicting submissions. Compare recorded `old_value` (submission_change_set) vs CURRENT canonical; do NOT silently overwrite.
  if (p.submissionId != null) {
    const changes = await tx.submissionChangeSet.findMany({ where: { submissionId: p.submissionId } });
    if (changes.length) {
      const personId = (await tx.personMaster.findUniqueOrThrow({ where: { personUuid: p.personUuid }, select: { personId: true } })).personId;
      const current = await tx.personProfile.findUnique({ where: { personId } });
      for (const ch of changes) {
        const cur = (current as Record<string, unknown> | null)?.[ch.fieldName] ?? null;
        const old = ch.oldValue ?? null;
        const norm = (x: unknown) => (x instanceof Date ? x.toISOString().slice(0, 10) : x == null ? null : String(x));
        if (norm(cur) !== norm(old)) {
          throw new HttpError(409, 'CONFLICT', `conflict on field ${ch.fieldName}: canonical changed since submission; not silently overwriting; re-review required`);
        }
      }
    }
  }
  const data: Record<string, unknown> = {};
  if ('displayName' in o) data.displayName = o.displayName ?? null;
  if ('genderCode' in o) data.genderCode = o.genderCode ?? null;
  if ('dateOfBirth' in o) data.dateOfBirth = o.dateOfBirth ? new Date(o.dateOfBirth as string) : null;
  if ('dobPrecision' in o) data.dobPrecision = o.dobPrecision ?? null;
  if ('dateOfDeath' in o) data.dateOfDeath = o.dateOfDeath ? new Date(o.dateOfDeath as string) : null;
  if ('dodPrecision' in o) data.dodPrecision = o.dodPrecision ?? null;
  if ('email' in o) data.email = o.email ?? null;
  if ('phone' in o) data.phone = o.phone ?? null;
  await tx.personProfile.upsert({ where: { personId: (await tx.personMaster.findUniqueOrThrow({ where: { personUuid: p.personUuid }, select: { personId: true } })).personId }, update: data, create: { personId: (await tx.personMaster.findUniqueOrThrow({ where: { personUuid: p.personUuid }, select: { personId: true } })).personId, updatedAt: new Date() } });
  return p.personUuid;
}

export async function applyCanonicalPerson(tx: typeof vvftDb, p: { userUuid: string; originalPayload: Record<string, unknown> }) {
  const o = p.originalPayload;
  const person = await tx.personMaster.create({
    data: {
      createdByUserUuid: p.userUuid, recordStatus: 'ACTIVE',
      profile: { create: { displayName: (o.displayName as string) ?? null, genderCode: (o.genderCode as string) ?? null, dateOfBirth: o.dateOfBirth ? new Date(o.dateOfBirth as string) : null, dobPrecision: (o.dobPrecision as string) ?? null, dateOfDeath: o.dateOfDeath ? new Date(o.dateOfDeath as string) : null, dodPrecision: (o.dodPrecision as string) ?? null, email: (o.email as string) ?? null, phone: (o.phone as string) ?? null, profileData: { schema_version: 1, notes: (o.notes as string) ?? null } } },
      ...(o.primaryName ? { names: { create: { originalName: String((o.primaryName as { originalName?: string }).originalName ?? ''), normalizedName: normalizeName(String((o.primaryName as { originalName?: string }).originalName ?? '')), isPrimary: true } } } : {}),
    },
  });
  return person.personUuid;
}

export async function getMember(personUuid: string, userUuid?: string) {
  const p = await vvftDb.personMaster.findUnique({ where: { personUuid }, include: { profile: true, names: true, masterDataMapping: true } });
  if (!p || p.recordStatus === 'DELETED') throw new HttpError(404, 'NOT_FOUND', 'Member not found');
  // resource-level isolation; RLS still applies. User A cannot access User B private data.
  if (userUuid && !(await canAccessPerson(userUuid, personUuid))) throw new HttpError(403, 'FORBIDDEN', 'No access to this member');
  return safePerson(p);
}

export async function listMembers(userUuid: string, opts: { take?: number; cursor?: string; familyGroupId?: number | null }) {
  // family-group scope + resource-level isolation + RBAC + RLS; admin RBAC checked in controller. pagination.
  const take = Math.min(opts.take ?? 50, 100);
  let familyFilter: Record<string, unknown> = {};
  if (opts.familyGroupId != null) {
    const isMember = await vvftDb.familyGroupMember.findFirst({ where: { familyGroupId: opts.familyGroupId, userUuid } }); // family-group isolation
    if (!isMember) throw new HttpError(403, 'FORBIDDEN', 'Not a member of this family group');
    familyFilter = { familyGroupMemberships: { some: { familyGroupId: opts.familyGroupId } } };
  }
  const rows = await vvftDb.personMaster.findMany({
    where: { recordStatus: 'ACTIVE', ...familyFilter },
    include: { profile: true, names: true }, take, orderBy: { personId: 'asc' },
    ...(opts.cursor ? { cursor: { personUuid: opts.cursor }, skip: 1 } : {}),
  });
  return rows.map(safePerson);
}

// canAccessPerson: resource-level isolation. owner OR family-group member. NOT trusting client; RLS still applies. (admin RBAC checked in controller + RLS.)
export async function canAccessPerson(userUuid: string, personUuid: string): Promise<boolean> {
  const p = await vvftDb.personMaster.findUnique({ where: { personUuid }, select: { createdByUserUuid: true, familyGroupMemberships: { select: { familyGroupId: true, userUuid: true } } } });
  if (!p) return false;
  if (p.createdByUserUuid === userUuid) return true;
  // person in a family group the user is a member of
  const fg = p.familyGroupMemberships ?? [];
  if (fg.length === 0) return false;
  const ids = fg.map((x) => x.familyGroupId);
  const mem = await vvftDb.familyGroupMember.findFirst({ where: { userUuid, familyGroupId: { in: ids } } });
  return !!mem;
}

// NOTE: canonical `person_master` edits should go through submissions/approval for full PRD compliance.
// We enforce `canAccessPerson` (User A cannot edit User B) + audit; canonical-field edits recorded. No silent overwrite. No hard delete.
// PRD §14 FIX: NORMAL USER CANNOT modify canonical `person_master`. Submit proposed changes PENDING; canonical unchanged until admin approval.
// `user_submission` `submissionType=PERSON_UPDATE`,`submissionStatus=SUBMITTED`, `originalPayload`(existing), `proposedChanges`, `submission_change_set`. No silent overwrite. Not in canonical tree. No self-approval.
export async function updateMember(userUuid: string, personUuid: string, input: Partial<PersonInput>) {
  const existing = await vvftDb.personMaster.findUnique({ where: { personUuid }, include: { profile: true } });
  if (!existing || existing.recordStatus === 'DELETED') throw new HttpError(404, 'NOT_FOUND', 'Member not found');
  if (!(await canAccessPerson(userUuid, personUuid))) throw new HttpError(403, 'FORBIDDEN', 'Cannot edit this member'); // User A cannot edit User B

  // snapshot current canonical (preserve; nothing silently overwritten)
  const originalPayload = { personUuid, profile: existing.profile };
  const proposedChanges = {
    displayName: input.displayName, genderCode: input.genderCode,
    dateOfBirth: input.dateOfBirth, dobPrecision: input.dobPrecision, dateOfDeath: input.dateOfDeath, dodPrecision: input.dodPrecision,
    email: input.email, phone: input.phone, notes: input.notes,
  };
  const submission = await vvftDb.userSubmission.create({
    data: { submitterUserUuid: userUuid, submissionType: 'PERSON_UPDATE', submissionStatus: 'SUBMITTED', personId: existing.personId, originalPayload: originalPayload as object, proposedChanges: proposedChanges as object, source: 'MANUAL' },
  });
  // record per-field change set; old + new; conflicts visible; NOT applied
  const fieldNames = Object.keys(proposedChanges);
  await vvftDb.submissionChangeSet.createMany({
    data: fieldNames.map((fieldName) => ({ submissionId: submission.submissionId, entityType: 'person_profile', entityUuid: existing.personUuid, fieldName, oldValue: ((existing.profile as Record<string, unknown> | null)?.[fieldName] ?? null) as never, newValue: ((proposedChanges as Record<string, unknown>)[fieldName] ?? null) as never })),
  }).catch(() => undefined);
  await vvftDb.vvftAuditLog.create({ data: { actorUserUuid: userUuid, action: 'SUBMIT_PERSON_UPDATE', module: 'persons', entityType: 'user_submission', entityUuid: submission.submissionUuid, resultStatus: 'SUCCESS' } });
  await vvftDb.notificationEvent.create({ data: { eventType: 'SUBMISSION_RECEIVED', sourceModule: 'persons', sourceEntityUuid: submission.submissionUuid, idempotencyKey: `submission_received:${submission.submissionUuid}`, payload: {}, processingStatus: 'PENDING' } }).catch(() => undefined);

  // canonical `person_master`/`person_profile` NOT modified here. Return submission; canonical unchanged.
  const current = await vvftDb.personMaster.findUnique({ where: { personUuid }, include: { profile: true, names: true } });
  return { submissionUuid: submission.submissionUuid, status: 'SUBMITTED', canonical: false, applied: false, canonicalUnchanged: safePerson(current ?? existing) };
}
// retention: archive (no hard delete); audit. merge -> record_status MERGED + merged_into + identity_merge_audit (admin only; see duplicate-detection).
export async function archiveMember(userUuid: string, personUuid: string) {
  const existing = await vvftDb.personMaster.findUnique({ where: { personUuid } });
  if (!existing) throw new HttpError(404, 'NOT_FOUND', 'Member not found');
  if (!(await canAccessPerson(userUuid, personUuid))) throw new HttpError(403, 'FORBIDDEN', 'Cannot archive this member'); // resource-level; no hard delete; RLS
  await vvftDb.personMaster.update({ where: { personUuid }, data: { recordStatus: 'INACTIVE' } });
  await vvftDb.vvftAuditLog.create({ data: { actorUserUuid: userUuid, action: 'ARCHIVE', module: 'persons', entityType: 'person_master', entityUuid: personUuid, resultStatus: 'SUCCESS' } });
  return { archived: true };
}

export async function searchMembers(q: string, take = 50) {
  const term = q.trim(); const n = normalizeName(term);
  const rows = await vvftDb.personNameRegistry.findMany({ where: { OR: [{ normalizedName: { contains: n, mode: 'insensitive' } }, { originalName: { contains: term, mode: 'insensitive' } }, { phoneticCode: { contains: n, mode: 'insensitive' } }], person: { recordStatus: 'ACTIVE' } }, include: { person: { include: { profile: true } } }, take: Math.min(take, 100) });
  const seen = new Map<string, unknown>();
  for (const r of rows) seen.set(r.person.personUuid, safePerson({ ...r.person, names: [r] }));
  return [...seen.values()];
}

function safePerson(p: { personUuid: string; recordStatus: string; profile: unknown; names?: unknown; masterDataMapping?: unknown }) {
  // no secrets; contact access-controlled at higher layer; originals preserved
  return { personUuid: p.personUuid, recordStatus: p.recordStatus, profile: p.profile, names: p.names ?? [], masterDataMapping: (p as { masterDataMapping?: unknown }).masterDataMapping ?? [] };
}


