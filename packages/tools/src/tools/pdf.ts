import { degrees, PDFDocument } from 'pdf-lib';
import { z } from 'zod';
import { defineTool, type ToolDefinition } from '../contract.js';

const BytesSchema = z.custom<Uint8Array>((v) => v instanceof Uint8Array);

export const mergePdfTool: ToolDefinition = {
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
};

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

export const compressPdfTool: ToolDefinition = {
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
};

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
    order: z.array(z.number().int().nonnegative()).min(1),
    rotateDegrees: z.enum(['0', '90', '180', '270']).default('90'),
  }),
  outputSchema: z.object({ pdf: BytesSchema, pageCount: z.number().int().positive() }),
  async run({ file, order, rotateDegrees }) {
    const src = await PDFDocument.load(file);
    const out = await PDFDocument.create();
    const total = src.getPageCount();
    const valid = order.filter((i) => i >= 0 && i < total);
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

export const imagesToPdfTool: ToolDefinition = {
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
};

export const PDF_TOOLS = [
  mergePdfTool,
  splitPdfTool,
  compressPdfTool,
  rotateReorderPdfTool,
  imagesToPdfTool,
];
