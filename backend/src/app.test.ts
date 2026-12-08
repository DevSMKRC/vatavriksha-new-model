import { describe, it, expect } from 'vitest';
import { createApp } from './app.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import type { Request, Response } from 'express';

interface CapturedRes {
  statusCode: number;
  body?: unknown;
  status(code: number): CapturedRes;
  json(payload: unknown): CapturedRes;
}

function makeRes(): CapturedRes {
  const res: CapturedRes = {
    statusCode: 0,
    status(code: number) { res.statusCode = code; return res; },
    json(payload: unknown) { res.body = payload; return res; },
  };
  return res;
}

describe('Phase 1 foundation smoke', () => {
  it('creates an Express app', () => {
    const app = createApp();
    expect(app).toBeDefined();
    expect(typeof app.use).toBe('function');
  });

  it('notFound returns standard envelope', () => {
    const res = makeRes();
    notFound({ requestId: 'rid' } as unknown as Request, res as unknown as Response);
    expect(res.statusCode).toBe(404);
    expect(res.body).toMatchObject({ ok: false, error: { code: 'NOT_FOUND', requestId: 'rid' } });
  });

  it('errorHandler hides internals on 500', () => {
    const res = makeRes();
    errorHandler(new Error('secret detail'), { requestId: 'r' } as unknown as Request, res as unknown as Response, () => undefined);
    expect(res.statusCode).toBe(500);
    expect(res.body).toMatchObject({ ok: false, error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } });
    expect(JSON.stringify(res.body)).not.toContain('secret detail');
  });
});
