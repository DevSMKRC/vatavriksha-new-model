// Family-tree retrieval. PRD §22. Approved-only canonical (VERIFIED). Bounded traversal + pagination. No unauthorized pending. 
// Not modeling only father_id/mother_id; uses relationship_registry (directed + symmetric + multiple spouses + siblings + multiple generations). 
// person ids are BigInt.
import { vvftDb } from '../../db/prisma';
import type { RelationshipType } from '../../../generated/vvft-client';

const VERIFIED = 'VERIFIED' as const;

async function idOf(personUuid: string): Promise<bigint | null> { const p = await vvftDb.personMaster.findUnique({ where: { personUuid }, select: { personId: true } }); return p?.personId ?? null; }
async function uuidOf(id: bigint) { const p = await vvftDb.personMaster.findUnique({ where: { personId: id }, select: { personUuid: true, recordStatus: true, profile: { select: { displayName: true } } } }); return p; }

async function relatedIds(id: bigint, types: RelationshipType[]): Promise<bigint[]> {
  const rels = await vvftDb.relationshipRegistry.findMany({ where: { verificationStatus: VERIFIED, relationshipType: { in: types }, OR: [{ fromPersonId: id }, { toPersonId: id }] }, select: { fromPersonId: true, toPersonId: true } });
  const out = new Set<bigint>();
  for (const r of rels) { const other = r.fromPersonId === id ? r.toPersonId : r.fromPersonId; if (other !== id) out.add(other); }
  return [...out];
}

// siblings: share a parent OR explicit SIBLING_OF; approved-only. NOT standalone unrelated.
async function siblingIds(id: bigint): Promise<bigint[]> {
  const sib = new Set<bigint>(await relatedIds(id, ['SIBLING_OF']));
  const parents = await relatedIds(id, ['PARENT_OF', 'FATHER_OF', 'MOTHER_OF', 'ADOPTIVE_PARENT_OF', 'STEP_PARENT_OF', 'GUARDIAN_OF']);
  for (const p of parents) {
    const kids = await vvftDb.relationshipRegistry.findMany({ where: { verificationStatus: VERIFIED, relationshipType: { in: ['PARENT_OF', 'FATHER_OF', 'MOTHER_OF', 'ADOPTIVE_PARENT_OF', 'STEP_PARENT_OF', 'GUARDIAN_OF'] }, fromPersonId: p }, select: { toPersonId: true } });
    for (const k of kids) if (k.toPersonId !== id) sib.add(k.toPersonId);
  }
  return [...sib];
}

const PARENT_TYPES: RelationshipType[] = ['PARENT_OF', 'FATHER_OF', 'MOTHER_OF', 'ADOPTIVE_PARENT_OF', 'STEP_PARENT_OF', 'GUARDIAN_OF'];

export async function ancestors(personUuid: string, maxDepth = 5) {
  const start = await idOf(personUuid); if (start == null) return [];
  const result: { personUuid: string; displayName: string | null; depth: number; via: RelationshipType[] }[] = [];
  const visited = new Set<bigint>([start]); let frontier: bigint[] = [start];
  for (let depth = 1; depth <= maxDepth && frontier.length; depth++) {
    const next: bigint[] = [];
    for (const id of frontier) {
      const rels = await vvftDb.relationshipRegistry.findMany({ where: { verificationStatus: VERIFIED, relationshipType: { in: PARENT_TYPES }, toPersonId: id }, select: { fromPersonId: true, relationshipType: true } });
      for (const r of rels) { if (!visited.has(r.fromPersonId)) { visited.add(r.fromPersonId); next.push(r.fromPersonId); const p = await uuidOf(r.fromPersonId); if (p?.recordStatus === 'ACTIVE') result.push({ personUuid: p.personUuid, displayName: p.profile?.displayName ?? null, depth, via: [r.relationshipType] }); } }
    }
    frontier = next;
  }
  return result;
}

export async function descendants(personUuid: string, maxDepth = 5) {
  const start = await idOf(personUuid); if (start == null) return [];
  const result: { personUuid: string; displayName: string | null; depth: number }[] = []; const visited = new Set<bigint>([start]); let frontier: bigint[] = [start];
  for (let depth = 1; depth <= maxDepth && frontier.length; depth++) {
    const next: bigint[] = [];
    for (const id of frontier) {
      const rels = await vvftDb.relationshipRegistry.findMany({ where: { verificationStatus: VERIFIED, relationshipType: { in: PARENT_TYPES }, fromPersonId: id }, select: { toPersonId: true } });
      for (const r of rels) { if (!visited.has(r.toPersonId)) { visited.add(r.toPersonId); next.push(r.toPersonId); const p = await uuidOf(r.toPersonId); if (p?.recordStatus === 'ACTIVE') result.push({ personUuid: p.personUuid, displayName: p.profile?.displayName ?? null, depth }); } }
    }
    frontier = next;
  }
  return result;
}

export async function familyTree(personUuid: string, maxDepth = 3) {
  const id = await idOf(personUuid); if (id == null) return null;
  const self = await uuidOf(id);
  const [anc, desc, spouses, sibs, parents] = await Promise.all([ancestors(personUuid, maxDepth), descendants(personUuid, maxDepth), relatedIds(id, ['SPOUSE_OF']), siblingIds(id), relatedIds(id, PARENT_TYPES)]);
  async function minis(ids: bigint[]) { const out = []; for (const x of ids) { const p = await uuidOf(x); if (p?.recordStatus === 'ACTIVE') out.push({ personUuid: p.personUuid, displayName: p.profile?.displayName ?? null }); } return out; }
  return {
    self: { personUuid, displayName: self?.profile?.displayName ?? null },
    parents: await minis(parents), spouses: await minis(spouses), siblings: await minis(sibs),
    ancestors: anc, descendants: desc, verifiedOnly: true,
  };
}

export async function siblings(personUuid: string) { const id = await idOf(personUuid); if (id == null) return []; const ids = await siblingIds(id); const out = []; for (const x of ids) { const p = await uuidOf(x); if (p?.recordStatus === 'ACTIVE') out.push({ personUuid: p.personUuid, displayName: p.profile?.displayName ?? null }); } return out; }
export async function spouses(personUuid: string) { const id = await idOf(personUuid); if (id == null) return []; const ids = await relatedIds(id, ['SPOUSE_OF']); const out = []; for (const x of ids) { const p = await uuidOf(x); out.push({ personUuid: p?.personUuid, displayName: p?.profile?.displayName ?? null }); } return out; }
