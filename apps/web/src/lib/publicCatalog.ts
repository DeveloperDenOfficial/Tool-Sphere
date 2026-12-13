import {
  LAUNCH_CATEGORIES,
  LAUNCH_TOOL_METADATA,
  type CategorySeed,
  type ToolMetadata,
} from '@toolsphere/tools';
import type { ExecutionMethod, ToolAccessTier, ToolClassification } from '@toolsphere/types';

export interface PublicPlatformVariables {
  readonly siteName: string;
  readonly supportEmail: string;
  readonly maintenanceMode: boolean;
  readonly maintenanceMessage: string;
  readonly allowRegistrations: boolean;
  readonly announcementEnabled: boolean;
  readonly announcementText: string;
  readonly freeMaxUploadMb: number;
  readonly proMaxUploadMb: number;
  readonly defaultFreeDailyRuns: number;
  readonly enableAiTools: boolean;
  readonly enablePdfTools: boolean;
  readonly enableImageTools: boolean;
  readonly enablePricingPage: boolean;
}

export interface PublicRedirectRule {
  readonly fromPath: string;
  readonly toPath: string;
  readonly statusCode: number;
}

export interface PublicSeoConfig {
  readonly siteTitleDefault: string;
  readonly titleTemplate: string;
  readonly metaDescription: string;
  readonly canonicalDomain: string;
  readonly ogImageUrl: string;
  readonly twitterHandle: string;
  readonly googleSiteVerification: string;
  readonly bingSiteVerification: string;
  readonly robotsAllowIndexing: boolean;
  readonly robotsExtraDisallow: string;
  readonly enableStructuredData: boolean;
}

export interface PublicBrandingConfig {
  readonly brandName: string;
  readonly tagline: string;
  readonly logoMarkText: string;
  readonly logoUrl: string;
  readonly logoLightUrl?: string;
  readonly logoDarkUrl?: string;
  readonly faviconUrl: string;
  readonly accentHex: string;
  readonly footerNote: string;
  readonly showPricingLink: boolean;
  readonly showDashboardLink: boolean;
  readonly headerLogoHeightPx?: number;
  readonly hideBrandTextWhenLogoActive?: boolean;
}

export const DEFAULT_PUBLIC_BRANDING: PublicBrandingConfig = {
  brandName: 'Tool Sphere',
  tagline: 'Precision Online Utilities',
  logoMarkText: 'TS',
  logoUrl: '',
  faviconUrl: '',
  accentHex: '#0071e7',
  footerNote: 'Private, browser-first tools built for speed and clarity.',
  showPricingLink: true,
  showDashboardLink: true,
};

export interface PublicAnnouncement {
  readonly id: string;
  readonly text: string;
  readonly linkUrl: string | null;
  readonly linkLabel: string | null;
  readonly type: string;
  readonly targetAudience?: 'ALL' | 'GUESTS' | 'SIGNED_IN';
  readonly isDismissible: boolean;
}

export interface PublicLanguagePackMeta {
  readonly code: string;
  readonly name: string;
  readonly nativeName: string;
  readonly direction: 'ltr' | 'rtl';
  readonly isDefault?: boolean;
}

export interface PublicLanguagesConfig {
  readonly defaultLocale: string;
  readonly enabledLocales: readonly string[];
  readonly allowUserSwitch: boolean;
  readonly packs?: readonly PublicLanguagePackMeta[];
}

export const DEFAULT_PUBLIC_LANGUAGES: PublicLanguagesConfig = {
  defaultLocale: 'en',
  enabledLocales: ['en', 'es', 'fr', 'de', 'hi'],
  allowUserSwitch: true,
};

export interface PublicRuntimeConfig {
  readonly variables: PublicPlatformVariables;
  readonly seo: PublicSeoConfig;
  readonly branding: PublicBrandingConfig;
  readonly languages: PublicLanguagesConfig;
  readonly announcements: readonly PublicAnnouncement[];
  readonly redirects: readonly PublicRedirectRule[];
}

export const DEFAULT_PUBLIC_SEO: PublicSeoConfig = {
  siteTitleDefault: 'Tool Sphere — Precision Online Utilities',
  titleTemplate: '%s · Tool Sphere',
  metaDescription:
    'Fast, private, browser-first developer, PDF, image, text, calculator, and SEO utilities.',
  canonicalDomain: 'https://toolsphere.app',
  ogImageUrl: '',
  twitterHandle: '@toolsphere',
  googleSiteVerification: '',
  bingSiteVerification: '',
  robotsAllowIndexing: true,
  robotsExtraDisallow: '/dashboard\n/auth\n/api/',
  enableStructuredData: true,
};

export interface PublicCmsPage {
  readonly slug: string;
  readonly title: string;
  readonly bodyMd: string;
  readonly updatedAt: string;
}

export const DEFAULT_PUBLIC_VARIABLES: PublicPlatformVariables = {
  siteName: 'Tool Sphere',
  supportEmail: 'support@toolsphere.app',
  maintenanceMode: false,
  maintenanceMessage: 'We are performing brief maintenance. Back shortly.',
  allowRegistrations: true,
  announcementEnabled: false,
  announcementText: '',
  freeMaxUploadMb: 25,
  proMaxUploadMb: 100,
  defaultFreeDailyRuns: 50,
  enableAiTools: true,
  enablePdfTools: true,
  enableImageTools: true,
  enablePricingPage: true,
};

export function getServerApiBase(): string {
  const upstream = process.env.API_UPSTREAM_URL?.trim();
  if (upstream) {
    return upstream.endsWith('/api/v1') ? upstream : `${upstream.replace(/\/$/, '')}/api/v1`;
  }
  const pub = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (pub && pub.startsWith('http')) {
    return pub.endsWith('/api/v1') ? pub : `${pub.replace(/\/$/, '')}/api/v1`;
  }
  return 'http://localhost:4000/api/v1';
}

interface ToolSeoOverride {
  readonly metaTitle?: string;
  readonly metaDescription?: string;
  readonly noIndex?: boolean;
}

export type PublicToolMetadata = ToolMetadata & {
  readonly seoJson?: ToolSeoOverride;
};

interface ApiToolRow {
  canonicalId: string;
  slug: string;
  name: string;
  shortDescription: string;
  classification: ToolClassification;
  executionMethod: ExecutionMethod;
  accessTier: ToolAccessTier;
  version: string;
  tags: string[];
  synonyms: string[];
  seoJson?: ToolSeoOverride;
  categories?: Array<{ category: { slug: string } }>;
}

interface ApiCategoryRow {
  slug: string;
  name: string;
  description: string;
}

export async function fetchLiveCatalog(): Promise<{
  readonly tools: readonly PublicToolMetadata[];
  readonly categories: readonly CategorySeed[];
}> {
  const base = getServerApiBase();
  try {
    const [toolsRes, catsRes] = await Promise.all([
      fetch(`${base}/registry/tools`, { cache: 'no-store', signal: AbortSignal.timeout(3000) }),
      fetch(`${base}/registry/categories`, { cache: 'no-store', signal: AbortSignal.timeout(3000) }),
    ]);

    if (!toolsRes.ok || !catsRes.ok) {
      return { tools: LAUNCH_TOOL_METADATA, categories: LAUNCH_CATEGORIES };
    }

    const toolsJson = (await toolsRes.json()) as { tools?: ApiToolRow[] };
    const catsJson = (await catsRes.json()) as { categories?: ApiCategoryRow[] };

    if (!Array.isArray(toolsJson.tools) || toolsJson.tools.length === 0) {
      return { tools: LAUNCH_TOOL_METADATA, categories: LAUNCH_CATEGORIES };
    }

    const staticBySlug = new Map(LAUNCH_TOOL_METADATA.map((t) => [t.slug, t]));
    const liveTools: PublicToolMetadata[] = toolsJson.tools.map((row) => {
      const fallback = staticBySlug.get(row.slug);
      return {
        canonicalId: row.canonicalId,
        slug: row.slug,
        name: row.name,
        shortDescription: row.shortDescription,
        categorySlug: row.categories?.[0]?.category.slug ?? fallback?.categorySlug ?? 'developer-programming',
        classification: row.classification,
        executionMethod: row.executionMethod,
        accessTier: row.accessTier,
        version: row.version,
        tags: row.tags ?? fallback?.tags ?? [],
        synonyms: row.synonyms ?? fallback?.synonyms ?? [],
        ...(row.seoJson ? { seoJson: row.seoJson } : {}),
      };
    });

    const staticCatBySlug = new Map(LAUNCH_CATEGORIES.map((c) => [c.slug, c]));
    const liveCategories: CategorySeed[] = Array.isArray(catsJson.categories) && catsJson.categories.length > 0
      ? catsJson.categories.map((c, idx) => {
          const fallback = staticCatBySlug.get(c.slug);
          return {
            slug: c.slug,
            name: c.name,
            description: c.description,
            sortOrder: fallback?.sortOrder ?? idx + 1,
            minToolsToShow: fallback?.minToolsToShow ?? 1,
          };
        })
      : [...LAUNCH_CATEGORIES];

    return { tools: liveTools, categories: liveCategories };
  } catch {
    return { tools: LAUNCH_TOOL_METADATA, categories: LAUNCH_CATEGORIES };
  }
}

export async function fetchRuntimeConfig(): Promise<PublicRuntimeConfig> {
  const base = getServerApiBase();
  try {
    const res = await fetch(`${base}/registry/runtime`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) {
      return {
        variables: DEFAULT_PUBLIC_VARIABLES,
        seo: DEFAULT_PUBLIC_SEO,
        branding: DEFAULT_PUBLIC_BRANDING,
        languages: DEFAULT_PUBLIC_LANGUAGES,
        announcements: [],
        redirects: [],
      };
    }
    const data = (await res.json()) as {
      variables?: Partial<PublicPlatformVariables>;
      seo?: Partial<PublicSeoConfig>;
      branding?: Partial<PublicBrandingConfig>;
      languages?: Partial<PublicLanguagesConfig>;
      announcements?: PublicAnnouncement[];
      redirects?: PublicRedirectRule[];
    };
    return {
      variables: { ...DEFAULT_PUBLIC_VARIABLES, ...(data.variables ?? {}) },
      seo: { ...DEFAULT_PUBLIC_SEO, ...(data.seo ?? {}) },
      branding: { ...DEFAULT_PUBLIC_BRANDING, ...(data.branding ?? {}) },
      languages: { ...DEFAULT_PUBLIC_LANGUAGES, ...(data.languages ?? {}) },
      announcements: Array.isArray(data.announcements) ? data.announcements : [],
      redirects: Array.isArray(data.redirects) ? data.redirects : [],
    };
  } catch {
    return {
      variables: DEFAULT_PUBLIC_VARIABLES,
      seo: DEFAULT_PUBLIC_SEO,
      branding: DEFAULT_PUBLIC_BRANDING,
      languages: DEFAULT_PUBLIC_LANGUAGES,
      announcements: [],
      redirects: [],
    };
  }
}

export async function fetchPublishedCmsPage(slug: string): Promise<PublicCmsPage | null> {
  const base = getServerApiBase();
  try {
    const res = await fetch(`${base}/registry/cms/${encodeURIComponent(slug)}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { page?: PublicCmsPage };
    return data.page ?? null;
  } catch {
    return null;
  }
}
