import { describe, it, expect } from 'vitest';
import { RegisterSchema, LoginSchema } from './auth.schemas.js';

const valid = { fullName: 'Ravi Kumar', email: 'Ravi@Example.com', username: 'ravi.k', password: 'Sup3rSecret!234', confirmPassword: 'Sup3rSecret!234', termsAccepted: true as const };

describe('auth validation', () => {
  it('accepts valid registration', () => {
    const r = RegisterSchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBe('ravi@example.com'); // lowercased
  });

  it('rejects weak password', () => {
    expect(RegisterSchema.safeParse({ ...valid, password: 'short', confirmPassword: 'short' }).success).toBe(false);
  });

  it('rejects password mismatch', () => {
    expect(RegisterSchema.safeParse({ ...valid, confirmPassword: 'Different!234' }).success).toBe(false);
  });

  it('requires terms consent', () => {
    expect(RegisterSchema.safeParse({ ...valid, termsAccepted: false }).success).toBe(false);
    expect(RegisterSchema.safeParse({ ...valid, termsAccepted: undefined }).success).toBe(false);
  });

  it('does NOT accept role assignment by public registration', () => {
    const r = RegisterSchema.safeParse({ ...valid, role: 'SUPER_ADMIN', roles: ['ADMIN'] });
    expect(r.success).toBe(true); // extra keys stripped; no role field in output
    if (r.success) {
      expect('role' in r.data).toBe(false);
      expect('roles' in r.data).toBe(false);
    }
  });

  it('rejects invalid email + short username', () => {
    expect(RegisterSchema.safeParse({ ...valid, email: 'nope' }).success).toBe(false);
    expect(RegisterSchema.safeParse({ ...valid, username: 'ab' }).success).toBe(false);
  });

  it('login accepts user id OR email + password; rejects empty', () => {
    expect(LoginSchema.safeParse({ identifier: 'ravi.k', password: 'x'.repeat(12) }).success).toBe(true);
    expect(LoginSchema.safeParse({ identifier: 'ravi@example.com', password: 'x'.repeat(12) }).success).toBe(true);
    expect(LoginSchema.safeParse({ identifier: '', password: 'x' }).success).toBe(false);
    expect(LoginSchema.safeParse({ identifier: 'ravi', password: '' }).success).toBe(false);
  });
});
