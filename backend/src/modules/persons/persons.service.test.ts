import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({
  userSubmissionCreate: vi.fn(async () => ({ submissionId: 1n, submissionUuid: 'sub', submissionType: 'PERSON', submitterUserUuid: 'u', submissionStatus: 'SUBMITTED', originalPayload: {} })),
  submissionChangeSetCreateMany: vi.fn(async () => ({ count: 0 })),
  personMasterCreate: vi.fn(async () => ({ personId: 9n, personUuid: 'p' })),
  personMasterUpdate: vi.fn(async () => ({})),
  personMasterFindUnique: vi.fn(async () => ({ personId: 9n, personUuid: 'x', createdByUserUuid: 'u', familyGroupMemberships: [] as { familyGroupId: bigint }[], recordStatus: 'ACTIVE', profile: { displayName: 'orig' }, names: [] })),
  personMasterFindUniqueOrThrow: vi.fn(async () => ({ personId: 9n })),
  audit: vi.fn(async () => ({})),
  notif: vi.fn(async () => ({})),
  familyGroupMemberFindFirst: vi.fn(async () => null),
}));

vi.mock('../../db/prisma', () => ({ vvftDb: {
  userSubmission: { create: h.userSubmissionCreate },
  submissionChangeSet: { createMany: h.submissionChangeSetCreateMany },
  personMaster: { create: h.personMasterCreate, findUnique: h.personMasterFindUnique, findUniqueOrThrow: h.personMasterFindUniqueOrThrow, update: h.personMasterUpdate },
  vvftAuditLog: { create: h.audit },
  notificationEvent: { create: h.notif },
  familyGroupMember: { findFirst: h.familyGroupMemberFindFirst },
} }));

import { createMember, canAccessPerson, applyCanonicalPerson, updateMember, archiveMember } from './persons.service.js';

describe('approval integrity: no canonical bypass (PRD section 14)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('normal user CANNOT publish a person directly to canonical data', async () => {
    const r = await createMember('user', { displayName: 'Ravi', primaryName: { originalName: 'Ravi' } });
    expect(r.canonical).toBe(false); expect(r.status).toBe('SUBMITTED');
    expect(h.userSubmissionCreate).toHaveBeenCalled(); expect(h.personMasterCreate).not.toHaveBeenCalled();
  });

  it('applyCanonicalPerson creates canonical (only called by approvals)', async () => {
    const tx = { personMaster: { create: h.personMasterCreate } } as never;
    expect(await applyCanonicalPerson(tx, { userUuid: 'admin-submitter', originalPayload: { displayName: 'Ravi' } })).toBe('p');
    expect(h.personMasterCreate).toHaveBeenCalled();
  });

  it('canAccessPerson: User A cannot access User B private member', async () => {
    h.personMasterFindUnique.mockResolvedValueOnce({ createdByUserUuid: 'B', familyGroupMemberships: [] } as never);
    expect(await canAccessPerson('A', 'x')).toBe(false);
  });
  it('canAccessPerson: owner OR family-group member', async () => {
    h.personMasterFindUnique.mockResolvedValueOnce({ createdByUserUuid: 'A', familyGroupMemberships: [] } as never);
    expect(await canAccessPerson('A', 'x')).toBe(true);
    h.personMasterFindUnique.mockResolvedValueOnce({ createdByUserUuid: 'B', familyGroupMemberships: [{ familyGroupId: 1n }] } as never);
    h.familyGroupMemberFindFirst.mockResolvedValueOnce({ memberId: 1n } as never);
    expect(await canAccessPerson('A', 'x')).toBe(true);
  });
});

describe('canonical member update bypass fix (PRD section 14)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('normal user profile update -> PENDING user_submission; canonical NOT modified', async () => {
    const r = await updateMember('u', 'x', { displayName: 'New Name' });
    expect(r.applied).toBe(false); expect(r.canonical).toBe(false); expect(r.status).toBe('SUBMITTED');
    expect(h.userSubmissionCreate).toHaveBeenCalled();
    expect(h.personMasterUpdate).not.toHaveBeenCalled();
    expect(h.submissionChangeSetCreateMany).toHaveBeenCalled();
  });

  it('User A cannot edit User B', async () => {
    h.personMasterFindUnique.mockResolvedValueOnce({ personId: 1n, personUuid: 'x', createdByUserUuid: 'B', familyGroupMemberships: [], recordStatus: 'ACTIVE', profile: { displayName: 'orig' }, names: [] } as never);
    h.personMasterFindUnique.mockResolvedValueOnce({ createdByUserUuid: 'B', familyGroupMemberships: [] } as never);
    await expect(updateMember('A', 'x', { displayName: 'hack' })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(h.personMasterUpdate).not.toHaveBeenCalled();
  });

  it('archive: no hard delete; resource-level', async () => {
    await archiveMember('u', 'x');
    expect(h.personMasterUpdate).toHaveBeenCalled();
  });

  it('User A cannot archive User B', async () => {
    h.personMasterFindUnique.mockResolvedValueOnce({ personUuid: 'x', createdByUserUuid: 'B', familyGroupMemberships: [], personId: 1n, recordStatus: 'ACTIVE', profile: { displayName: 'x' }, names: [] } as never);
    h.personMasterFindUnique.mockResolvedValueOnce({ createdByUserUuid: 'B', familyGroupMemberships: [] } as never);
    await expect(archiveMember('A', 'x')).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
