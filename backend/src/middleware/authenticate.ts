// Authentication middleware: verify Supabase access token; load roles. No secrets. No client-trusted identity.
import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../lib/supabaseUam.js';
import { getRoles } from '../services/uamService.js';
import type { PlatformRoleCode } from '../../generated/uam-client/index.js';

export interface AuthContext { userUuid: string; email: string | null; roles: PlatformRoleCode[]; requestId?: string; }

declare global { namespace Express { interface Request { auth?: AuthContext; } } }

export function unauthorized(res: Response, req: Request, code = 'UNAUTHENTICATED', message = 'Authentication required') {
  return res.status(401).json({ ok: false, error: { code, message, details: [], requestId: (req as Request & { requestId?: string }).requestId } });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.header('authorization') ?? '';
  const m = header.match(/^Bearer\s+(.+)$/i);
  if (!m) { unauthorized(res, req); return; }
  try {
    const verified = await verifyAccessToken(m[1].trim());
    if (!verified) { unauthorized(res, req, 'UNAUTHENTICATED', 'Invalid or expired token'); return; }
    const roles = await getRoles(verified.userUuid);
    req.auth = { userUuid: verified.userUuid, email: verified.email, roles, requestId: (req as Request & { requestId?: string }).requestId };
    next();
  } catch { unauthorized(res, req, 'UNAUTHENTICATED', 'Invalid or expired token'); }
}

// RBAC: require at least one role. Server-side; not relying on UI hiding. Separate family-group scope handled in services.
export function requireRole(...roles: PlatformRoleCode[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth) { unauthorized(res, req); return; }
    if (!roles.some((r) => req.auth!.roles.includes(r))) {
      res.status(403).json({ ok: false, error: { code: 'FORBIDDEN', message: 'Insufficient role', details: [], requestId: (req as Request & { requestId?: string }).requestId } });
      return;
    }
    next();
  };
}
