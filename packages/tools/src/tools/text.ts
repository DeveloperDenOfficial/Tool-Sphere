import { z } from 'zod';
import { defineTool, type ToolDefinition } from '../contract.js';

export const wordCounterTool = defineTool({
  canonicalId: 'text.word-counter',
  slug: 'word-character-counter',
  name: 'Word & Character Counter',
  shortDescription: 'Count words, characters, sentences, paragraphs, and reading time.',
  categorySlug: 'writing-text-publishing',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['word', 'character', 'counter', 'reading-time'],
  synonyms: ['letter count', 'word count'],
  inputSchema: z.object({ text: z.string() }),
  outputSchema: z.object({
    words: z.number().int().nonnegative(),
    characters: z.number().int().nonnegative(),
    charactersNoSpaces: z.number().int().nonnegative(),
    sentences: z.number().int().nonnegative(),
    paragraphs: z.number().int().nonnegative(),
    readingMinutes: z.number().nonnegative(),
  }),
  run({ text }) {
    const trimmed = text.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const sentences = trimmed ? trimmed.split(/[.!?]+/).filter((s) => s.trim().length > 0).length : 0;
    const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length : 0;
    return {
      words,
      characters: text.length,
      charactersNoSpaces: text.replace(/\s/g, '').length,
      sentences,
      paragraphs,
      readingMinutes: Number((words / 200).toFixed(2)),
    };
  },
});

export const caseConverterTool = defineTool({
  canonicalId: 'text.case-converter',
  slug: 'case-converter',
  name: 'Case Converter',
  shortDescription: 'Convert text between camelCase, snake_case, kebab-case, Title, and UPPER.',
  categorySlug: 'writing-text-publishing',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['case', 'camelCase', 'snake_case', 'kebab-case'],
  synonyms: ['text case', 'uppercase', 'lowercase'],
  inputSchema: z.object({
    text: z.string(),
    target: z.enum(['upper', 'lower', 'title', 'camel', 'snake', 'kebab']),
  }),
  outputSchema: z.object({ output: z.string() }),
  run({ text, target }) {
    const words = text
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .trim()
      .split(/[\s_-]+/)
      .filter(Boolean);

    switch (target) {
      case 'upper':
        return { output: text.toUpperCase() };
      case 'lower':
        return { output: text.toLowerCase() };
      case 'title':
        return { output: words.map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') };
      case 'camel':
        return {
          output: words
            .map((w, i) => (i === 0 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
            .join(''),
        };
      case 'snake':
        return { output: words.map((w) => w.toLowerCase()).join('_') };
      case 'kebab':
        return { output: words.map((w) => w.toLowerCase()).join('-') };
    }
  },
});

export const slugGeneratorTool: ToolDefinition = {
  canonicalId: 'text.slug-generator',
  slug: 'slug-generator',
  name: 'Slug Generator',
  shortDescription: 'Convert titles and phrases into clean, URL-safe ASCII slugs.',
  categorySlug: 'writing-text-publishing',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['slug', 'url', 'seo', 'permalink'],
  synonyms: ['url slugify'],
  inputSchema: z.object({ text: z.string(), separator: z.enum(['-', '_']).default('-') }),
  outputSchema: z.object({ slug: z.string() }),
  run({ text, separator }) {
    const slug = text
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, separator)
      .replace(new RegExp(`^${separator}+|${separator}+$`, 'g'), '');
    return { slug };
  },
};

export const markdownPreviewTool: ToolDefinition = {
  canonicalId: 'text.markdown-preview',
  slug: 'markdown-live-preview',
  name: 'Markdown Live Preview',
  shortDescription: 'Render Markdown headings, lists, links, and code blocks to sanitized HTML.',
  categorySlug: 'writing-text-publishing',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['markdown', 'preview', 'html'],
  synonyms: ['md viewer'],
  inputSchema: z.object({ markdown: z.string() }),
  outputSchema: z.object({ html: z.string() }),
  run({ markdown }) {
    const escaped = markdown
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const html = escaped
      .replace(/^### (.+)$/gm, '<h3>$1</h3>')
      .replace(/^## (.+)$/gm, '<h2>$1</h2>')
      .replace(/^# (.+)$/gm, '<h1>$1</h1>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>');
    return { html };
  },
};

export const TEXT_TOOLS = [
  wordCounterTool,
  caseConverterTool,
  slugGeneratorTool,
  markdownPreviewTool,
];
