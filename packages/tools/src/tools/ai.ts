import type { ToolMetadata } from '../contract.js';

export interface AiToolPromptSpec extends ToolMetadata {
  readonly creditCost: number;
  readonly systemInstruction: string;
}

export const AI_TOOLS: readonly AiToolPromptSpec[] = [
  {
    canonicalId: 'ai.summarizer',
    slug: 'ai-text-summarizer',
    name: 'AI Text Summarizer',
    shortDescription: 'Condense long articles, notes, or transcripts into clear bullet points.',
    categorySlug: 'ai-ml-automation',
    classification: 'AI_POWERED',
    executionMethod: 'AI',
    accessTier: 'FREE',
    version: '1.0.0',
    tags: ['ai', 'summarize', 'notes', 'tldr'],
    synonyms: ['article summarizer', 'tldr generator'],
    creditCost: 1,
    systemInstruction:
      'Summarize the user text concisely. Return JSON: {"summary": string, "keyPoints": string[]}.',
  },
  {
    canonicalId: 'ai.paraphraser',
    slug: 'ai-paraphraser',
    name: 'AI Paraphraser',
    shortDescription: 'Rewrite sentences clearly while preserving original meaning and intent.',
    categorySlug: 'ai-ml-automation',
    classification: 'AI_POWERED',
    executionMethod: 'AI',
    accessTier: 'FREE',
    version: '1.0.0',
    tags: ['ai', 'paraphrase', 'rewrite', 'writing'],
    synonyms: ['sentence rewriter'],
    creditCost: 1,
    systemInstruction:
      'Paraphrase the user text cleanly without adding hype or changing facts. Return JSON: {"rewritten": string}.',
  },
  {
    canonicalId: 'ai.grammar-fixer',
    slug: 'ai-grammar-fixer',
    name: 'AI Grammar & Clarity Fixer',
    shortDescription: 'Fix grammar, punctuation, and awkward phrasing with change notes.',
    categorySlug: 'ai-ml-automation',
    classification: 'AI_POWERED',
    executionMethod: 'AI',
    accessTier: 'FREE',
    version: '1.0.0',
    tags: ['ai', 'grammar', 'proofread', 'spelling'],
    synonyms: ['grammar checker'],
    creditCost: 1,
    systemInstruction:
      'Correct grammar, spelling, and clarity issues in the user text. Return JSON: {"corrected": string, "notes": string[]}.',
  },
  {
    canonicalId: 'ai.email-writer',
    slug: 'ai-email-writer',
    name: 'AI Professional Email Drafter',
    shortDescription: 'Turn brief bullet points into clear, concise professional emails.',
    categorySlug: 'ai-ml-automation',
    classification: 'AI_POWERED',
    executionMethod: 'AI',
    accessTier: 'FREE',
    version: '1.0.0',
    tags: ['ai', 'email', 'draft', 'productivity'],
    synonyms: ['email generator'],
    creditCost: 1,
    systemInstruction:
      'Draft a clear, concise professional email from the user prompt. Return JSON: {"subject": string, "body": string}.',
  },
  {
    canonicalId: 'ai.seo-meta-writer',
    slug: 'ai-seo-meta-writer',
    name: 'AI SEO Title & Meta Writer',
    shortDescription: 'Generate character-bounded SEO titles and meta descriptions from page copy.',
    categorySlug: 'ai-ml-automation',
    classification: 'AI_POWERED',
    executionMethod: 'AI',
    accessTier: 'FREE',
    version: '1.0.0',
    tags: ['ai', 'seo', 'meta', 'title'],
    synonyms: ['meta description generator'],
    creditCost: 1,
    systemInstruction:
      'Generate an SEO title (<= 60 chars) and meta description (<= 155 chars) from the user copy. Return JSON: {"title": string, "description": string}.',
  },
  {
    canonicalId: 'ai.code-explainer',
    slug: 'ai-code-explainer',
    name: 'AI Code Explainer',
    shortDescription: 'Explain unfamiliar code snippets and highlight potential edge-case bugs.',
    categorySlug: 'ai-ml-automation',
    classification: 'AI_POWERED',
    executionMethod: 'AI',
    accessTier: 'FREE',
    version: '1.0.0',
    tags: ['ai', 'code', 'explain', 'debug'],
    synonyms: ['code reviewer'],
    creditCost: 1,
    systemInstruction:
      'Explain what the code snippet does and list any potential bugs or edge cases. Return JSON: {"explanation": string, "risks": string[]}.',
  },
];

const AI_BY_SLUG = new Map<string, AiToolPromptSpec>(AI_TOOLS.map((t) => [t.slug, t]));

export function getAiToolBySlug(slug: string): AiToolPromptSpec | undefined {
  return AI_BY_SLUG.get(slug);
}
