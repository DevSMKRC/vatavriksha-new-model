// Minimal rate limiter (PRD §27 rate limits on auth + sensitive endpoints).
// NOTE: in-memory store; per serverless instance; NOT shared. Production must use external store (e.g. Upstash/Redis). Honest limitation.
import type { Request, Response, NextFunction } from 'express';

const hits = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(opts: { windowMs: number; max: number; key?: (req: Request) => string }) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const now = Date.now();
    const id = (opts.key ? opts.key(req) : (req.ip ?? 'unknown')) + req.path;
    const cur = hits.get(id);
    if (!cur || cur.resetAt < now) { hits.set(id, { count: 1, resetAt: now + opts.windowMs }); next(); return; }
    if (cur.count >= opts.max) {
      res.status(429).json({ ok: false, error: { code: 'RATE_LIMITED', message: 'Too many requests', details: [], requestId: (req as Request & { requestId?: string }).requestId } });
      return;
    }
    cur.count++; next();
  };
}

// auth-sensitive limiter
export const authRateLimit = rateLimit({ windowMs: 60_000, max: 10 });
