import { describe, it, expect, vi, beforeEach } from 'vitest';

const h = vi.hoisted(() => ({
  canAccessPerson: vi.fn(async () => true),
  findUnique: vi.fn(async () => null),
  findMany: vi.fn(async () => []),
}));

vi.mock('../../db/prisma', () => ({ vvftDb: { personMaster: { findUnique: h.findUnique }, relationshipRegistry: { findMany: h.findMany } } }));
vi.mock('../persons/persons.service', () => ({ canAccessPerson: h.canAccessPerson }));

import { familyTree, ancestors, descendants, siblings, spouses } from './family-tree.service.js';

const UUID = '11111111-1111-1111-1111-111111111111';

describe('family-tree authorization (Priority 1; PRD §22 + RLS)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('every endpoint checks canAccessPerson', async () => {
    h.canAccessPerson.mockResolvedValue(true); h.findUnique.mockResolvedValue(null);
    await familyTree(UUID, 3, 'userA');
    await ancestors(UUID, 3, 'userA');
    await descendants(UUID, 3, 'userA');
    await siblings(UUID, 'userA');
    await spouses(UUID, 'userA');
    expect(h.canAccessPerson).toHaveBeenCalledWith('userA', UUID);
    expect(h.canAccessPerson.mock.calls.length).toBeGreaterThanOrEqual(5);
  });

  it('User A cannot access User B family tree', async () => {
    h.canAccessPerson.mockResolvedValue(false);
    await expect(familyTree(UUID, 3, 'A')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(ancestors(UUID, 3, 'A')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(descendants(UUID, 3, 'A')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(siblings(UUID, 'A')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(spouses(UUID, 'A')).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('unauthenticated/no userUuid denied', async () => {
    await expect(familyTree(UUID, 3, undefined)).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(spouses(UUID)).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('owner OR family-group member permitted; no UUID obscurity', async () => {
    h.canAccessPerson.mockResolvedValue(true); h.findUnique.mockResolvedValue(null);
    await expect(spouses(UUID, 'owner')).resolves.toEqual([]);
  });
});
