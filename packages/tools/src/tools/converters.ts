import { z } from 'zod';
import { defineTool } from '../contract.js';

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i] ?? '';
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export const csvJsonTool = defineTool({
  canonicalId: 'dev.csv-json',
  slug: 'csv-json-converter',
  name: 'CSV ↔ JSON Converter',
  shortDescription: 'Convert RFC 4180 CSV tables to JSON arrays or JSON arrays back to CSV.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['csv', 'json', 'convert', 'table'],
  synonyms: ['csv to json', 'json to csv'],
  inputSchema: z.object({
    raw: z.string().min(1),
    direction: z.enum(['csv-to-json', 'json-to-csv']).default('csv-to-json'),
  }),
  outputSchema: z.object({ output: z.string(), rowCount: z.number().int().nonnegative() }),
  run({ raw, direction }) {
    if (direction === 'csv-to-json') {
      const lines = raw.trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) throw new Error('CSV needs at least a header row and one data row.');
      const headers = parseCsvLine(lines[0] ?? '');
      const rows = lines.slice(1).map((line) => {
        const vals = parseCsvLine(line);
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => {
          obj[h.trim()] = vals[idx] ?? '';
        });
        return obj;
      });
      return { output: JSON.stringify(rows, null, 2), rowCount: rows.length };
    }

    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0 || typeof parsed[0] !== 'object' || parsed[0] === null) {
      throw new Error('JSON must be a non-empty array of objects.');
    }
    const headers = Object.keys(parsed[0] as Record<string, unknown>);
    const escapeCell = (v: unknown) => {
      const s = v === null || v === undefined ? '' : String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const csvLines = [
      headers.map(escapeCell).join(','),
      ...parsed.map((row) =>
        headers.map((h) => escapeCell((row as Record<string, unknown>)[h])).join(','),
      ),
    ];
    return { output: csvLines.join('\n'), rowCount: parsed.length };
  },
});

export const yamlJsonTool = defineTool({
  canonicalId: 'dev.yaml-json',
  slug: 'yaml-json-converter',
  name: 'YAML ↔ JSON Converter',
  shortDescription: 'Convert JSON objects to clean YAML or flat/nested YAML key-values to JSON.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['yaml', 'json', 'config'],
  synonyms: ['json to yaml', 'yaml to json'],
  inputSchema: z.object({
    raw: z.string().min(1),
    direction: z.enum(['json-to-yaml', 'yaml-to-json']).default('json-to-yaml'),
  }),
  outputSchema: z.object({ output: z.string() }),
  run({ raw, direction }) {
    if (direction === 'json-to-yaml') {
      const toYaml = (val: unknown, indent = 0): string => {
        const pad = '  '.repeat(indent);
        if (val === null || val === undefined) return 'null';
        if (typeof val === 'string') return /[:#\n]/.test(val) ? JSON.stringify(val) : val;
        if (typeof val === 'number' || typeof val === 'boolean') return String(val);
        if (Array.isArray(val)) {
          if (val.length === 0) return '[]';
          return val
            .map((item) =>
              typeof item === 'object' && item !== null
                ? `${pad}- ${toYaml(item, indent + 1).trimStart()}`
                : `${pad}- ${toYaml(item, indent + 1)}`,
            )
            .join('\n');
        }
        const entries = Object.entries(val as Record<string, unknown>);
        if (entries.length === 0) return '{}';
        return entries
          .map(([k, v]) =>
            typeof v === 'object' && v !== null
              ? `${pad}${k}:\n${toYaml(v, indent + 1)}`
              : `${pad}${k}: ${toYaml(v, indent + 1)}`,
          )
          .join('\n');
      };
      return { output: toYaml(JSON.parse(raw)) };
    }

    const lines = raw.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'));
    const root: Record<string, unknown> = {};
    for (const line of lines) {
      const idx = line.indexOf(':');
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim();
      const valRaw = line.slice(idx + 1).trim();
      if (valRaw === 'true') root[key] = true;
      else if (valRaw === 'false') root[key] = false;
      else if (valRaw !== '' && !Number.isNaN(Number(valRaw))) root[key] = Number(valRaw);
      else root[key] = valRaw.replace(/^["']|["']$/g, '');
    }
    return { output: JSON.stringify(root, null, 2) };
  },
});

export const xmlFormatterTool = defineTool({
  canonicalId: 'dev.xml-formatter',
  slug: 'xml-formatter',
  name: 'XML Formatter & Validator',
  shortDescription: 'Pretty-print XML documents and check basic tag nesting balance.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['xml', 'format', 'sitemap'],
  synonyms: ['xml beautifier'],
  inputSchema: z.object({ xml: z.string().min(1) }),
  outputSchema: z.object({ output: z.string(), balanced: z.boolean() }),
  run({ xml }) {
    const tokens = xml.replace(/>\s*</g, '><').replace(/</g, '\n<').trim().split('\n').filter(Boolean);
    let depth = 0;
    const formatted: string[] = [];
    for (const token of tokens) {
      const isClosing = /^<\/[^>]+>/.test(token);
      const isSelfClosing = /\/>$/.test(token) || /^<\?/.test(token) || /^<!/.test(token);
      const isInlinePair = /^<[^/][^>]*>.*<\/[^>]+>$/.test(token);
      if (isClosing) depth = Math.max(0, depth - 1);
      formatted.push(`${'  '.repeat(depth)}${token}`);
      if (!isClosing && !isSelfClosing && !isInlinePair && /^<[^/!]/.test(token)) depth++;
    }
    return { output: formatted.join('\n'), balanced: depth === 0 };
  },
});

export const sqlFormatterTool = defineTool({
  canonicalId: 'dev.sql-formatter',
  slug: 'sql-formatter',
  name: 'SQL Formatter',
  shortDescription: 'Format SQL queries with clean uppercase keywords and clause line breaks.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['sql', 'postgres', 'format', 'query'],
  synonyms: ['sql beautifier'],
  inputSchema: z.object({ sql: z.string().min(1) }),
  outputSchema: z.object({ output: z.string() }),
  run({ sql }) {
    const keywords = [
      'SELECT', 'FROM', 'WHERE', 'INNER JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'JOIN',
      'ON', 'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'INSERT INTO',
      'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'AND', 'OR',
    ];
    let formatted = sql.replace(/\s+/g, ' ').trim();
    for (const kw of keywords) {
      const re = new RegExp(`\\b${kw}\\b`, 'gi');
      const prefix = ['AND', 'OR', 'ON'].includes(kw) ? '\n  ' : '\n';
      formatted = formatted.replace(re, `${prefix}${kw}`);
    }
    return { output: formatted.trim() };
  },
});

export const htmlMarkdownTool = defineTool({
  canonicalId: 'dev.html-markdown',
  slug: 'html-markdown-converter',
  name: 'HTML → Markdown Converter',
  shortDescription: 'Convert clean HTML headings, links, bold, italic, and code into Markdown.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['html', 'markdown', 'convert'],
  synonyms: ['html to md'],
  inputSchema: z.object({ html: z.string().min(1) }),
  outputSchema: z.object({ markdown: z.string() }),
  run({ html }) {
    const md = html
      .replace(/<h1[^>]*>(.*?)<\/h1>/gis, '# $1\n\n')
      .replace(/<h2[^>]*>(.*?)<\/h2>/gis, '## $1\n\n')
      .replace(/<h3[^>]*>(.*?)<\/h3>/gis, '### $1\n\n')
      .replace(/<(strong|b)[^>]*>(.*?)<\/\1>/gis, '**$2**')
      .replace(/<(em|i)[^>]*>(.*?)<\/\1>/gis, '*$2*')
      .replace(/<code[^>]*>(.*?)<\/code>/gis, '`$1`')
      .replace(/<a[^>]*href=["']([^"']+)["'][^>]*>(.*?)<\/a>/gis, '[$2]($1)')
      .replace(/<li[^>]*>(.*?)<\/li>/gis, '- $1\n')
      .replace(/<\/?p[^>]*>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    return { markdown: md };
  },
});

export const chmodCalculatorTool = defineTool({
  canonicalId: 'dev.chmod-calculator',
  slug: 'chmod-calculator',
  name: 'Unix chmod Calculator',
  shortDescription: 'Convert Unix file permissions between octal (e.g. 755) and symbolic (rwxr-xr-x).',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['chmod', 'unix', 'linux', 'permissions'],
  synonyms: ['file permissions calculator'],
  inputSchema: z.object({ octal: z.string().regex(/^[0-7]{3}$/) }),
  outputSchema: z.object({ octal: z.string(), symbolic: z.string(), command: z.string() }),
  run({ octal }) {
    const map = ['---', '--x', '-w-', '-wx', 'r--', 'r-x', 'rw-', 'rwx'];
    const symbolic = octal
      .split('')
      .map((d) => map[Number(d)] ?? '---')
      .join('');
    return { octal, symbolic, command: `chmod ${octal} <file>` };
  },
});

export const CONVERTER_TOOLS = [
  csvJsonTool,
  yamlJsonTool,
  xmlFormatterTool,
  sqlFormatterTool,
  htmlMarkdownTool,
  chmodCalculatorTool,
];
