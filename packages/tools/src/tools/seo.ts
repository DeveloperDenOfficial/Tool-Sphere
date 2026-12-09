import { z } from 'zod';
import { defineTool, type ToolDefinition } from '../contract.js';

export const serpPreviewTool: ToolDefinition = {
  canonicalId: 'seo.serp-preview',
  slug: 'serp-snippet-preview',
  name: 'SERP Snippet Preview',
  shortDescription: 'Check Google title and meta description length and truncation.',
  categorySlug: 'seo-search',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['seo', 'serp', 'title', 'meta'],
  synonyms: ['google snippet preview'],
  inputSchema: z.object({
    title: z.string(),
    description: z.string(),
    url: z.string().default('https://toolsphere.app/'),
  }),
  outputSchema: z.object({
    titleLength: z.number().int().nonnegative(),
    titleTruncated: z.boolean(),
    descriptionLength: z.number().int().nonnegative(),
    descriptionTruncated: z.boolean(),
  }),
  run({ title, description }) {
    return {
      titleLength: title.length,
      titleTruncated: title.length > 60,
      descriptionLength: description.length,
      descriptionTruncated: description.length > 160,
    };
  },
};

export const metaTagGeneratorTool: ToolDefinition = {
  canonicalId: 'seo.meta-tag-generator',
  slug: 'meta-tag-generator',
  name: 'Meta Tag Generator',
  shortDescription: 'Generate standard HTML meta, Open Graph, and canonical tags.',
  categorySlug: 'seo-search',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['seo', 'meta', 'open-graph', 'html'],
  synonyms: ['og tag generator'],
  inputSchema: z.object({
    title: z.string().min(1),
    description: z.string().min(1),
    canonicalUrl: z.string().url().optional(),
    robots: z.string().default('index, follow'),
  }),
  outputSchema: z.object({ html: z.string() }),
  run({ title, description, canonicalUrl, robots }) {
    const esc = (v: string) => v.replace(/"/g, '&quot;');
    const lines = [
      `<title>${esc(title)}</title>`,
      `<meta name="description" content="${esc(description)}" />`,
      `<meta name="robots" content="${esc(robots)}" />`,
      `<meta property="og:title" content="${esc(title)}" />`,
      `<meta property="og:description" content="${esc(description)}" />`,
    ];
    if (canonicalUrl) lines.push(`<link rel="canonical" href="${esc(canonicalUrl)}" />`);
    return { html: lines.join('\n') };
  },
};

export const robotsSitemapValidatorTool = defineTool({
  canonicalId: 'seo.robots-sitemap-validator',
  slug: 'robots-sitemap-validator',
  name: 'robots.txt & Sitemap Validator',
  shortDescription: 'Validate robots.txt crawl directives and XML sitemap structure.',
  categorySlug: 'seo-search',
  classification: 'BUILT_IN',
  executionMethod: 'SERVER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['seo', 'robots.txt', 'sitemap', 'xml'],
  synonyms: ['sitemap checker', 'robots validator'],
  inputSchema: z.object({
    kind: z.enum(['robots', 'sitemap']),
    content: z.string().min(1),
  }),
  outputSchema: z.object({
    valid: z.boolean(),
    issues: z.array(z.string()),
    summary: z.string(),
  }),
  run({ kind, content }) {
    const issues: string[] = [];
    if (kind === 'robots') {
      const lines = content.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
      const hasUserAgent = lines.some((l) => /^user-agent:/i.test(l));
      if (!hasUserAgent) issues.push('Missing User-agent directive.');
      return {
        valid: issues.length === 0,
        issues,
        summary: `Parsed ${lines.length} active directive lines.`,
      };
    }
    const hasUrlset = /<urlset[\s>]/i.test(content) || /<sitemapindex[\s>]/i.test(content);
    if (!hasUrlset) issues.push('Missing <urlset> or <sitemapindex> root element.');
    const locMatches = content.match(/<loc>[^<]+<\/loc>/gi) ?? [];
    if (locMatches.length === 0) issues.push('No <loc> entries found.');
    return {
      valid: issues.length === 0,
      issues,
      summary: `Found ${locMatches.length} <loc> entries.`,
    };
  },
});

export const utmBuilderTool: ToolDefinition = {
  canonicalId: 'seo.utm-builder',
  slug: 'utm-link-builder',
  name: 'UTM Link Builder',
  shortDescription: 'Build clean campaign-tracked URLs with UTM parameters.',
  categorySlug: 'seo-search',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['seo', 'utm', 'analytics', 'campaign'],
  synonyms: ['campaign url builder'],
  inputSchema: z.object({
    url: z.string().url(),
    source: z.string().min(1),
    medium: z.string().min(1),
    campaign: z.string().min(1),
    term: z.string().optional(),
    content: z.string().optional(),
  }),
  outputSchema: z.object({ url: z.string().url() }),
  run({ url, source, medium, campaign, term, content }) {
    const parsed = new URL(url);
    parsed.searchParams.set('utm_source', source);
    parsed.searchParams.set('utm_medium', medium);
    parsed.searchParams.set('utm_campaign', campaign);
    if (term) parsed.searchParams.set('utm_term', term);
    if (content) parsed.searchParams.set('utm_content', content);
    return { url: parsed.toString() };
  },
};

export const SEO_TOOLS = [
  serpPreviewTool,
  metaTagGeneratorTool,
  robotsSitemapValidatorTool,
  utmBuilderTool,
];
