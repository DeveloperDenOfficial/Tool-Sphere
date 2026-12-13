import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import {
  assertImageWithinLimits,
  base64Tool,
  caseConverterTool,
  chmodCalculatorTool,
  colorConverterTool,
  compressPdfTool,
  cronExplainerTool,
  csvJsonTool,
  hashGeneratorTool,
  htmlMarkdownTool,
  jsonFormatterTool,
  jwtDecoderTool,
  LAUNCH_TOOLS,
  loanEmiCalculatorTool,
  mergePdfTool,
  pageNumbersPdfTool,
  passwordGeneratorTool,
  percentageCalculatorTool,
  qrGeneratorTool,
  regexTesterTool,
  robotsSitemapValidatorTool,
  rotateReorderPdfTool,
  serpPreviewTool,
  slugGeneratorTool,
  splitPdfTool,
  sqlFormatterTool,
  stripPdfMetadataTool,
  textDiffTool,
  timestampConverterTool,
  unitConverterTool,
  urlEncodeTool,
  utmBuilderTool,
  uuidGeneratorTool,
  watermarkPdfTool,
  wordCounterTool,
  xmlFormatterTool,
  yamlJsonTool,
} from '../index.js';

describe('Launch Tool Catalog integrity', () => {
  it('registers all 59 tools with unique canonicalIds and slugs', () => {
    expect(LAUNCH_TOOLS.length).toBe(59);
    const ids = new Set(LAUNCH_TOOLS.map((t) => t.canonicalId));
    const slugs = new Set(LAUNCH_TOOLS.map((t) => t.slug));
    expect(ids.size).toBe(59);
    expect(slugs.size).toBe(59);
  });
});

describe('Developer tools', () => {
  it('formats and minifies JSON', async () => {
    const res = await jsonFormatterTool.run({ raw: '{"b":1,"a":2}', mode: 'format', indent: 2 });
    expect(res.valid).toBe(true);
    expect(res.output).toContain('\n  "b": 1');
  });

  it('encodes/decodes Base64 and URL', async () => {
    const b64 = await base64Tool.run({ text: 'Tool Sphere ✓', action: 'encode' });
    const decoded = await base64Tool.run({ text: b64.output, action: 'decode' });
    expect(decoded.output).toBe('Tool Sphere ✓');

    const urlEnc = await urlEncodeTool.run({ text: 'a=1&b=hello world', action: 'encode' });
    expect(urlEnc.output).toBe('a%3D1%26b%3Dhello%20world');
  });

  it('computes MD5 and SHA-256 hashes', async () => {
    const md5 = await hashGeneratorTool.run({ text: 'abc', algorithm: 'MD5' });
    expect(md5.hex).toBe('900150983cd24fb0d6963f7d28e17f72');
    const sha = await hashGeneratorTool.run({ text: 'abc', algorithm: 'SHA-256' });
    expect(sha.hex).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('decodes JWT, tests regex, generates UUIDs, timestamps, cron, and diff', async () => {
    const jwt = await jwtDecoderTool.run({
      token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyXzEifQ.sig',
    });
    expect(jwt.payload.sub).toBe('user_1');

    const regex = await regexTesterTool.run({ pattern: '(\\d+)', flags: 'g', text: 'a12 b34' });
    expect(regex.matchCount).toBe(2);

    const uuids = await uuidGeneratorTool.run({ count: 3 });
    expect(uuids.uuids).toHaveLength(3);

    const ts = await timestampConverterTool.run({ value: '1700000000' });
    expect(ts.isoUtc).toBe('2023-11-14T22:13:20.000Z');

    const cron = await cronExplainerTool.run({ expression: '*/5 * * * *' });
    expect(cron.valid).toBe(true);

    const diff = await textDiffTool.run({ original: 'a\nb', modified: 'a\nc' });
    expect(diff.changes.some((c) => c.type === 'removed' && c.line === 'b')).toBe(true);
  });
});

describe('Text, Calculator, SEO & Productivity tools', () => {
  it('runs text, calculator, SEO, and productivity runners accurately', async () => {
    const wc = await wordCounterTool.run({ text: 'Hello world. Second sentence!' });
    expect(wc.words).toBe(4);

    const cc = await caseConverterTool.run({ text: 'helloWorldTest', target: 'kebab' });
    expect(cc.output).toBe('hello-world-test');

    const slug = await slugGeneratorTool.run({ text: 'Café & Résumé 2026!', separator: '-' });
    expect(slug.slug).toBe('cafe-resume-2026');

    const pct = await percentageCalculatorTool.run({ mode: 'percent_of', a: 15, b: 200 });
    expect(pct.result).toBe(30);

    const emi = await loanEmiCalculatorTool.run({ principal: 100000, annualRatePercent: 12, months: 12 });
    expect(emi.monthlyEmi).toBeCloseTo(8884.88, 1);

    const unit = await unitConverterTool.run({ value: 1, from: 'km', to: 'm' });
    expect(unit.result).toBe(1000);

    const color = await colorConverterTool.run({ hex: '#E5461E' });
    expect(color.rgb).toBe('rgb(229, 70, 30)');

    const serp = await serpPreviewTool.run({ title: 'Tool Sphere', description: 'Precision tools', url: 'https://toolsphere.app/' });
    expect(serp.titleTruncated).toBe(false);

    const robots = await robotsSitemapValidatorTool.run({ kind: 'robots', content: 'User-agent: *\nDisallow: /admin' });
    expect(robots.valid).toBe(true);

    const utm = await utmBuilderTool.run({
      url: 'https://toolsphere.app',
      source: 'newsletter',
      medium: 'email',
      campaign: 'launch',
    });
    expect(utm.url).toContain('utm_campaign=launch');

    const pw = await passwordGeneratorTool.run({ length: 24, symbols: true });
    expect(pw.password).toHaveLength(24);

    const qr = await qrGeneratorTool.run({ content: 'https://toolsphere.app', margin: 2 });
    expect(qr.svg).toContain('<svg');
  });
});

describe('PDF & Image tools', () => {
  it('merges, splits, compresses, and rotates real PDF documents via pdf-lib', async () => {
    const doc1 = await PDFDocument.create();
    doc1.addPage([200, 200]);
    const pdf1 = await doc1.save();

    const doc2 = await PDFDocument.create();
    doc2.addPage([200, 200]);
    doc2.addPage([200, 200]);
    const pdf2 = await doc2.save();

    const merged = await mergePdfTool.run({ files: [pdf1, pdf2] });
    expect(merged.pageCount).toBe(3);

    const split = await splitPdfTool.run({ file: merged.pdf, pageIndices: [0, 2] });
    expect(split.pageCount).toBe(2);

    const compressed = await compressPdfTool.run({ file: merged.pdf });
    expect(compressed.outputBytes).toBeGreaterThan(0);

    const rotated = await rotateReorderPdfTool.run({
      file: merged.pdf,
      order: [2, 0],
      rotateDegrees: '90',
    });
    expect(rotated.pageCount).toBe(2);

    const largeDoc = await PDFDocument.create();
    for (let i = 0; i < 120; i++) largeDoc.addPage([100, 100]);
    const largePdf = await largeDoc.save();
    const rotatedAll = await rotateReorderPdfTool.run({
      file: largePdf,
      rotateDegrees: '90',
    });
    expect(rotatedAll.pageCount).toBe(120);
  });

  it('enforces Free vs Pro image byte and megapixel limits', () => {
    expect(() =>
      assertImageWithinLimits({ byteLength: 20 * 1024 * 1024, width: 1000, height: 1000, tier: 'FREE' }),
    ).toThrow();
    expect(() =>
      assertImageWithinLimits({ byteLength: 20 * 1024 * 1024, width: 1000, height: 1000, tier: 'PRO' }),
    ).not.toThrow();
    expect(() =>
      assertImageWithinLimits({
        byteLength: 20 * 1024 * 1024,
        width: 1000,
        height: 1000,
        tier: 'FREE',
        maxBytesOverride: 25 * 1024 * 1024,
      }),
    ).not.toThrow();
    expect(() =>
      assertImageWithinLimits({
        byteLength: 12 * 1024 * 1024,
        width: 1000,
        height: 1000,
        tier: 'PRO',
        maxBytesOverride: 10 * 1024 * 1024,
      }),
    ).toThrow();
  });

  it('watermarks, numbers, and strips metadata from real PDFs', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([300, 400]);
    doc.setTitle('Confidential Draft');
    doc.setAuthor('Alice');
    const bytes = await doc.save();

    const wm = await watermarkPdfTool.run({ file: bytes, text: 'DRAFT', opacity: 0.25 });
    expect(wm.pageCount).toBe(1);

    const num = await pageNumbersPdfTool.run({ file: bytes });
    expect(num.pageCount).toBe(1);

    const cleaned = await stripPdfMetadataTool.run({ file: bytes });
    expect(cleaned.previousTitle).toBe('Confidential Draft');
    expect(cleaned.previousAuthor).toBe('Alice');
  });
});

describe('Batch 2B Data & Developer Converters', () => {
  it('runs CSV/JSON, YAML/JSON, XML, SQL, HTML->MD, and chmod tools', async () => {
    const csv = await csvJsonTool.run({ raw: 'name,role\nAlice,Admin', direction: 'csv-to-json' });
    expect(csv.rowCount).toBe(1);
    expect(csv.output).toContain('"Alice"');

    const yaml = await yamlJsonTool.run({ raw: '{"port":4000,"ssl":true}', direction: 'json-to-yaml' });
    expect(yaml.output).toContain('port: 4000');

    const xml = await xmlFormatterTool.run({ xml: '<urlset><url><loc>https://toolsphere.app</loc></url></urlset>' });
    expect(xml.balanced).toBe(true);

    const sql = await sqlFormatterTool.run({ sql: 'select id, name from users where active = true' });
    expect(sql.output).toContain('SELECT');

    const md = await htmlMarkdownTool.run({ html: '<h1>Title</h1><p>Hello <strong>World</strong></p>' });
    expect(md.markdown).toContain('# Title');
    expect(md.markdown).toContain('**World**');

    const chmod = await chmodCalculatorTool.run({ octal: '755' });
    expect(chmod.symbolic).toBe('rwxr-xr-x');
  });
});
