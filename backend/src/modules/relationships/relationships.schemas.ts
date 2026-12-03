import { z } from 'zod';

// PRD §17.2. Symmetric + directed. No BIOLOGICAL spouse. Approval-gated canonical.
export const RelationshipType = z.enum(['PARENT_OF','FATHER_OF','MOTHER_OF','ADOPTIVE_PARENT_OF','STEP_PARENT_OF','GUARDIAN_OF','SPOUSE_OF','SIBLING_OF']);
export const RelationshipCategory = z.enum(['FULL_SIBLING','HALF_SIBLING','STEP_SIBLING','ADOPTIVE_SIBLING','LEGAL_MARRIAGE','DOMESTIC_PARTNERSHIP','PARTNERSHIP','BIOLOGICAL','ADOPTIVE','STEP','FOSTER','GUARDIAN','OTHER','UNKNOWN']);
export const SpouseStatus = z.enum(['CURRENT','ENDED','UNKNOWN']);
export const EndReason = z.enum(['DIVORCED','WIDOWED','ANNULLED','SEPARATED','OTHER','UNKNOWN']);

export const RelationshipSchema = z.object({
  fromPersonUuid: z.string().uuid(),
  toPersonUuid: z.string().uuid(),
  relationshipType: RelationshipType,
  relationshipCategory: RelationshipCategory.optional().default('UNKNOWN'),
  relationshipDetails: z.record(z.unknown()).optional(), // spouse/marriage etc; no BIOLOGICAL spouse (refined)
  validFrom: z.string().date().optional().nullable(),
  validTo: z.string().date().optional().nullable(),
}).refine((d) => d.fromPersonUuid !== d.toPersonUuid, { message: 'no self relationship' })
  .refine((d) => !(d.relationshipType === 'SPOUSE_OF' && d.relationshipCategory === 'BIOLOGICAL'), { message: 'no BIOLOGICAL spouse' });

// spouse-specific (multiple spouses always; not forced legal marriage)
export const SpouseSchema = z.object({
  fromPersonUuid: z.string().uuid(),
  spousePersonUuid: z.string().uuid(),
  relationshipCategory: z.enum(['LEGAL_MARRIAGE','DOMESTIC_PARTNERSHIP','PARTNERSHIP','OTHER','UNKNOWN']).optional().default('UNKNOWN'),
  marriageDate: z.string().optional().nullable(), datePrecision: z.string().optional(), marriageLocation: z.string().optional(),
  status: SpouseStatus.optional().default('UNKNOWN'), endDate: z.string().optional().nullable(), endReason: EndReason.optional(), notes: z.string().optional(),
}).refine((d) => d.fromPersonUuid !== d.spousePersonUuid, { message: 'no self spouse' });

export type RelationshipInput = z.infer<typeof RelationshipSchema>;
