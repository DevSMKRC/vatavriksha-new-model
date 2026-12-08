import { Router } from 'express';
import { RelationshipSchema } from './relationships.schemas.js';
import * as svc from './relationships.service.js';
import { requireAuth } from '../../middleware/authenticate.js';

export const relationshipsRouter = Router();
relationshipsRouter.use(requireAuth); // no public; RBAC + RLS + scope in service. No self-approval. No hard delete.

function rid(req: import('express').Request) { return (req as import('express').Request & { requestId?: string }).requestId; }

// submit relationship -> pending; NOT canonical. Approval required.
relationshipsRouter.post('/', async (req, res, next) => {
  try { const p = RelationshipSchema.safeParse(req.body); if (!p.success) return res.status(400).json({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: p.error.issues, requestId: rid(req) } }); res.status(201).json({ ok: true, data: await svc.submitRelationship(req.auth!.userUuid, p.data), meta: { requestId: rid(req) } }); } catch (e) { next(e); }
});

// verified canonical relationships for a person (approved-only). aliases for father/mother/children/siblings/spouses are queries on relationship_type.
relationshipsRouter.get('/person/:uuid', async (req, res, next) => { try { res.json({ ok: true, data: await svc.listPersonRelationships(req.params.uuid, req.query.verified !== 'false'), meta: { requestId: rid(req) } }); } catch (e) { next(e); } });
