import { Router } from 'express';
import { z } from 'zod';
import * as svc from './approvals.service.js';
import { requireAuth, requireRole } from '../../middleware/authenticate.js';
import type { PlatformRoleCode } from '../../../generated/uam-client/index.js';

export const approvalsRouter = Router();
function rid(req: import('express').Request) { return (req as import('express').Request & { requestId?: string }).requestId; }

// admin-only approval queue + decisions. No self-approval; SUPPORT cannot; mandatory reject reason. Not public.
approvalsRouter.use(requireAuth, requireRole('SUPER_ADMIN', 'ADMIN'));

approvalsRouter.get('/pending', async (req, res, next) => { try { res.json({ ok: true, data: await svc.listPending(), meta: { requestId: rid(req) } }); } catch (e) { next(e); } });

approvalsRouter.post('/:uuid/approve', async (req, res, next) => {
  try { const data = await svc.approveSubmission(req.params.uuid, req.auth!.userUuid, req.auth!.roles as PlatformRoleCode[]); res.json({ ok: true, data, meta: { requestId: rid(req) } }); } catch (e) { next(e); }
});

approvalsRouter.post('/:uuid/reject', async (req, res, next) => {
  try { const p = z.object({ reason: z.string().min(1) }).safeParse(req.body); if (!p.success) return res.status(400).json({ ok: false, error: { code: 'REASON_REQUIRED', message: 'Reject requires mandatory reason', details: [], requestId: rid(req) } }); const data = await svc.rejectSubmission(req.params.uuid, req.auth!.userUuid, req.auth!.roles as PlatformRoleCode[], p.data.reason); res.json({ ok: true, data, meta: { requestId: rid(req) } }); } catch (e) { next(e); }
});
