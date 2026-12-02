import type { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'node:crypto';

// Attach a request id for correlation + audit (never log secrets).
export function requestId(req: Request, res: Response, next: NextFunction): void {
  const header = req.header('x-request-id');
  const id = header && header.length <= 200 ? header : randomUUID();
  res.setHeader('x-request-id', id);
  (req as Request & { requestId?: string }).requestId = id;
  next();
}
