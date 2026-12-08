import type { Request, Response, NextFunction } from 'express';
import { RegisterSchema, LoginSchema, ForgotPasswordSchema, ResetPasswordSchema } from './auth.schemas.js';
import * as auth from './auth.service.js';
import { HttpError } from './auth.service.js';

function reqId(req: Request) { return (req as Request & { requestId?: string }).requestId; }

export async function register(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = RegisterSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.issues, requestId: reqId(req) } });
    const data = await auth.register(parsed.data, reqId(req));
    res.status(201).json({ ok: true, data, meta: { requestId: reqId(req) } });
  } catch (e) { next(e); }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = LoginSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.issues, requestId: reqId(req) } });
    const data = await auth.login(parsed.data, reqId(req), req.ip, req.header('user-agent') ?? null);
    res.json({ ok: true, data, meta: { requestId: reqId(req) } });
  } catch (e) { next(e); }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try { const data = await auth.logout(reqId(req), req.auth?.userUuid ?? null); res.json({ ok: true, data, meta: { requestId: reqId(req) } }); } catch (e) { next(e); }
}

export async function forgotPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = ForgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.issues, requestId: reqId(req) } });
    const data = await auth.forgotPassword(parsed.data.email, reqId(req));
    res.json({ ok: true, data, meta: { requestId: reqId(req) } });
  } catch (e) { next(e); }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = ResetPasswordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.issues, requestId: reqId(req) } });
    const data = await auth.resetPassword(parsed.data.email, parsed.data.token, parsed.data.newPassword, reqId(req));
    res.json({ ok: true, data, meta: { requestId: reqId(req) } });
  } catch (e) { next(e); }
}

export { HttpError };
