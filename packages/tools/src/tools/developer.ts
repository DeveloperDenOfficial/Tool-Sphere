import { z } from 'zod';
import { defineTool, type ToolDefinition } from '../contract.js';

export const jsonFormatterTool: ToolDefinition = {
  canonicalId: 'dev.json-formatter',
  slug: 'json-formatter',
  name: 'JSON Formatter & Validator',
  shortDescription: 'Format, minify, and validate JSON syntax locally in your browser.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['json', 'format', 'validate', 'minify'],
  synonyms: ['json beautifier', 'json lint', 'json parser'],
  inputSchema: z.object({
    raw: z.string().min(1),
    mode: z.enum(['format', 'minify']).default('format'),
    indent: z.number().int().min(2).max(8).default(2),
  }),
  outputSchema: z.object({
    valid: z.boolean(),
    output: z.string(),
    byteLength: z.number().int().nonnegative(),
  }),
  run({ raw, mode, indent }) {
    const parsed: unknown = JSON.parse(raw);
    const output = mode === 'minify' ? JSON.stringify(parsed) : JSON.stringify(parsed, null, indent);
    return { valid: true, output, byteLength: new TextEncoder().encode(output).byteLength };
  },
};

export const base64Tool: ToolDefinition = {
  canonicalId: 'dev.base64',
  slug: 'base64-encode-decode',
  name: 'Base64 Encode & Decode',
  shortDescription: 'Encode UTF-8 text to Base64 or decode Base64 strings safely.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['base64', 'encode', 'decode'],
  synonyms: ['btoa', 'atob', 'base64 converter'],
  inputSchema: z.object({
    text: z.string(),
    action: z.enum(['encode', 'decode']),
  }),
  outputSchema: z.object({ output: z.string() }),
  run({ text, action }) {
    if (action === 'encode') {
      const bytes = new TextEncoder().encode(text);
      let bin = '';
      for (const b of bytes) bin += String.fromCharCode(b);
      return { output: btoa(bin) };
    }
    const bin = atob(text.trim());
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return { output: new TextDecoder().decode(bytes) };
  },
};

export const urlEncodeTool: ToolDefinition = {
  canonicalId: 'dev.url-encode',
  slug: 'url-encode-decode',
  name: 'URL Encode & Decode',
  shortDescription: 'Percent-encode or decode URLs and query parameters.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['url', 'encode', 'decode', 'uri'],
  synonyms: ['percent encoding', 'encodeURIComponent'],
  inputSchema: z.object({ text: z.string(), action: z.enum(['encode', 'decode']) }),
  outputSchema: z.object({ output: z.string() }),
  run({ text, action }) {
    return { output: action === 'encode' ? encodeURIComponent(text) : decodeURIComponent(text) };
  },
};

function md5Hex(input: string): string {
  // Compact RFC 1321 MD5 for browser + Node parity
  const bytes = new TextEncoder().encode(input);
  const len = bytes.length;
  const words: number[] = [];
  for (let i = 0; i < len; i++) words[i >> 2] = (words[i >> 2] ?? 0) | ((bytes[i] ?? 0) << ((i % 4) * 8));
  words[len >> 2] = (words[len >> 2] ?? 0) | (0x80 << ((len % 4) * 8));
  const paddedLen = (((len + 8) >> 6) + 1) * 16;
  while (words.length < paddedLen) words.push(0);
  words[paddedLen - 2] = (len * 8) >>> 0;
  words[paddedLen - 1] = Math.floor((len * 8) / 0x100000000);

  let [a, b, c, d] = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  const s = [
    7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
  ];
  const k = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 0x100000000));

  for (let i = 0; i < words.length; i += 16) {
    let [aa, bb, cc, dd] = [a, b, c, d];
    for (let j = 0; j < 64; j++) {
      let f = 0;
      let g = 0;
      if (j < 16) { f = (bb & cc) | (~bb & dd); g = j; }
      else if (j < 32) { f = (dd & bb) | (~dd & cc); g = (5 * j + 1) % 16; }
      else if (j < 48) { f = bb ^ cc ^ dd; g = (3 * j + 5) % 16; }
      else { f = cc ^ (bb | ~dd); g = (7 * j) % 16; }
      const temp = dd;
      dd = cc;
      cc = bb;
      const sum = (aa + f + (k[j] ?? 0) + (words[i + g] ?? 0)) >>> 0;
      const shift = s[j] ?? 0;
      bb = (bb + ((sum << shift) | (sum >>> (32 - shift)))) >>> 0;
      aa = temp;
    }
    a = (a + aa) >>> 0;
    b = (b + bb) >>> 0;
    c = (c + cc) >>> 0;
    d = (d + dd) >>> 0;
  }

  return [a, b, c, d]
    .map((n) => [0, 8, 16, 24].map((sh) => ((n >>> sh) & 0xff).toString(16).padStart(2, '0')).join(''))
    .join('');
}

export const hashGeneratorTool: ToolDefinition = {
  canonicalId: 'dev.hash-generator',
  slug: 'hash-generator',
  name: 'Hash Generator (MD5 / SHA)',
  shortDescription: 'Compute MD5, SHA-1, SHA-256, and SHA-512 digests using Web Crypto.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['hash', 'md5', 'sha256', 'sha512', 'checksum'],
  synonyms: ['digest', 'sha1', 'crypto hash'],
  inputSchema: z.object({
    text: z.string(),
    algorithm: z.enum(['MD5', 'SHA-1', 'SHA-256', 'SHA-512']).default('SHA-256'),
  }),
  outputSchema: z.object({ hex: z.string(), algorithm: z.string() }),
  async run({ text, algorithm }) {
    if (algorithm === 'MD5') {
      return { algorithm, hex: md5Hex(text) };
    }
    const digest = await globalThis.crypto.subtle.digest(algorithm, new TextEncoder().encode(text));
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return { algorithm, hex };
  },
};

export const jwtDecoderTool: ToolDefinition = {
  canonicalId: 'dev.jwt-decoder',
  slug: 'jwt-decoder',
  name: 'JWT Decoder',
  shortDescription: 'Inspect JWT header and payload claims locally without sending tokens.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['jwt', 'token', 'decode', 'auth'],
  synonyms: ['json web token', 'jwt inspector'],
  inputSchema: z.object({ token: z.string().min(5) }),
  outputSchema: z.object({
    header: z.record(z.unknown()),
    payload: z.record(z.unknown()),
    signature: z.string(),
  }),
  run({ token }) {
    const parts = token.trim().split('.');
    if (parts.length !== 3) throw new Error('JWT must contain 3 dot-separated segments.');
    const decodePart = (part: string) => {
      const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
      return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)))) as Record<
        string,
        unknown
      >;
    };
    return {
      header: decodePart(parts[0] ?? ''),
      payload: decodePart(parts[1] ?? ''),
      signature: parts[2] ?? '',
    };
  },
};

export const regexTesterTool = defineTool({
  canonicalId: 'dev.regex-tester',
  slug: 'regex-tester',
  name: 'Regex Tester',
  shortDescription: 'Test regular expressions with flags and inspect captured match groups.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['regex', 'regexp', 'pattern', 'match'],
  synonyms: ['regular expression tester'],
  inputSchema: z.object({
    pattern: z.string().min(1),
    flags: z.string().default('g'),
    text: z.string(),
  }),
  outputSchema: z.object({
    matchCount: z.number().int().nonnegative(),
    matches: z.array(z.object({ match: z.string(), index: z.number().int(), groups: z.array(z.string().nullable()) })),
  }),
  run({ pattern, flags, text }) {
    const safeFlags = flags.includes('g') ? flags : `${flags}g`;
    const re = new RegExp(pattern, safeFlags);
    const matches: Array<{ match: string; index: number; groups: Array<string | null> }> = [];
    for (const m of text.matchAll(re)) {
      matches.push({
        match: m[0] ?? '',
        index: m.index ?? 0,
        groups: m.slice(1).map((g) => g ?? null),
      });
      if (matches.length >= 500) break;
    }
    return { matchCount: matches.length, matches };
  },
});

export const uuidGeneratorTool: ToolDefinition = {
  canonicalId: 'dev.uuid-generator',
  slug: 'uuid-generator',
  name: 'UUID Generator',
  shortDescription: 'Generate cryptographically random v4 UUIDs in bulk.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['uuid', 'guid', 'v4', 'random'],
  synonyms: ['guid generator'],
  inputSchema: z.object({ count: z.number().int().min(1).max(100).default(5) }),
  outputSchema: z.object({ uuids: z.array(z.string()) }),
  run({ count }) {
    return { uuids: Array.from({ length: count }, () => globalThis.crypto.randomUUID()) };
  },
};

export const timestampConverterTool: ToolDefinition = {
  canonicalId: 'dev.timestamp-converter',
  slug: 'timestamp-converter',
  name: 'Timestamp Converter',
  shortDescription: 'Convert Unix epoch seconds/milliseconds to ISO 8601 UTC and vice versa.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['timestamp', 'epoch', 'unix', 'iso8601', 'date'],
  synonyms: ['unix time converter'],
  inputSchema: z.object({ value: z.string().min(1) }),
  outputSchema: z.object({
    isoUtc: z.string(),
    epochSeconds: z.number().int(),
    epochMs: z.number().int(),
  }),
  run({ value }) {
    const trimmed = value.trim();
    const num = Number(trimmed);
    const date = /^\d+$/.test(trimmed)
      ? new Date(trimmed.length <= 10 ? num * 1000 : num)
      : new Date(trimmed);
    if (Number.isNaN(date.getTime())) throw new Error('Invalid timestamp or date string.');
    return {
      isoUtc: date.toISOString(),
      epochSeconds: Math.floor(date.getTime() / 1000),
      epochMs: date.getTime(),
    };
  },
};

export const cronExplainerTool: ToolDefinition = {
  canonicalId: 'dev.cron-explainer',
  slug: 'cron-explainer',
  name: 'Cron Expression Explainer',
  shortDescription: 'Decode 5-field cron expressions into plain English schedules.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['cron', 'schedule', 'crontab'],
  synonyms: ['crontab guru', 'cron parser'],
  inputSchema: z.object({ expression: z.string().min(5) }),
  outputSchema: z.object({ valid: z.boolean(), summary: z.string(), fields: z.array(z.string()) }),
  run({ expression }) {
    const fields = expression.trim().split(/\s+/);
    if (fields.length !== 5) throw new Error('Cron expression must have exactly 5 space-separated fields.');
    const [min, hour, dom, month, dow] = fields as [string, string, string, string, string];
    const summary = `Minute: ${min}, Hour: ${hour}, Day of month: ${dom}, Month: ${month}, Day of week: ${dow}`;
    return { valid: true, summary, fields };
  },
};

export const textDiffTool = defineTool({
  canonicalId: 'dev.text-diff',
  slug: 'text-diff-checker',
  name: 'Text Diff Checker',
  shortDescription: 'Compare two text blocks line by line and highlight additions or removals.',
  categorySlug: 'developer-programming',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['diff', 'compare', 'text'],
  synonyms: ['diff checker', 'compare text'],
  inputSchema: z.object({ original: z.string(), modified: z.string() }),
  outputSchema: z.object({
    changes: z.array(z.object({ type: z.enum(['same', 'added', 'removed']), line: z.string() })),
  }),
  run({ original, modified }) {
    const a = original.split(/\r?\n/);
    const b = modified.split(/\r?\n/);
    const max = Math.max(a.length, b.length);
    const changes: Array<{ type: 'same' | 'added' | 'removed'; line: string }> = [];
    for (let i = 0; i < max; i++) {
      const left = a[i];
      const right = b[i];
      if (left === right && left !== undefined) {
        changes.push({ type: 'same', line: left });
      } else {
        if (left !== undefined) changes.push({ type: 'removed', line: left });
        if (right !== undefined) changes.push({ type: 'added', line: right });
      }
    }
    return { changes };
  },
});

export const DEVELOPER_TOOLS = [
  jsonFormatterTool,
  base64Tool,
  urlEncodeTool,
  hashGeneratorTool,
  jwtDecoderTool,
  regexTesterTool,
  uuidGeneratorTool,
  timestampConverterTool,
  cronExplainerTool,
  textDiffTool,
];
