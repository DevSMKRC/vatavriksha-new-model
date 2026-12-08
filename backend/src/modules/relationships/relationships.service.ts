// VVFT canonical relationships. Symmetric ordering + no-reverse-dup + no-self + no BIOLOGICAL spouse. 
// Canonical `relationship_registry` only VERIFIED for approved tree; user-created relationships -> `relationship_assertion` + `user_submission` pending -> admin approval (approvals). NO self-approval. NO hard delete. preserve history/originals.
import { vvftDb } from '../../db/prisma.js';
import type { RelationshipInput } from './relationships.schemas.js';
import type { RelationshipType, RelationshipCategory } from '../../../generated/vvft-client/index.js';

export class HttpError extends Error { constructor(public status: number, public code: string, message: string) { super(message); } }

const SYMMETRIC = new Set(['SPOUSE_OF', 'SIBLING_OF']);

// Submit a relationship request. NOT canonical yet; `relationship_assertion` + `user_submission` pending. No admin self-approval.
export async function submitRelationship(userUuid: string, input: RelationshipInput) {
  const from = await idOf(input.fromPersonUuid); const to = await idOf(input.toPersonUuid);
  if (from == null || to == null) throw new HttpError(404, 'NOT_FOUND', 'Person not found');
  // resource-level authorization: user must have access to the source person; not public; RLS still applies. No self-approval.
  const { canAccessPerson } = await import('../persons/persons.service.js');
  if (!(await canAccessPerson(userUuid, input.fromPersonUuid))) throw new HttpError(403, 'FORBIDDEN', 'No access to source member');
  const submission = await vvftDb.userSubmission.create({
    data: { submitterUserUuid: userUuid, submissionType: 'RELATIONSHIP', submissionStatus: 'SUBMITTED', personId: from, originalPayload: { fromPersonUuid: input.fromPersonUuid, toPersonUuid: input.toPersonUuid, relationshipType: input.relationshipType, relationshipCategory: input.relationshipCategory, relationshipDetails: (input.relationshipDetails ?? {}) as object, validFrom: input.validFrom ?? null, validTo: input.validTo ?? null } as object, proposedChanges: {}, source: 'MANUAL' },
  });
  await vvftDb.relationshipAssertion.create({
    data: { subjectPersonId: from, objectPersonId: to, relationshipType: input.relationshipType, relationshipCategory: input.relationshipCategory, assertedByUserUuid: userUuid, sourceSubmissionId: submission.submissionId, assertionDetails: (input.relationshipDetails ?? {}) as object, reviewStatus: 'PENDING' },
  });
  await vvftDb.vvftAuditLog.create({ data: { actorUserUuid: userUuid, action: 'SUBMIT_RELATIONSHIP', module: 'relationships', entityType: 'user_submission', entityUuid: submission.submissionUuid, resultStatus: 'SUCCESS' } });
  return { submissionUuid: submission.submissionUuid, status: 'SUBMITTED', canonical: false };
}

// apply approved relationship (called by approvals, transactional in caller). Symmetric ordering + no-dup + no-self. NOT exposed publicly; no self-approval.
export async function applyCanonical(tx: typeof vvftDb, input: { fromPersonId: bigint; toPersonId: bigint; relationshipType: string; relationshipCategory?: string; relationshipDetails?: object; validFrom?: string | null; validTo?: string | null; createdByUserUuid?: string | null }) {
  let { fromPersonId, toPersonId } = input;
  if (fromPersonId === toPersonId) throw new HttpError(400, 'SELF_RELATIONSHIP', 'no self relationship');
  const type = input.relationshipType as RelationshipType;
  const cat = (input.relationshipCategory ?? 'UNKNOWN') as RelationshipCategory;
  if (type === 'SPOUSE_OF' && cat === 'BIOLOGICAL') throw new HttpError(400, 'BIOLOGICAL_SPOUSE', 'no BIOLOGICAL spouse');
  if (SYMMETRIC.has(type) && fromPersonId > toPersonId) { [fromPersonId, toPersonId] = [toPersonId, fromPersonId]; }
  // no reverse duplicate
  const existing = await tx.relationshipRegistry.findFirst({ where: { relationshipType: type, fromPersonId, toPersonId } });
  if (existing) { await tx.relationshipRegistry.update({ where: { relationshipId: existing.relationshipId }, data: { verificationStatus: 'VERIFIED', isUserConfirmed: true, relationshipDetails: (input.relationshipDetails ?? existing.relationshipDetails) as object, updatedAt: new Date() } }); return existing.relationshipUuid; }
  const rel = await tx.relationshipRegistry.create({ data: { fromPersonId, toPersonId, relationshipType: type, relationshipCategory: cat, verificationStatus: 'VERIFIED', isUserConfirmed: true, validFrom: input.validFrom ? new Date(input.validFrom) : null, validTo: input.validTo ? new Date(input.validTo) : null, relationshipDetails: (input.relationshipDetails ?? {}) as object, createdByUserUuid: input.createdByUserUuid ?? null } });
  return rel.relationshipUuid;
}

async function idOf(personUuid: string): Promise<bigint | null> { const p = await vvftDb.personMaster.findUnique({ where: { personUuid }, select: { personId: true } }); return p?.personId ?? null; }

export async function listPersonRelationships(personUuid: string, verifiedOnly = true) {
  const id = await idOf(personUuid); if (id == null) throw new HttpError(404, 'NOT_FOUND', 'Person not found');
  return vvftDb.relationshipRegistry.findMany({ where: { OR: [{ fromPersonId: id }, { toPersonId: id }], ...(verifiedOnly ? { verificationStatus: 'VERIFIED' } : {}) }, orderBy: { createdAt: 'desc' } });
}

