import { describe, it, expect, vi } from 'vitest';
import { applyCanonical } from './relationships.service.js';

function tx(overrides: { findFirst?: unknown } = {}) {
  return {
    relationshipRegistry: {
      findFirst: vi.fn(async () => overrides.findFirst ?? null),
      create: vi.fn(async (args: { data: Record<string, unknown> }) => ({ relationshipUuid: 'r', ...args.data })),
      update: vi.fn(async () => ({ relationshipUuid: 'r' })),
    },
  } as never;
}

describe('canonical relationship consistency (PRD §17)', () => {
  it('father/mother + parent types', async () => {
    const t = tx(); await applyCanonical(t, { fromPersonId: 1n, toPersonId: 2n, relationshipType: 'FATHER_OF' });
    await applyCanonical(t, { fromPersonId: 1n, toPersonId: 2n, relationshipType: 'MOTHER_OF' });
    await applyCanonical(t, { fromPersonId: 1n, toPersonId: 2n, relationshipType: 'PARENT_OF' });
    expect((t as { relationshipRegistry: { create: ReturnType<typeof vi.fn> } }).relationshipRegistry.create).toHaveBeenCalled();
  });

  it('multiple spouses; symmetric ordering; no reverse duplicate', async () => {
    const t = tx();
    await applyCanonical(t, { fromPersonId: 5n, toPersonId: 2n, relationshipType: 'SPOUSE_OF', relationshipCategory: 'LEGAL_MARRIAGE' });
    await applyCanonical(t, { fromPersonId: 5n, toPersonId: 3n, relationshipType: 'SPOUSE_OF', relationshipCategory: 'DOMESTIC_PARTNERSHIP' });
    const create = (t as { relationshipRegistry: { create: ReturnType<typeof vi.fn> } }).relationshipRegistry.create;
    // symmetric canonical ordering from<=to
    expect(create.mock.calls[0][0].data.fromPersonId).toBe(2n);
    expect(create.mock.calls[0][0].data.toPersonId).toBe(5n);
    expect(create.mock.calls[1][0].data.fromPersonId).toBe(3n);
    expect(create.mock.calls[1][0].data.toPersonId).toBe(5n);
  });

  it('no reverse duplicate for symmetric', async () => {
    const t = tx({ findFirst: { relationshipId: 1n, relationshipUuid: 'r', relationshipDetails: {} } });
    await applyCanonical(t, { fromPersonId: 2n, toPersonId: 1n, relationshipType: 'SIBLING_OF' });
    const c = t as { relationshipRegistry: { update: ReturnType<typeof vi.fn>; create: ReturnType<typeof vi.fn> } };
    expect(c.relationshipRegistry.update).toHaveBeenCalled();
    expect(c.relationshipRegistry.create).not.toHaveBeenCalled();
  });

  it('self-relationship prohibited', async () => { await expect(applyCanonical(tx(), { fromPersonId: 1n, toPersonId: 1n, relationshipType: 'SPOUSE_OF' })).rejects.toMatchObject({ code: 'SELF_RELATIONSHIP' }); });
  it('no BIOLOGICAL spouse', async () => { await expect(applyCanonical(tx(), { fromPersonId: 1n, toPersonId: 2n, relationshipType: 'SPOUSE_OF', relationshipCategory: 'BIOLOGICAL' })).rejects.toMatchObject({ code: 'BIOLOGICAL_SPOUSE' }); });
  it('creates VERIFIED canonical only (no pending in tree)', async () => {
    const t = tx(); await applyCanonical(t, { fromPersonId: 1n, toPersonId: 2n, relationshipType: 'FATHER_OF' });
    expect((t as { relationshipRegistry: { create: ReturnType<typeof vi.fn> } }).relationshipRegistry.create.mock.calls[0][0].data.verificationStatus).toBe('VERIFIED');
  });
});
