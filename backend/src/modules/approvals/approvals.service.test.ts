import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../db/prisma', () => ({ vvftDb: { userSubmission: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() }, submissionReview: { create: vi.fn() }, submissionStatusHistory: { create: vi.fn() }, relationshipAssertion: { updateMany: vi.fn(), create: vi.fn() }, vvftAuditLog: { create: vi.fn() }, notificationEvent: { create: vi.fn() }, personMaster: { findUnique: vi.fn() }, relationshipRegistry: { findFirst: vi.fn(async () => null), create: vi.fn(async () => ({ relationshipUuid: 'r' })), update: vi.fn() }, $transaction: vi.fn(async (fn: (tx: unknown) => unknown) => { const tx = {}; return fn(tx); }) } }));

// simpler: test pure rule via rejectSubmission + approveSubmission with mocked tx
import { approveSubmission, rejectSubmission } from './approvals.service.js';
import { vvftDb } from '../../db/prisma.js';

describe('approval integrity (PRD §14)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('no self-approval', async () => {
    (vvftDb.userSubmission.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({ submissionId: 1n, submissionUuid: 's', submitterUserUuid: 'me', submissionStatus: 'SUBMITTED', submissionType: 'RELATIONSHIP', originalPayload: {} });
    await expect(approveSubmission('s', 'me', ['ADMIN'])).rejects.toMatchObject({ code: 'SELF_APPROVAL' });
  });

  it('only SUPER_ADMIN/ADMIN approve; SUPPORT cannot', async () => {
    (vvftDb.userSubmission.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({ submissionId: 1n, submissionUuid: 's', submitterUserUuid: 'other', submissionStatus: 'SUBMITTED', submissionType: 'RELATIONSHIP', originalPayload: {} });
    await expect(approveSubmission('s', 'rev', ['SUPPORT'])).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(approveSubmission('s', 'rev', ['USER'])).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('reject requires mandatory reason', async () => {
    (vvftDb.userSubmission.findUnique as ReturnType<typeof vi.fn>).mockResolvedValue({ submissionId: 1n, submissionUuid: 's', submitterUserUuid: 'other', submissionStatus: 'SUBMITTED', submissionType: 'RELATIONSHIP' });
    await expect(rejectSubmission('s', 'rev', ['ADMIN'], '   ')).rejects.toMatchObject({ code: 'REASON_REQUIRED' });
  });
});
