import { z } from 'zod';

// Member fields follow PRD + schema; no invented fields. Names split NOT universal first/middle/last.
export const PersonNameSchema = z.object({
  originalName: z.string().min(1).max(300),
  givenName: z.string().max(150).optional(),
  middleName: z.string().max(150).optional(),
  familyName: z.string().max(150).optional(),
  normalizedName: z.string().max(300).optional(),
  languageCode: z.string().max(16).optional(),
  scriptCode: z.string().max(16).optional(),
  phoneticCode: z.string().max(300).optional(),
  nameType: z.string().max(40).optional(),
  isPrimary: z.boolean().optional(),
});

export const PersonSchema = z.object({
  displayName: z.string().min(1).max(300).optional(),
  genderCode: z.string().max(40).optional(),
  dateOfBirth: z.string().date().optional().nullable(),
  dobPrecision: z.string().max(20).optional(),
  dateOfDeath: z.string().date().optional().nullable(),
  dodPrecision: z.string().max(20).optional(),
  email: z.string().email().optional().nullable(),     // access-controlled; not in messaging
  phone: z.string().max(32).optional().nullable(),     // TEXT; access-controlled
  notes: z.string().max(4000).optional(),
  familyGroupId: z.number().int().optional().nullable(), // resource-level scope
  primaryName: PersonNameSchema.optional(),
  // master data (Gothra etc) handled via person_masterdata_mapping; no invented fields
});

export type PersonInput = z.infer<typeof PersonSchema>;
