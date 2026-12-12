import QRCode from 'qrcode';
import { z } from 'zod';
import { defineTool, type AnyToolDefinition } from '../contract.js';

export const passwordGeneratorTool = defineTool({
  canonicalId: 'prod.password-generator',
  slug: 'secure-password-generator',
  name: 'Secure Password Generator',
  shortDescription: 'Generate high-entropy passwords locally using Web Crypto CSPRNG.',
  categorySlug: 'personal-productivity',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['password', 'security', 'csprng', 'generator'],
  synonyms: ['random password'],
  inputSchema: z.object({
    length: z.number().int().min(8).max(128).default(20),
    symbols: z.boolean().default(true),
  }),
  outputSchema: z.object({ password: z.string() }),
  run({ length, symbols }) {
    const charset =
      'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789' +
      (symbols ? '!@#$%^&*()-_=+[]{}' : '');
    const random = new Uint32Array(length);
    globalThis.crypto.getRandomValues(random);
    let password = '';
    for (let i = 0; i < length; i++) {
      password += charset[(random[i] ?? 0) % charset.length] ?? '';
    }
    return { password };
  },
});

export const qrGeneratorTool = defineTool({
  canonicalId: 'prod.qr-generator',
  slug: 'qr-code-generator',
  name: 'QR Code Generator',
  shortDescription: 'Generate crisp SVG QR codes for URLs, text, or Wi-Fi credentials.',
  categorySlug: 'personal-productivity',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['qr', 'barcode', 'svg'],
  synonyms: ['qr maker'],
  inputSchema: z.object({
    content: z.string().min(1).max(2048),
    margin: z.number().int().min(0).max(10).default(2),
  }),
  outputSchema: z.object({ svg: z.string() }),
  async run({ content, margin }) {
    const svg = await QRCode.toString(content, { type: 'svg', margin });
    return { svg };
  },
});

export const PRODUCTIVITY_TOOLS: readonly AnyToolDefinition[] = [
  passwordGeneratorTool,
  qrGeneratorTool,
];
