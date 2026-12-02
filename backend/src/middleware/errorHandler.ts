import type { Request, Response, NextFunction } from 'express';

// Standard error envelope (PRD §23 API conventions; see docs/api/API_CONVENTIONS.md).
// Never leak internals or secrets. Failed privileged actions are audited elsewhere.
export interface ApiError extends Error {
  status?: number;
  code?: string;
  details?: unknown;
}

export function errorHandler(err: ApiError, req: Request, res: Response, _next: NextFunction): void {
  const status = err.status ?? 500;
  const code = err.code ?? (status === 500 ? 'INTERNAL_ERROR' : 'ERROR');
  const requestId = (req as Request & { requestId?: string }).requestId;
  const message = status === 500 ? 'Internal server error' : err.message;
  res.status(status).json({ ok: false, error: { code, message, details: err.details ?? [], requestId } });
}

export function notFound(req: Request, res: Response): void {
  res.status(404).json({
    ok: false,
    error: { code: 'NOT_FOUND', message: 'Not found', details: [], requestId: (req as Request & { requestId?: string }).requestId },
  });
}
