import { Router } from 'express';
import * as c from './auth.controller.js';
import { requireAuth } from '../../middleware/authenticate.js';
import { authRateLimit } from '../../middleware/rateLimit.js';
import { VerifyEmailSchema } from './verify.schemas.js';
import { getSupabaseUam } from '../../lib/supabaseUam.js';
import { markEmailVerified } from '../../services/uamService.js';

export const authRouter = Router();

// public (rate-limited on sensitive endpoints; no enumeration)
authRouter.post('/register', authRateLimit, c.register);
authRouter.post('/login', authRateLimit, c.login);
authRouter.post('/forgot-password', authRateLimit, c.forgotPassword);
authRouter.post('/reset-password', authRateLimit, c.resetPassword);

// email verification: verify Supabase token server-side; then PENDING_VERIFICATION -> ACTIVE. No printing.
authRouter.post('/verify-email', authRateLimit, async (req, res, next) => {
  try {
    const parsed = VerifyEmailSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ ok: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.issues, requestId: (req as { requestId?: string }).requestId } });
    const supa = getSupabaseUam();
    const { data, error } = await supa.auth.verifyOtp({ email: parsed.data.email, token: parsed.data.token, type: parsed.data.type });
    if (error || !data.user) return res.status(400).json({ ok: false, error: { code: 'VERIFY_FAILED', message: 'Verification could not be completed', details: [], requestId: (req as { requestId?: string }).requestId } });
    await markEmailVerified(data.user.id);
    res.json({ ok: true, data: { verified: true }, meta: { requestId: (req as { requestId?: string }).requestId } });
  } catch (e) { next(e); }
});

// protected
authRouter.post('/logout', requireAuth, c.logout);
