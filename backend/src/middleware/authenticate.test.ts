import { describe, it, expect, vi } from 'vitest';
import { requireRole, requireAuth } from './authenticate.js';
import type { Request, Response, NextFunction } from 'express';

vi.mock('../lib/supabaseUam', () => ({ verifyAccessToken: vi.fn() }));
vi.mock('../services/uamService', () => ({ getRoles: vi.fn(async () => ['USER']) }));

function res() { const r = { statusCode: 0, body: null as unknown, status(c: number) { this.statusCode = c; return this; }, json(b: unknown) { this.body = b; return this; } }; return r as unknown as Response & { statusCode: number; body: unknown }; }

describe('RBAC requireRole', () => {
  it('forbids insufficient role (server-side, not UI)', () => {
    const mw = requireRole('SUPER_ADMIN', 'ADMIN');
    const req = { auth: { userUuid: 'u', email: null, roles: ['USER'] } } as unknown as Request;
    const r = res(); const next = vi.fn() as unknown as NextFunction;
    mw(req, r, next);
    expect((r as { statusCode: number }).statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows matching role', () => {
    const mw = requireRole('ADMIN');
    const req = { auth: { userUuid: 'u', email: null, roles: ['ADMIN'] } } as unknown as Request;
    const r = res(); const next = vi.fn() as unknown as NextFunction;
    mw(req, r, next);
    expect(next).toHaveBeenCalled();
  });

  it('rejects unauthenticated', () => {
    const mw = requireRole('USER');
    const req = {} as Request; const r = res(); const next = vi.fn() as unknown as NextFunction;
    mw(req, r, next);
    expect((r as { statusCode: number }).statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('requireAuth', () => {
  it('rejects missing bearer token (no client-trusted identity)', async () => {
    const req = { header: () => undefined } as unknown as Request; const r = res(); const next = vi.fn() as unknown as NextFunction;
    await requireAuth(req, r, next);
    expect((r as { statusCode: number }).statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });
});
