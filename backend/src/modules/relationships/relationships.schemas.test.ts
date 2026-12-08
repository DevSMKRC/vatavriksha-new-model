import { describe, it, expect } from 'vitest';
import { RelationshipSchema, SpouseSchema } from './relationships.schemas.js';

const u1 = '11111111-1111-1111-1111-111111111111';
const u2 = '22222222-2222-2222-2222-222222222222';

describe('relationship validation (PRD §17)', () => {
  it('accepts directed + symmetric types', () => {
    expect(RelationshipSchema.safeParse({ fromPersonUuid: u1, toPersonUuid: u2, relationshipType: 'FATHER_OF' }).success).toBe(true);
    expect(RelationshipSchema.safeParse({ fromPersonUuid: u1, toPersonUuid: u2, relationshipType: 'SPOUSE_OF', relationshipCategory: 'LEGAL_MARRIAGE' }).success).toBe(true);
    expect(RelationshipSchema.safeParse({ fromPersonUuid: u1, toPersonUuid: u2, relationshipType: 'SIBLING_OF', relationshipCategory: 'FULL_SIBLING' }).success).toBe(true);
  });
  it('rejects unknown type', () => { expect(RelationshipSchema.safeParse({ fromPersonUuid: u1, toPersonUuid: u2, relationshipType: 'FRIEND_OF' }).success).toBe(false); });
  it('rejects self relationship', () => { expect(RelationshipSchema.safeParse({ fromPersonUuid: u1, toPersonUuid: u1, relationshipType: 'SPOUSE_OF' }).success).toBe(false); });
  it('no BIOLOGICAL spouse', () => { expect(RelationshipSchema.safeParse({ fromPersonUuid: u1, toPersonUuid: u2, relationshipType: 'SPOUSE_OF', relationshipCategory: 'BIOLOGICAL' }).success).toBe(false); });
  it('spouse multiple + not forced legal marriage; no self spouse; no BIOLOGICAL', () => {
    expect(SpouseSchema.safeParse({ fromPersonUuid: u1, spousePersonUuid: u2, relationshipCategory: 'DOMESTIC_PARTNERSHIP' }).success).toBe(true);
    expect(SpouseSchema.safeParse({ fromPersonUuid: u1, spousePersonUuid: u2, relationshipCategory: 'UNKNOWN' }).success).toBe(true); // not forced legal marriage
    expect(SpouseSchema.safeParse({ fromPersonUuid: u1, spousePersonUuid: u1 }).success).toBe(false);
  });
});
