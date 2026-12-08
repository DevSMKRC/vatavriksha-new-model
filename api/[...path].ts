// Vercel catch-all serverless entry for NESTED /api/* paths. PRD §5.2 §5.4.
// Re-exports the SAME Express app. No duplicate initialization; no app.listen. No business logic change.
// `api/index.ts` remains for base `/api`. `api/package.json` scopes ESM.
// Original request URL is preserved (Vercel passes req.url; we don't rewrite it); Express matches /api/health + /api/v1/auth/*.
import app from '../backend/src/app.js';

export default app;
