import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createApp } from '../../app.js';

const h = vi.hoisted(() => ({
  register: vi.fn(),
}));

vi.mock('./auth.service.js', () => ({
  register: h.register,
  login: vi.fn(),
  logout: vi.fn(),
  forgotPassword: vi.fn(),
  resetPassword: vi.fn(),
  HttpError: class HttpError extends Error {},
}));

const validRegistration = {
  fullName: 'Ravi Kumar',
  email: 'Ravi@Example.com',
  username: 'ravi.k',
  password: 'Sup3rSecret!234',
  confirmPassword: 'Sup3rSecret!234',
  termsAccepted: true,
};

let server: Server | undefined;
let baseUrl = '';

async function request(path: string, init: RequestInit = {}) {
  return fetch(`${baseUrl}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  });
}

function register(body: unknown) {
  return request('/api/v1/auth/register', { method: 'POST', body: JSON.stringify(body) });
}

describe('POST /api/v1/auth/register routing and validation', () => {
  beforeAll(async () => {
    const app = createApp();
    server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve, reject) => {
      server?.once('listening', resolve);
      server?.once('error', reject);
    });
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    if (!server) return;
    await new Promise<void>((resolve, reject) => server?.close((error) => (error ? reject(error) : resolve())));
  });

  beforeEach(() => {
    vi.clearAllMocks();
    h.register.mockResolvedValue({
      registered: true,
      emailVerificationRequired: true,
      message: 'If the account can be created, check your email to verify.',
    });
  });

  it('mounts POST /register under /api/v1/auth and reaches registration handler for valid input', async () => {
    const res = await register(validRegistration);
    const body = await res.json();

    expect(res.status).toBe(201);
    expect(body).toMatchObject({
      ok: true,
      data: { registered: true, emailVerificationRequired: true },
      meta: { requestId: expect.any(String) },
    });
    expect(h.register).toHaveBeenCalledTimes(1);
    expect(h.register).toHaveBeenCalledWith(
      expect.objectContaining({
        fullName: validRegistration.fullName,
        email: 'ravi@example.com',
        username: 'ravi.k',
        termsAccepted: true,
      }),
      expect.any(String),
    );
  });

  it('returns the standard validation response for invalid registration data without calling registration', async () => {
    const res = await register({});
    const body = await res.json();

    expect(res.status).toBe(400);
    expect(body).toMatchObject({
      ok: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
        details: expect.any(Array),
        requestId: expect.any(String),
      },
    });
    expect(h.register).not.toHaveBeenCalled();
  });

  it('returns standard 404 for unknown API routes instead of serving the frontend', async () => {
    for (const path of ['/api/v1/auth/does-not-exist', '/api/v1/does-not-exist', '/api/does-not-exist']) {
      const res = await request(path, { method: 'POST', body: '{}' });
      expect(res.status).toBe(404);
      expect(await res.json()).toMatchObject({
        ok: false,
        error: { code: 'NOT_FOUND', message: 'Not found', details: [], requestId: expect.any(String) },
      });
      expect(res.headers.get('content-type')).toContain('application/json');
    }
    expect(h.register).not.toHaveBeenCalled();
  });

  it('keeps /api/health working', async () => {
    const res = await request('/api/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ok: true, data: { status: 'ok' } });
  });
});
