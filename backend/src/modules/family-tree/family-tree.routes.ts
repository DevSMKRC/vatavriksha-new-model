import { Router } from 'express';
import * as svc from './family-tree.service.js';
import { requireAuth } from '../../middleware/authenticate.js';

export const familyTreeRouter = Router();
familyTreeRouter.use(requireAuth); // no public pending/private; `authorize(canAccessPerson)` in service + RBAC + RLS. Approved-only canonical. Bounded. No UUID obscurity.

function rid(req: import('express').Request) { return (req as import('express').Request & { requestId?: string }).requestId; }
function depth(req: import('express').Request) { const d = Number(req.query.depth ?? 3); return Number.isFinite(d) ? Math.min(Math.max(d, 1), 10) : 3; }
function uid(req: import('express').Request) { return req.auth?.userUuid; }

familyTreeRouter.get('/:uuid', async (req, res, next) => { try { res.json({ ok: true, data: await svc.familyTree(req.params.uuid, depth(req), uid(req)), meta: { requestId: rid(req) } }); } catch (e) { next(e); } });
familyTreeRouter.get('/:uuid/ancestors', async (req, res, next) => { try { res.json({ ok: true, data: await svc.ancestors(req.params.uuid, depth(req), uid(req)), meta: { requestId: rid(req) } }); } catch (e) { next(e); } });
familyTreeRouter.get('/:uuid/descendants', async (req, res, next) => { try { res.json({ ok: true, data: await svc.descendants(req.params.uuid, depth(req), uid(req)), meta: { requestId: rid(req) } }); } catch (e) { next(e); } });
familyTreeRouter.get('/:uuid/siblings', async (req, res, next) => { try { res.json({ ok: true, data: await svc.siblings(req.params.uuid, uid(req)), meta: { requestId: rid(req) } }); } catch (e) { next(e); } });
familyTreeRouter.get('/:uuid/spouses', async (req, res, next) => { try { res.json({ ok: true, data: await svc.spouses(req.params.uuid, uid(req)), meta: { requestId: rid(req) } }); } catch (e) { next(e); } });
