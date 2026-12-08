// Approval workflow. PRD §14. No self-approval. Only SUPER_ADMIN/ADMIN. Transactional. Conflicts not silently overwritten. Events post-commit. Rejected kept. 
import { vvftDb } from '../../db/prisma.js';
import { applyCanonical } from '../relationships/relationships.service.js';
import type { PlatformRoleCode } from '../../../generated/uam-client/index.js';

export class HttpError extends Error { constructor(public status: number, public code: string, message: string) { super(message); } }

function assertAdminNotSelf(roles: PlatformRoleCode[], submitterUuid: string, reviewerUuid: string) {
  if (!roles.includes('SUPER_ADMIN') && !roles.includes('ADMIN')) throw new HttpError(403, 'FORBIDDEN', 'Only SUPER_ADMIN/ADMIN can approve'); // SUPPORT cannot
  if (submitterUuid === reviewerUuid) throw new HttpError(403, 'SELF_APPROVAL', 'Cannot approve own submission'); // no self-approval
}

export async function approveSubmission(submissionUuid: string, reviewerUuid: string, roles: PlatformRoleCode[]) {
  const sub = await vvftDb.userSubmission.findUnique({ where: { submissionUuid } });
  if (!sub) throw new HttpError(404, 'NOT_FOUND', 'Submission not found');
  assertAdminNotSelf(roles, sub.submitterUserUuid, reviewerUuid);

  // transactional: status + review + history + apply canonical + audit + outbox(post-commit)
  // (person ids are BigInt)
  return vvftDb.$transaction(async (tx) => {
    const fresh = await tx.userSubmission.findUniqueOrThrow({ where: { submissionUuid } });
    await tx.userSubmission.update({ where: { submissionId: fresh.submissionId }, data: { submissionStatus: 'APPROVED' } });
    await tx.submissionReview.create({ data: { submissionId: fresh.submissionId, reviewerUserUuid: reviewerUuid, decision: 'APPROVE', reason: null } });
    await tx.submissionStatusHistory.create({ data: { submissionId: fresh.submissionId, fromStatus: fresh.submissionStatus, toStatus: 'APPROVED', changedByUserUuid: reviewerUuid, reason: null } });

    // apply canonical. conflicts preserved; nothing silently overwritten; only here (admin approval).
    let appliedUuid: string | null = null;
    // PERSON submission -> create canonical person_master (no self-approval; admin only)
    if (fresh.submissionType === 'PERSON') {
      const { applyCanonicalPerson } = await import('../persons/persons.service.js');
      appliedUuid = await applyCanonicalPerson(tx as typeof vvftDb, { userUuid: fresh.submitterUserUuid, originalPayload: (fresh.originalPayload ?? {}) as Record<string, unknown> });
    }
    // PERSON_UPDATE submission -> apply proposed profile fields transactionally; canonical preserved until now; rejected preserves; no silent overwrite.
    if (fresh.submissionType === 'PERSON_UPDATE') {
      const { applyCanonicalPersonUpdate } = await import('../persons/persons.service.js');
      const personUuid = String(((fresh.originalPayload ?? {}) as Record<string, unknown>).personUuid ?? '');
      appliedUuid = await applyCanonicalPersonUpdate(tx as typeof vvftDb, { personUuid, proposedChanges: (fresh.proposedChanges ?? {}) as Record<string, unknown>, submissionId: fresh.submissionId });
    }
    if (fresh.submissionType === 'RELATIONSHIP') {
      const p = (fresh.originalPayload ?? {}) as Record<string, unknown>;
      const [a, b] = await Promise.all([
        tx.personMaster.findUnique({ where: { personUuid: String(p.fromPersonUuid ?? '') }, select: { personId: true } }),
        tx.personMaster.findUnique({ where: { personUuid: String(p.toPersonUuid ?? '') }, select: { personId: true } }),
      ]);
      if (a?.personId != null && b?.personId != null) {
        appliedUuid = await applyCanonical(tx as typeof vvftDb, { fromPersonId: a.personId, toPersonId: b.personId, relationshipType: String(p.relationshipType), relationshipCategory: p.relationshipCategory ? String(p.relationshipCategory) : 'UNKNOWN', relationshipDetails: (p.relationshipDetails ?? {}) as object, validFrom: (p.validFrom as string) ?? null, validTo: (p.validTo as string) ?? null, createdByUserUuid: reviewerUuid });
        await tx.relationshipAssertion.updateMany({ where: { sourceSubmissionId: fresh.submissionId }, data: { reviewStatus: 'APPROVED' } });
      }
    }
    await tx.vvftAuditLog.create({ data: { actorUserUuid: reviewerUuid, action: 'APPROVE', module: 'approvals', entityType: 'user_submission', entityUuid: submissionUuid, resultStatus: 'SUCCESS' } });
    // transactional outbox; consumers idempotent; fired only AFTER successful commit (by caller/processor)
    await tx.notificationEvent.create({ data: { eventType: 'SUBMISSION_APPROVED', sourceModule: 'approvals', sourceEntityUuid: submissionUuid, idempotencyKey: `submission_approved:${submissionUuid}`, payload: { appliedRelationshipUuid: appliedUuid }, processingStatus: 'PENDING' } });
    return { approved: true, appliedRelationshipUuid: appliedUuid };
  });
}

export async function rejectSubmission(submissionUuid: string, reviewerUuid: string, roles: PlatformRoleCode[], reason: string) {
  if (!reason || !reason.trim()) throw new HttpError(400, 'REASON_REQUIRED', 'Reject requires mandatory reason'); // no reject without reason
  const sub = await vvftDb.userSubmission.findUnique({ where: { submissionUuid } });
  if (!sub) throw new HttpError(404, 'NOT_FOUND', 'Submission not found');
  assertAdminNotSelf(roles, sub.submitterUserUuid, reviewerUuid);
  return vvftDb.$transaction(async (tx) => {
    await tx.userSubmission.update({ where: { submissionUuid }, data: { submissionStatus: 'REJECTED' } }); // rejected kept historical; nothing canonical applied
    await tx.submissionReview.create({ data: { submissionId: sub.submissionId, reviewerUserUuid: reviewerUuid, decision: 'REJECT', reason: reason.trim() } });
    await tx.submissionStatusHistory.create({ data: { submissionId: sub.submissionId, fromStatus: sub.submissionStatus, toStatus: 'REJECTED', changedByUserUuid: reviewerUuid, reason: reason.trim() } });
    await tx.relationshipAssertion.updateMany({ where: { sourceSubmissionId: sub.submissionId }, data: { reviewStatus: 'REJECTED' } });
    await tx.vvftAuditLog.create({ data: { actorUserUuid: reviewerUuid, action: 'REJECT', module: 'approvals', entityType: 'user_submission', entityUuid: submissionUuid, resultStatus: 'SUCCESS', reason: reason.trim() } });
    await tx.notificationEvent.create({ data: { eventType: 'SUBMISSION_REJECTED', sourceModule: 'approvals', sourceEntityUuid: submissionUuid, idempotencyKey: `submission_rejected:${submissionUuid}`, payload: {}, processingStatus: 'PENDING' } });
    return { rejected: true };
  });
}

export async function listPending() { return vvftDb.userSubmission.findMany({ where: { submissionStatus: { in: ['SUBMITTED', 'UNDER_REVIEW', 'RESUBMITTED'] } }, orderBy: { createdAt: 'asc' }, take: 100 }); }
