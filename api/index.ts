// Vercel Node.js Functions serverless entry (PRD §5.2 §5.4 §33#15 baseline).
// Re-exports the Express-compatible, serverless-compatible app. No permanently running Express server.
import app from '../backend/src/app.js';

export default app;
