import { degrees, PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { z } from 'zod';
import { defineTool } from '../contract.js';

const BytesSchema = z.custom<Uint8Array>((v) => v instanceof Uint8Array);

export const mergePdfTool = defineTool({
  canonicalId: 'pdf.merge',
  slug: 'merge-pdf',
  name: 'Merge PDF',
  shortDescription: 'Combine multiple PDF documents in order locally in your browser.',
  categorySlug: 'pdf-document',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['pdf', 'merge', 'combine'],
  synonyms: ['join pdf'],
  inputSchema: z.object({ files: z.array(BytesSchema).min(2).max(50) }),
  outputSchema: z.object({ pdf: BytesSchema, pageCount: z.number().int().positive() }),
  async run({ files }) {
    const merged = await PDFDocument.create();
    for (const bytes of files) {
      const doc = await PDFDocument.load(bytes);
      const copied = await merged.copyPages(doc, doc.getPageIndices());
      for (const page of copied) merged.addPage(page);
    }
    const pdf = await merged.save();
    return { pdf, pageCount: merged.getPageCount() };
  },
});

export const splitPdfTool = defineTool({
  canonicalId: 'pdf.split',
  slug: 'split-pdf',
  name: 'Split PDF',
  shortDescription: 'Extract specific page indices from a PDF into a new document.',
  categorySlug: 'pdf-document',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['pdf', 'split', 'extract'],
  synonyms: ['extract pdf pages'],
  inputSchema: z.object({
    file: BytesSchema,
    pageIndices: z.array(z.number().int().nonnegative()).min(1),
  }),
  outputSchema: z.object({ pdf: BytesSchema, pageCount: z.number().int().positive() }),
  async run({ file, pageIndices }) {
    const src = await PDFDocument.load(file);
    const out = await PDFDocument.create();
    const total = src.getPageCount();
    const validIndices = pageIndices.filter((i) => i >= 0 && i < total);
    if (validIndices.length === 0) throw new Error('No valid page indices specified.');
    const copied = await out.copyPages(src, validIndices);
    for (const page of copied) out.addPage(page);
    return { pdf: await out.save(), pageCount: out.getPageCount() };
  },
});

export const compressPdfTool = defineTool({
  canonicalId: 'pdf.compress',
  slug: 'compress-pdf',
  name: 'Compress PDF',
  shortDescription: 'Re-serialize PDF with object streams to reduce structural overhead.',
  categorySlug: 'pdf-document',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['pdf', 'compress', 'optimize'],
  synonyms: ['reduce pdf size'],
  inputSchema: z.object({ file: BytesSchema }),
  outputSchema: z.object({ pdf: BytesSchema, originalBytes: z.number(), outputBytes: z.number() }),
  async run({ file }) {
    const doc = await PDFDocument.load(file);
    const pdf = await doc.save({ useObjectStreams: true });
    return { pdf, originalBytes: file.byteLength, outputBytes: pdf.byteLength };
  },
});

export const rotateReorderPdfTool = defineTool({
  canonicalId: 'pdf.rotate-reorder',
  slug: 'rotate-reorder-pdf',
  name: 'Rotate & Reorder PDF Pages',
  shortDescription: 'Rotate pages by 90/180/270 degrees and reorder pages cleanly.',
  categorySlug: 'pdf-document',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['pdf', 'rotate', 'reorder'],
  synonyms: ['turn pdf pages'],
  inputSchema: z.object({
    file: BytesSchema,
    order: z.array(z.number().int().nonnegative()).min(1).optional(),
    rotateDegrees: z.enum(['0', '90', '180', '270']).default('90'),
  }),
  outputSchema: z.object({ pdf: BytesSchema, pageCount: z.number().int().positive() }),
  async run({ file, order, rotateDegrees }) {
    const src = await PDFDocument.load(file);
    const out = await PDFDocument.create();
    const total = src.getPageCount();
    const valid =
      order && order.length > 0
        ? order.filter((i) => i >= 0 && i < total)
        : src.getPageIndices();
    if (valid.length === 0) throw new Error('No valid page indices specified.');
    const copied = await out.copyPages(src, valid);
    const deg = Number(rotateDegrees);
    for (const page of copied) {
      if (deg !== 0) page.setRotation(degrees((page.getRotation().angle + deg) % 360));
      out.addPage(page);
    }
    return { pdf: await out.save(), pageCount: out.getPageCount() };
  },
});

export const imagesToPdfTool = defineTool({
  canonicalId: 'pdf.images-to-pdf',
  slug: 'images-to-pdf',
  name: 'Images to PDF',
  shortDescription: 'Convert PNG and JPEG images into a multi-page PDF document.',
  categorySlug: 'pdf-document',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['pdf', 'images', 'png', 'jpg'],
  synonyms: ['jpg to pdf', 'png to pdf'],
  inputSchema: z.object({
    images: z
      .array(
        z.object({
          bytes: BytesSchema,
          mime: z.enum(['image/png', 'image/jpeg']),
        }),
      )
      .min(1),
  }),
  outputSchema: z.object({ pdf: BytesSchema, pageCount: z.number().int().positive() }),
  async run({ images }) {
    const doc = await PDFDocument.create();
    for (const item of images) {
      const embedded =
        item.mime === 'image/png' ? await doc.embedPng(item.bytes) : await doc.embedJpg(item.bytes);
      const page = doc.addPage([embedded.width, embedded.height]);
      page.drawImage(embedded, { x: 0, y: 0, width: embedded.width, height: embedded.height });
    }
    return { pdf: await doc.save(), pageCount: doc.getPageCount() };
  },
});

export const watermarkPdfTool = defineTool({
  canonicalId: 'pdf.watermark',
  slug: 'watermark-pdf',
  name: 'Add Watermark to PDF',
  shortDescription: 'Stamp a diagonal text watermark across every page locally.',
  categorySlug: 'pdf-document',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['pdf', 'watermark', 'stamp'],
  synonyms: ['pdf stamp'],
  inputSchema: z.object({
    file: BytesSchema,
    text: z.string().min(1).max(60),
    opacity: z.number().min(0.05).max(0.8).default(0.22),
  }),
  outputSchema: z.object({ pdf: BytesSchema, pageCount: z.number().int().positive() }),
  async run({ file, text, opacity }) {
    const doc = await PDFDocument.load(file);
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    for (const page of doc.getPages()) {
      const { width, height } = page.getSize();
      page.drawText(text, {
        x: width * 0.2,
        y: height * 0.45,
        size: Math.min(48, Math.max(18, width / 12)),
        font,
        color: rgb(0.35, 0.35, 0.35),
        opacity,
        rotate: degrees(35),
      });
    }
    return { pdf: await doc.save(), pageCount: doc.getPageCount() };
  },
});

export const pageNumbersPdfTool = defineTool({
  canonicalId: 'pdf.page-numbers',
  slug: 'add-pdf-page-numbers',
  name: 'Add PDF Page Numbers',
  shortDescription: 'Insert clean "Page X of Y" footers onto every PDF page locally.',
  categorySlug: 'pdf-document',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['pdf', 'page-numbers', 'footer'],
  synonyms: ['number pdf pages'],
  inputSchema: z.object({ file: BytesSchema }),
  outputSchema: z.object({ pdf: BytesSchema, pageCount: z.number().int().positive() }),
  async run({ file }) {
    const doc = await PDFDocument.load(file);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const pages = doc.getPages();
    const total = pages.length;
    pages.forEach((page, i) => {
      const { width } = page.getSize();
      const label = `Page ${i + 1} of ${total}`;
      page.drawText(label, {
        x: width / 2 - font.widthOfTextAtSize(label, 10) / 2,
        y: 20,
        size: 10,
        font,
        color: rgb(0.25, 0.25, 0.25),
      });
    });
    return { pdf: await doc.save(), pageCount: total };
  },
});

export const stripPdfMetadataTool = defineTool({
  canonicalId: 'pdf.metadata',
  slug: 'strip-pdf-metadata',
  name: 'Inspect & Strip PDF Metadata',
  shortDescription: 'Remove author, creator, producer, and title metadata from PDF files.',
  categorySlug: 'pdf-document',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['pdf', 'metadata', 'privacy', 'sanitize'],
  synonyms: ['clean pdf metadata'],
  inputSchema: z.object({ file: BytesSchema }),
  outputSchema: z.object({
    pdf: BytesSchema,
    previousTitle: z.string().nullable(),
    previousAuthor: z.string().nullable(),
  }),
  async run({ file }) {
    const doc = await PDFDocument.load(file);
    const previousTitle = doc.getTitle() ?? null;
    const previousAuthor = doc.getAuthor() ?? null;
    doc.setTitle('');
    doc.setAuthor('');
    doc.setSubject('');
    doc.setKeywords([]);
    doc.setProducer('');
    doc.setCreator('');
    return { pdf: await doc.save(), previousTitle, previousAuthor };
  },
});

export const extractDeletePdfTool = defineTool({
  canonicalId: 'pdf.extract-delete',
  slug: 'extract-delete-pdf-pages',
  name: 'Extract / Delete PDF Pages',
  shortDescription: 'Keep only selected pages or remove unwanted pages from a PDF locally.',
  categorySlug: 'pdf-document',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['pdf', 'extract', 'delete', 'remove pages'],
  synonyms: ['remove pdf pages', 'extract pages from pdf'],
  inputSchema: z.object({
    file: BytesSchema,
    mode: z.enum(['extract', 'delete']).default('extract'),
    pageIndices: z.array(z.number().int().nonnegative()).min(1),
  }),
  outputSchema: z.object({ pdf: BytesSchema, pageCount: z.number().int().positive() }),
  async run({ file, mode, pageIndices }) {
    const src = await PDFDocument.load(file);
    const total = src.getPageCount();
    const targetSet = new Set(pageIndices.filter((i) => i >= 0 && i < total));
    const keepIndices =
      mode === 'extract'
        ? Array.from(targetSet).sort((a, b) => a - b)
        : Array.from({ length: total }, (_, i) => i).filter((i) => !targetSet.has(i));
    if (keepIndices.length === 0) {
      throw new Error('At least one page must remain in the resulting PDF.');
    }
    const out = await PDFDocument.create();
    const copied = await out.copyPages(src, keepIndices);
    for (const p of copied) out.addPage(p);
    return { pdf: await out.save(), pageCount: keepIndices.length };
  },
});

export const PDF_TOOLS = [
  mergePdfTool,
  splitPdfTool,
  compressPdfTool,
  rotateReorderPdfTool,
  imagesToPdfTool,
  watermarkPdfTool,
  pageNumbersPdfTool,
  stripPdfMetadataTool,
  extractDeletePdfTool,
];
