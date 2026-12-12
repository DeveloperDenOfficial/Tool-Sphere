import { z } from 'zod';

export function normalizeInternalPath(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '/';
  const withSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  if (withSlash.length > 1 && withSlash.endsWith('/')) {
    return withSlash.slice(0, -1);
  }
  return withSlash;
}

export function isSafeHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const SeoRouteConfigInputSchema = z.object({
  routePattern: z
    .string()
    .trim()
    .min(1)
    .max(255)
    .transform(normalizeInternalPath)
    .refine((v) => !v.includes('..') && !v.includes(' '), {
      message: 'Route pattern must be a valid path without spaces or traversal.',
    }),
  title: z.string().trim().max(160).optional().nullable(),
  description: z.string().trim().max(320).optional().nullable(),
  canonicalUrl: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .refine((v) => !v || isSafeHttpUrl(v), {
      message: 'Canonical URL must be an http(s) URL.',
    }),
  robotsDirective: z.string().trim().min(1).max(64).default('index, follow'),
  ogTitle: z.string().trim().max(160).optional().nullable(),
  ogDescription: z.string().trim().max(320).optional().nullable(),
  ogImageUrl: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .nullable()
    .refine((v) => !v || isSafeHttpUrl(v) || v.startsWith('/'), {
      message: 'OG image must be an http(s) URL or relative path.',
    }),
  schemaTemplate: z.string().trim().max(48).optional().nullable(),
  schemaJson: z.unknown().optional().nullable(),
  targetKeyword: z.string().trim().max(160).optional().nullable(),
  seoStatus: z.enum(['DRAFT', 'PUBLISHED']).default('PUBLISHED'),
  isIndexable: z.boolean().default(true),
});

export const SeoRedirectInputSchema = z
  .object({
    sourcePath: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .transform(normalizeInternalPath),
    destinationPath: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .refine((v) => v.startsWith('/') || isSafeHttpUrl(v), {
        message: 'Destination must be an internal path or http(s) URL.',
      }),
    statusCode: z.union([z.literal(301), z.literal(302)]).default(301),
    isActive: z.boolean().default(true),
  })
  .refine((v) => v.sourcePath !== v.destinationPath, {
    message: 'Source and destination paths cannot be identical.',
  });

export const SeoKeywordInputSchema = z.object({
  keyword: z.string().trim().min(1).max(200),
  targetRoute: z
    .string()
    .trim()
    .max(255)
    .default('/')
    .transform(normalizeInternalPath),
  groupName: z.string().trim().max(100).optional().nullable(),
  isPrimary: z.boolean().default(false),
  searchVolume: z.number().int().min(0).max(100_000_000).optional().nullable(),
  competition: z.string().trim().max(32).optional().nullable(),
  currentPosition: z.number().min(0).max(200).optional().nullable(),
});

export const SeoEntityOverrideInputSchema = z.object({
  entityType: z.enum(['TOOL', 'CATEGORY']),
  entityId: z.string().trim().min(1).max(128),
  isIndexable: z.boolean().default(true),
  customTitle: z.string().trim().max(160).optional().nullable(),
  customDescription: z.string().trim().max(320).optional().nullable(),
  reason: z.string().trim().max(300).optional().nullable(),
});

export const SeoTechnicalInputSchema = z.object({
  robotsExtra: z.string().max(10_000).optional(),
  llmsTxt: z.string().max(40_000).optional(),
});

export const SeoPublishingPauseSchema = z.object({
  paused: z.boolean(),
});

export const SeoIntegrationConnectSchema = z.object({
  provider: z.enum(['GSC', 'BING', 'GA4', 'INDEXNOW', 'DATAFORSEO', 'AI_VISIBILITY']),
  displayName: z.string().trim().max(100).optional(),
  propertyKey: z.string().trim().max(255).optional().nullable(),
  credentialSecret: z.string().trim().max(4000).optional().nullable(),
});

export const SeoInspectUrlSchema = z.object({
  url: z.string().trim().min(1).max(500).refine(isSafeHttpUrl, {
    message: 'Inspect URL must be a valid http(s) URL.',
  }),
});

export const SeoSitemapSubmitSchema = z.object({
  provider: z.enum(['GSC', 'BING']),
  sitemapUrl: z.string().trim().min(1).max(500).refine(isSafeHttpUrl, {
    message: 'Sitemap URL must be a valid http(s) URL.',
  }),
});

export const SeoIndexNowSubmitSchema = z.object({
  urls: z
    .array(z.string().trim().min(1).max(500).refine(isSafeHttpUrl))
    .min(1)
    .max(100),
});

export const SeoDataForSeoResearchSchema = z.object({
  keywords: z.array(z.string().trim().min(1).max(200)).min(1).max(25),
  saveToTracker: z.boolean().default(false),
  targetRoute: z.string().trim().max(255).default('/').transform(normalizeInternalPath),
});

export type SeoRouteConfigInput = z.infer<typeof SeoRouteConfigInputSchema>;
export type SeoRedirectInput = z.infer<typeof SeoRedirectInputSchema>;
export type SeoKeywordInput = z.infer<typeof SeoKeywordInputSchema>;
export type SeoEntityOverrideInput = z.infer<typeof SeoEntityOverrideInputSchema>;
export type SeoTechnicalInput = z.infer<typeof SeoTechnicalInputSchema>;
export type SeoIntegrationConnectInput = z.infer<typeof SeoIntegrationConnectSchema>;
