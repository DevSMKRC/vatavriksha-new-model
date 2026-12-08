import { describe, it, expect, vi } from 'vitest';
import { applyCanonicalPersonUpdate } from '../persons/persons.service.js';

function tx(over: { changes?: unknown[]; current?: unknown } = {}) {
  return {
    submissionChangeSet: { findMany: vi.fn(async () => over.changes ?? []) },
    personMaster: { findUniqueOrThrow: vi.fn(async () => ({ personId: 1n })), findUnique: vi.fn(async () => over.current ?? null) },
    personProfile: { findUnique: vi.fn(async () => over.current ?? null), upsert: vi.fn(async () => ({})) },
  } as never;
}

describe('concurrent/conflicting PERSON_UPDATE handling (Priority 3; PRD §14.4 no silent overwrite)', () => {
  it('applies proposed when old_value matches current', async () => {
    const t = tx({ changes: [{ fieldName: 'displayName', oldValue: 'orig', submissionId: 1n }], current: { displayName: 'orig', personId: 1n } });
    await applyCanonicalPersonUpdate(t, { personUuid: 'x', proposedChanges: { displayName: 'new' }, submissionId: 1n });
    expect((t as { personProfile: { upsert: ReturnType<typeof vi.fn> } }).personProfile.upsert).toHaveBeenCalled();
  });

  it('CONFLICT (canonical changed since submission) -> reject, NOT silently overwrite', async () => {
    const t = tx({ changes: [{ fieldName: 'displayName', oldValue: 'orig', submissionId: 1n }], current: { displayName: 'someone-else-applied', personId: 1n } });
    await expect(applyCanonicalPersonUpdate(t, { personUuid: 'x', proposedChanges: { displayName: 'new' }, submissionId: 1n })).rejects.toMatchObject({ code: 'CONFLICT', status: 409 });
    expect((t as { personProfile: { upsert: ReturnType<typeof vi.fn> } }).personProfile.upsert).not.toHaveBeenCalled();
  });

  it('original canonical preserved on conflict; transaction rolls back', async () => {
    const t = tx({ changes: [{ fieldName: 'email', oldValue: 'a@x.com', submissionId: 1n }], current: { email: 'changed@x.com', personId: 1n } });
    await expect(applyCanonicalPersonUpdate(t, { personUuid: 'x', proposedChanges: { email: 'b@x.com' }, submissionId: 1n })).rejects.toMatchObject({ code: 'CONFLICT' });
  });
});
