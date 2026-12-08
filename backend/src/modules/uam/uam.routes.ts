import { Router } from 'express';
import { requireAuth, requireRole } from '../../middleware/authenticate.js';
import { uamDb } from '../../db/prisma.js';
import { getSafeProfile, getRoles } from '../../services/uamService.js';

export const uamRouter = Router();

function reqId(req: import('express').Request) { return (req as import('express').Request & { requestId?: string }).requestId; }

// session: current authenticated user (safe; no secrets)
uamRouter.get('/me', requireAuth, async (req, res) => {
  const profile = await getSafeProfile(req.auth!.userUuid);
  res.json({ ok: true, data: { ...profile, roles: req.auth!.roles }, meta: { requestId: reqId(req) } });
});

uamRouter.get('/sessions', requireAuth, async (req, res) => {
  // own sessions only; token hash NOT returned
  const sessions = await uamDb.userSession.findMany({ where: { userUuid: req.auth!.userUuid, revokedAt: null }, select: { sessionId: true, createdAt: true, lastSeenAt: true, expiresAt: true, ipAddress: true, userAgent: true } });
  res.json({ ok: true, data: sessions, meta: { requestId: reqId(req) } });
});

uamRouter.post('/sessions/revoke', requireAuth, async (req, res) => {
  await uamDb.userSession.updateMany({ where: { userUuid: req.auth!.userUuid, revokedAt: null }, data: { revokedAt: new Date(), revokedReason: 'user_revoked' } });
  res.json({ ok: true, data: { revoked: true }, meta: { requestId: reqId(req) } });
});

// RBAC reads
uamRouter.get('/roles', requireAuth, async (req, res) => { res.json({ ok: true, data: { roles: await getRoles(req.auth!.userUuid) }, meta: { requestId: reqId(req) } }); });
uamRouter.get('/roles/master', requireAuth, requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  const roles = await uamDb.roleMaster.findMany({ orderBy: { roleCode: 'asc' } });
  res.json({ ok: true, data: roles, meta: { requestId: reqId(req) } });
});
uamRouter.get('/permissions', requireAuth, requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  const permissions = await uamDb.permissionMaster.findMany({ orderBy: { permissionCode: 'asc' } });
  res.json({ ok: true, data: permissions, meta: { requestId: reqId(req) } });
});

export const usersRouter = Router();
// admin user management placeholder scope; no role self-escalation (SUPER_ADMIN-only assignments enforced in service; not exposed here publicly)
usersRouter.get('/', requireAuth, requireRole('SUPER_ADMIN', 'ADMIN'), async (req, res) => {
  const users = await uamDb.userProfile.findMany({ select: { userUuid: true, username: true, fullName: true, accountStatus: true }, take: 100 });
  res.json({ ok: true, data: users, meta: { requestId: reqId(req) } });
});
