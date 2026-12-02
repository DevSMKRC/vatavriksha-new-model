import express, { type Express, type Request, type Response } from 'express';
import './config/env'; // loads .env + validates server-side config (no secrets printed)
import { requestId } from './middleware/requestId';
import { errorHandler, notFound } from './middleware/errorHandler';

// Express-compatible, Vercel-serverless-compatible app (PRD §5.3 §5.4).
// Does NOT require a permanently running server; exported for serverless mounting.
// Stateless; no in-memory state; no request-scoped background work (async jobs are durable; PRD §24).
export function createApp(): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.use(requestId);

  // Liveness/readiness (no sensitive data).
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, data: { status: 'ok' }, meta: { requestId: res.getHeader('x-request-id') } });
  });

  // Domain routers are mounted per module as they are implemented (PRD §23; docs/modules/*).
  // e.g. app.use('/api/v1/auth', authRouter); — added in Phase 2+.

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
