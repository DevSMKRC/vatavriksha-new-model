import express, { type Express, type Request, type Response } from 'express';
import './config/env.js'; // loads .env + validates server-side config (no secrets printed)
import { requestId } from './middleware/requestId.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { uamRouter, usersRouter } from './modules/uam/uam.routes.js';
import { personsRouter } from './modules/persons/persons.routes.js';
import { relationshipsRouter } from './modules/relationships/relationships.routes.js';
import { approvalsRouter } from './modules/approvals/approvals.routes.js';
import { familyTreeRouter } from './modules/family-tree/family-tree.routes.js';

// Express-compatible, Vercel-serverless-compatible app (PRD §5.3 §5.4).
// Does NOT require a permanently running server; exported for serverless mounting.
// Stateless; no in-memory state; no request-scoped background work (async jobs are durable; PRD §24).
export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.use(requestId);

  // Liveness/readiness (no sensitive data; NOT DB-backed; see scripts/verify-db.mjs for DB check).
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, data: { status: 'ok' }, meta: { requestId: res.getHeader('x-request-id') } });
  });

  // Phase 1 — UAM + authentication. UAM-only tables; VVFT separate. No secrets in responses.
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1', uamRouter);              // /me, /sessions, /roles, /permissions
  app.use('/api/v1/users', usersRouter);      // admin user listing (RBAC)
  app.use('/api/v1/roles', uamRouter);        // RBAC reads (RBAC-gated inside)
  app.use('/api/v1/permissions', uamRouter);
  app.use('/api/v1/sessions', uamRouter);

  // P0 VVFT family data. authenticated; RBAC; no self-approval; approved-only tree; no hard delete; no public pending. VVFT only.
  app.use('/api/v1/persons', personsRouter);
  app.use('/api/v1/relationships', relationshipsRouter);
  app.use('/api/v1/approvals', approvalsRouter);
  app.use('/api/v1/family-tree', familyTreeRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

const app = createApp();
export default app;

// Standalone dev server (production uses Vercel Node functions; not required to run permanently).
if (process.env.NODE_ENV !== 'test' && process.env.VVFT_STANDALONE === 'true') {
  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, () => console.log(`[api] listening on :${port}`));
}
