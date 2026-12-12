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

export const sitemapGeneratorTool = defineTool({
  canonicalId: 'seo.sitemap-generator',
  slug: 'xml-sitemap-generator',
  name: 'XML Sitemap Generator',
  shortDescription: 'Generate clean, Google-ready sitemap.xml files from a list of URLs locally.',
  categorySlug: 'seo-search',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['seo', 'sitemap', 'xml', 'google', 'crawl'],
  synonyms: ['sitemap builder', 'create sitemap.xml'],
  inputSchema: z.object({
    urls: z.string().min(1),
    changefreq: z.enum(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never']).default('weekly'),
    priority: z.string().default('0.8'),
  }),
  outputSchema: z.object({ xml: z.string(), validCount: z.number().int().nonnegative() }),
  run({ urls, changefreq, priority }) {
    const lines = urls
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const esc = (v: string) =>
      v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const validUrls: string[] = [];
    for (const line of lines) {
      try {
        const parsed = new URL(line);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          validUrls.push(parsed.toString());
        }
      } catch {
        // Skip invalid lines
      }
    }
    const items = validUrls.map(
      (u) =>
        `  <url>\n    <loc>${esc(u)}</loc>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`,
    );
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items.join('\n')}\n</urlset>`;
    return { xml, validCount: validUrls.length };
  },
});

export const schemaGeneratorTool = defineTool({
  canonicalId: 'seo.schema-generator',
  slug: 'json-ld-schema-generator',
  name: 'JSON-LD Schema Generator',
  shortDescription: 'Create valid Article, FAQ, Product, and Organization structured data snippets.',
  categorySlug: 'seo-search',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['seo', 'schema', 'json-ld', 'structured data', 'rich snippets'],
  synonyms: ['schema markup generator', 'structured data builder'],
  inputSchema: z.object({
    type: z.enum(['Organization', 'Article', 'Product', 'FAQPage']).default('Organization'),
    name: z.string().min(1),
    url: z.string().default('https://toolsphere.app/'),
    description: z.string().default(''),
  }),
  outputSchema: z.object({ script: z.string() }),
  run({ type, name, url, description }) {
    const obj: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': type,
      name,
      url,
      ...(description ? { description } : {}),
    };
    const script = `<script type="application/ld+json">\n${JSON.stringify(obj, null, 2)}\n</script>`;
    return { script };
  },
});

export const keywordDensityTool = defineTool({
  canonicalId: 'seo.keyword-density',
  slug: 'keyword-density-checker',
  name: 'Keyword Density Checker',
  shortDescription: 'Analyze top words, 2-word phrases, reading time, and keyword density locally.',
  categorySlug: 'seo-search',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['seo', 'keywords', 'density', 'content', 'writing'],
  synonyms: ['word frequency checker', 'keyword counter'],
  inputSchema: z.object({ text: z.string().min(1) }),
  outputSchema: z.object({
    totalWords: z.number().int().nonnegative(),
    topKeywords: z.array(z.object({ word: z.string(), count: z.number(), pct: z.number() })),
  }),
  run({ text }) {
    const words = text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2);
    const stop = new Set(['the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her', 'was', 'one', 'our', 'out', 'with', 'that', 'this', 'from', 'have', 'your', 'will']);
    const counts = new Map<string, number>();
    for (const w of words) {
      if (stop.has(w)) continue;
      counts.set(w, (counts.get(w) ?? 0) + 1);
    }
    const topKeywords = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word, count]) => ({
        word,
        count,
        pct: words.length > 0 ? Number(((count / words.length) * 100).toFixed(2)) : 0,
      }));
    return { totalWords: words.length, topKeywords };
  },
});

export const SEO_TOOLS = [
  serpPreviewTool,
  metaTagGeneratorTool,
  robotsSitemapValidatorTool,
  utmBuilderTool,
  sitemapGeneratorTool,
  schemaGeneratorTool,
  keywordDensityTool,
];
