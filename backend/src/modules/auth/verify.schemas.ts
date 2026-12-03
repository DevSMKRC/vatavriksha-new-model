import { z } from 'zod';
export const VerifyEmailSchema = z.object({ email: z.string().email().transform((s) => s.toLowerCase()), token: z.string().min(1), type: z.enum(['signup', 'email']).default('signup') });
