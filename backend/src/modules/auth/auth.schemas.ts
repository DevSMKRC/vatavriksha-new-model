import { z } from 'zod';

// strong password: min length 12 (PRD §27); no max beyond safe bound
const password = z.string().min(12, 'Password must be at least 12 characters').max(256).regex(/[a-z]/, 'include lowercase').regex(/[A-Z]/, 'include uppercase').regex(/[0-9]/, 'include digit');
const email = z.string().email().max(254).transform((s) => s.toLowerCase());
const username = z.string().min(3).max(64).regex(/^[a-zA-Z0-9_.-]+$/, 'invalid username').transform((s) => s.toLowerCase());

export const RegisterSchema = z.object({
  fullName: z.string().min(1).max(200),
  email,
  username,
  password,
  confirmPassword: z.string(),
  mobileNumber: z.string().max(32).optional(),
  termsAccepted: z.literal(true, { errorMap: () => ({ message: 'Terms and privacy consent required' }) }),
}).refine((d) => d.password === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });

// user id OR email + password; no role assignment by public
export const LoginSchema = z.object({
  identifier: z.string().min(1).max(254), // username OR email
  password: z.string().min(1).max(256),
});

export const ForgotPasswordSchema = z.object({ email });

export const ResetPasswordSchema = z.object({ email, token: z.string().min(1), newPassword: password, confirmPassword: z.string() })
  .refine((d) => d.newPassword === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });

export const ChangePasswordSchema = z.object({ currentPassword: z.string().min(1).max(256), newPassword: password, confirmPassword: z.string() })
  .refine((d) => d.newPassword === d.confirmPassword, { message: 'Passwords do not match', path: ['confirmPassword'] });

export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
