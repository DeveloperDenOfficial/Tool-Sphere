export const PLAN_TIERS = ['GUEST', 'FREE', 'PRO', 'BUSINESS', 'ENTERPRISE'] as const;
export type PlanTier = (typeof PLAN_TIERS)[number];

export const EXECUTION_METHODS = [
  'BROWSER',
  'SERVER',
  'EXTERNAL_API',
  'AI',
  'WORKER',
] as const;
export type ExecutionMethod = (typeof EXECUTION_METHODS)[number];

export const TOOL_ACCESS_TIERS = ['FREE', 'PRO'] as const;
export type ToolAccessTier = (typeof TOOL_ACCESS_TIERS)[number];

export const TOOL_CLASSIFICATIONS = [
  'BUILT_IN',
  'API_POWERED',
  'AI_POWERED',
  'PROFESSIONAL',
] as const;
export type ToolClassification = (typeof TOOL_CLASSIFICATIONS)[number];

export const WORKSPACE_TYPES = ['PERSONAL', 'TEAM'] as const;
export type WorkspaceType = (typeof WORKSPACE_TYPES)[number];

export const WORKSPACE_ROLES = ['OWNER', 'ADMIN', 'MANAGER', 'MEMBER', 'VIEWER'] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const ACCOUNT_MODES = ['PERSONAL', 'PROFESSIONAL', 'BUSINESS'] as const;
export type AccountMode = (typeof ACCOUNT_MODES)[number];

export const ADMIN_ROLE_CODES = [
  'SUPER_ADMIN',
  'PLATFORM_ADMIN',
  'CONTENT_MANAGER',
  'TOOL_MANAGER',
  'BILLING_MANAGER',
  'SUPPORT',
  'ANALYST',
] as const;
export type AdminRoleCode = (typeof ADMIN_ROLE_CODES)[number];

export const PERMISSION_CODES = [
  'view',
  'create',
  'edit',
  'delete',
  'publish',
  'unpublish',
  'approve',
  'export',
  'configure',
] as const;
export type PermissionCode = (typeof PERMISSION_CODES)[number];

export const CREDIT_ENTRY_TYPES = [
  'RESERVE',
  'SETTLE',
  'RELEASE',
  'GRANT',
  'REFUND',
  'ADJUSTMENT',
  'EXPIRY',
] as const;
export type CreditEntryType = (typeof CREDIT_ENTRY_TYPES)[number];

export const TOOL_STATUSES = ['DRAFT', 'LIVE', 'DISABLED'] as const;
export type ToolStatus = (typeof TOOL_STATUSES)[number];

export const CATEGORY_MIN_LIVE_TOOLS = 5;

export interface PlanFileLimits {
  readonly pdfMaxBytes: number;
  readonly imageMaxBytes: number;
  readonly imageMaxMegapixels: number;
  readonly mobileMaxBytes: number;
}

const MB = 1024 * 1024;

export const PLAN_FILE_LIMITS: Record<'GUEST' | 'FREE' | 'PRO', PlanFileLimits> = {
  GUEST: {
    pdfMaxBytes: 25 * MB,
    imageMaxBytes: 15 * MB,
    imageMaxMegapixels: 25,
    mobileMaxBytes: 25 * MB,
  },
  FREE: {
    pdfMaxBytes: 25 * MB,
    imageMaxBytes: 15 * MB,
    imageMaxMegapixels: 25,
    mobileMaxBytes: 25 * MB,
  },
  PRO: {
    pdfMaxBytes: 100 * MB,
    imageMaxBytes: 50 * MB,
    imageMaxMegapixels: 64,
    mobileMaxBytes: 50 * MB,
  },
} as const;
