import { CATEGORY_MIN_LIVE_TOOLS } from '@toolsphere/types';
import type { CategorySeed, ToolMetadata } from './contract.js';
import { AI_TOOLS } from './tools/ai.js';
import { CALCULATOR_TOOLS } from './tools/calculators.js';
import { CONVERTER_TOOLS } from './tools/converters.js';
import { DEVELOPER_TOOLS } from './tools/developer.js';
import { IMAGE_TOOLS } from './tools/image.js';
import { PDF_TOOLS } from './tools/pdf.js';
import { PRODUCTIVITY_TOOLS } from './tools/productivity.js';
import { SEO_TOOLS } from './tools/seo.js';
import { TEXT_TOOLS } from './tools/text.js';

export const LAUNCH_CATEGORIES: readonly CategorySeed[] = [
  {
    slug: 'developer-programming',
    name: 'Developer & Programming',
    description: 'JSON, JWT, Base64, Regex, hashing, timestamps, and diff utilities.',
    sortOrder: 1,
    minToolsToShow: CATEGORY_MIN_LIVE_TOOLS,
  },
  {
    slug: 'pdf-document',
    name: 'PDF & Document',
    description: 'Merge, split, compress, rotate, and convert PDFs directly in your browser.',
    sortOrder: 2,
    minToolsToShow: CATEGORY_MIN_LIVE_TOOLS,
  },
  {
    slug: 'image-photography',
    name: 'Image & Photography',
    description: 'Compress, resize, crop, convert formats, and strip EXIF metadata locally.',
    sortOrder: 3,
    minToolsToShow: CATEGORY_MIN_LIVE_TOOLS,
  },
  {
    slug: 'writing-text-publishing',
    name: 'Writing, Text & Publishing',
    description: 'Word counting, case conversion, slug generation, and Markdown preview.',
    sortOrder: 4,
    minToolsToShow: CATEGORY_MIN_LIVE_TOOLS,
  },
  {
    slug: 'math-science-engineering',
    name: 'Math, Science & Engineering',
    description: 'Percentage, Loan/EMI, unit, and color conversion calculators.',
    sortOrder: 5,
    minToolsToShow: CATEGORY_MIN_LIVE_TOOLS,
  },
  {
    slug: 'seo-search',
    name: 'SEO & Search',
    description: 'SERP snippet preview, meta tags, robots.txt/sitemap validation, and UTM links.',
    sortOrder: 6,
    minToolsToShow: CATEGORY_MIN_LIVE_TOOLS,
  },
  {
    slug: 'personal-productivity',
    name: 'Personal Productivity',
    description: 'Cryptographic password generator and SVG QR code generator.',
    sortOrder: 7,
    minToolsToShow: CATEGORY_MIN_LIVE_TOOLS,
  },
  {
    slug: 'ai-ml-automation',
    name: 'AI Writing & Assistants',
    description: 'Credit-metered AI summarization, rewriting, grammar, email, and code explanation.',
    sortOrder: 8,
    minToolsToShow: CATEGORY_MIN_LIVE_TOOLS,
  },
];

export const LAUNCH_TOOLS: readonly ToolMetadata[] = [
  ...PDF_TOOLS,
  ...IMAGE_TOOLS,
  ...DEVELOPER_TOOLS,
  ...CONVERTER_TOOLS,
  ...TEXT_TOOLS,
  ...CALCULATOR_TOOLS,
  ...SEO_TOOLS,
  ...PRODUCTIVITY_TOOLS,
  ...AI_TOOLS,
];

const BY_SLUG = new Map<string, ToolMetadata>(LAUNCH_TOOLS.map((t) => [t.slug, t]));
const BY_CANONICAL_ID = new Map<string, ToolMetadata>(LAUNCH_TOOLS.map((t) => [t.canonicalId, t]));

export function toToolMetadata(tool: ToolMetadata): ToolMetadata {
  return {
    canonicalId: tool.canonicalId,
    slug: tool.slug,
    name: tool.name,
    shortDescription: tool.shortDescription,
    categorySlug: tool.categorySlug,
    classification: tool.classification,
    executionMethod: tool.executionMethod,
    accessTier: tool.accessTier,
    version: tool.version,
    tags: tool.tags,
    synonyms: tool.synonyms,
  };
}

export const LAUNCH_TOOL_METADATA: readonly ToolMetadata[] = LAUNCH_TOOLS.map(toToolMetadata);

export function getToolBySlug(slug: string): ToolMetadata | undefined {
  return BY_SLUG.get(slug);
}

export function getToolMetadataBySlug(slug: string): ToolMetadata | undefined {
  const found = BY_SLUG.get(slug);
  return found ? toToolMetadata(found) : undefined;
}

export function getToolByCanonicalId(canonicalId: string): ToolMetadata | undefined {
  return BY_CANONICAL_ID.get(canonicalId);
}
