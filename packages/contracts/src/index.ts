import { z } from 'zod';
import {
  EXECUTION_METHODS,
  PLAN_TIERS,
  TOOL_ACCESS_TIERS,
  TOOL_CLASSIFICATIONS,
  TOOL_STATUSES,
} from '@toolsphere/types';

export const ApiErrorEnvelopeSchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.record(z.string(), z.unknown()).optional(),
  correlationId: z.string(),
  retryable: z.boolean(),
});
export type ApiErrorEnvelope = z.infer<typeof ApiErrorEnvelopeSchema>;

export const RegisterRequestSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(12).max(128),
  displayName: z.string().trim().min(1).max(80),
  turnstileToken: z.string().optional(),
});
export type RegisterRequest = z.infer<typeof RegisterRequestSchema>;

export const LoginRequestSchema = z.object({
  email: z.string().email().max(254),
  password: z.string().min(1).max(128),
  turnstileToken: z.string().optional(),
});
export type LoginRequest = z.infer<typeof LoginRequestSchema>;

export const TotpVerifyRequestSchema = z.object({
  code: z.string().regex(/^\d{6}$/),
});
export type TotpVerifyRequest = z.infer<typeof TotpVerifyRequestSchema>;

export const ToolRegistrySummarySchema = z.object({
  id: z.string().uuid(),
  canonicalId: z.string().min(2).max(100),
  slug: z.string().min(2).max(120),
  name: z.string().min(2).max(120),
  shortDescription: z.string().min(10).max(240),
  classification: z.enum(TOOL_CLASSIFICATIONS),
  executionMethod: z.enum(EXECUTION_METHODS),
  accessTier: z.enum(TOOL_ACCESS_TIERS),
  status: z.enum(TOOL_STATUSES),
  version: z.string(),
  categorySlugs: z.array(z.string()),
  tags: z.array(z.string()),
});
export type ToolRegistrySummary = z.infer<typeof ToolRegistrySummarySchema>;

export const CategorySummarySchema = z.object({
  id: z.string().uuid(),
  slug: z.string(),
  name: z.string(),
  description: z.string(),
  liveToolCount: z.number().int().nonnegative(),
  isIndexable: z.boolean(),
});
export type CategorySummary = z.infer<typeof CategorySummarySchema>;

export const EntitlementSnapshotSchema = z.object({
  planTier: z.enum(PLAN_TIERS),
  workspaceId: z.string().uuid().nullable(),
  dailyServerRunsRemaining: z.number().int().nonnegative(),
  pdfMaxBytes: z.number().int().positive(),
  imageMaxBytes: z.number().int().positive(),
  adFree: z.boolean(),
});
export type EntitlementSnapshot = z.infer<typeof EntitlementSnapshotSchema>;

export const CronMaintenanceRequestSchema = z.object({
  tasks: z
    .array(z.enum(['cleanup_expired_guest_files', 'reconcile_credit_reservations']))
    .min(1),
});
export type CronMaintenanceRequest = z.infer<typeof CronMaintenanceRequestSchema>;
