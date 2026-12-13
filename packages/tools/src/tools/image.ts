import { PLAN_FILE_LIMITS } from '@toolsphere/types';
import { z } from 'zod';
import { defineTool } from '../contract.js';

export function assertImageWithinLimits(params: {
  readonly byteLength: number;
  readonly width: number;
  readonly height: number;
  readonly tier: 'GUEST' | 'FREE' | 'PRO';
  readonly maxBytesOverride?: number | undefined;
}): void {
  const limits = PLAN_FILE_LIMITS[params.tier];
  const maxBytes =
    typeof params.maxBytesOverride === 'number' && params.maxBytesOverride > 0
      ? params.maxBytesOverride
      : limits.imageMaxBytes;
  if (params.byteLength > maxBytes) {
    throw new Error(`Image exceeds ${Math.round(maxBytes / (1024 * 1024))} MB limit.`);
  }
  const mp = (params.width * params.height) / 1_000_000;
  if (mp > limits.imageMaxMegapixels) {
    throw new Error(`Image exceeds ${limits.imageMaxMegapixels} MP decoded memory guard.`);
  }
}

async function renderCanvasBlob(
  blob: Blob,
  mime: 'image/webp' | 'image/png' | 'image/jpeg',
  quality: number,
  transform?: { width?: number; height?: number; crop?: { x: number; y: number; w: number; h: number } },
): Promise<{ blob: Blob; width: number; height: number }> {
  if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function') {
    throw new Error('Browser Canvas/OffscreenCanvas APIs are required for client-side image processing.');
  }
  const bitmap = await createImageBitmap(blob);
  const srcX = transform?.crop?.x ?? 0;
  const srcY = transform?.crop?.y ?? 0;
  const srcW = transform?.crop?.w ?? bitmap.width;
  const srcH = transform?.crop?.h ?? bitmap.height;
  const outW = transform?.width ?? srcW;
  const outH = transform?.height ?? srcH;

  const canvas = new OffscreenCanvas(outW, outH);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to acquire 2D canvas context.');
  ctx.drawImage(bitmap, srcX, srcY, srcW, srcH, 0, 0, outW, outH);
  bitmap.close();

  const outBlob = await canvas.convertToBlob({ type: mime, quality });
  return { blob: outBlob, width: outW, height: outH };
}

const BlobSchema = z.custom<Blob>((v) => typeof Blob !== 'undefined' && v instanceof Blob);

export const compressImageTool = defineTool({
  canonicalId: 'image.compress',
  slug: 'compress-image',
  name: 'Compress Image',
  shortDescription: 'Reduce JPEG, PNG, and WebP file sizes locally without uploading.',
  categorySlug: 'image-photography',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['image', 'compress', 'optimize'],
  synonyms: ['image optimizer'],
  inputSchema: z.object({
    file: BlobSchema,
    quality: z.number().min(0.1).max(1).default(0.8),
    mime: z.enum(['image/webp', 'image/jpeg', 'image/png']).default('image/webp'),
  }),
  outputSchema: z.object({ file: BlobSchema, width: z.number(), height: z.number() }),
  async run({ file, quality, mime }) {
    const res = await renderCanvasBlob(file, mime, quality);
    return { file: res.blob, width: res.width, height: res.height };
  },
});

export const resizeImageTool = defineTool({
  canonicalId: 'image.resize',
  slug: 'resize-image',
  name: 'Resize Image',
  shortDescription: 'Scale images to exact pixel dimensions in your browser.',
  categorySlug: 'image-photography',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['image', 'resize', 'scale'],
  synonyms: ['image resizer'],
  inputSchema: z.object({
    file: BlobSchema,
    width: z.number().int().positive().max(12000),
    height: z.number().int().positive().max(12000),
    mime: z.enum(['image/webp', 'image/jpeg', 'image/png']).default('image/png'),
  }),
  outputSchema: z.object({ file: BlobSchema, width: z.number(), height: z.number() }),
  async run({ file, width, height, mime }) {
    const res = await renderCanvasBlob(file, mime, 0.92, { width, height });
    return { file: res.blob, width: res.width, height: res.height };
  },
});

export const convertImageTool = defineTool({
  canonicalId: 'image.convert',
  slug: 'convert-image-format',
  name: 'Convert Image Format',
  shortDescription: 'Convert images between WebP, PNG, and JPEG formats locally.',
  categorySlug: 'image-photography',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['image', 'convert', 'webp', 'png', 'jpg'],
  synonyms: ['png to webp', 'jpg to png'],
  inputSchema: z.object({
    file: BlobSchema,
    targetMime: z.enum(['image/webp', 'image/jpeg', 'image/png']),
    quality: z.number().min(0.1).max(1).default(0.9),
  }),
  outputSchema: z.object({ file: BlobSchema, width: z.number(), height: z.number() }),
  async run({ file, targetMime, quality }) {
    const res = await renderCanvasBlob(file, targetMime, quality);
    return { file: res.blob, width: res.width, height: res.height };
  },
});

export const cropImageTool = defineTool({
  canonicalId: 'image.crop',
  slug: 'crop-image',
  name: 'Crop Image',
  shortDescription: 'Crop a rectangular region from any image locally.',
  categorySlug: 'image-photography',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['image', 'crop', 'trim'],
  synonyms: ['image cropper'],
  inputSchema: z.object({
    file: BlobSchema,
    x: z.number().int().nonnegative(),
    y: z.number().int().nonnegative(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    mime: z.enum(['image/webp', 'image/jpeg', 'image/png']).default('image/png'),
  }),
  outputSchema: z.object({ file: BlobSchema, width: z.number(), height: z.number() }),
  async run({ file, x, y, width, height, mime }) {
    const res = await renderCanvasBlob(file, mime, 0.92, {
      crop: { x, y, w: width, h: height },
      width,
      height,
    });
    return { file: res.blob, width: res.width, height: res.height };
  },
});

export const stripExifTool = defineTool({
  canonicalId: 'image.strip-exif',
  slug: 'strip-exif-metadata',
  name: 'Strip EXIF Metadata',
  shortDescription: 'Remove GPS location, camera model, and EXIF metadata via canvas re-encode.',
  categorySlug: 'image-photography',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['image', 'exif', 'privacy', 'metadata'],
  synonyms: ['remove exif', 'exif cleaner'],
  inputSchema: z.object({
    file: BlobSchema,
    mime: z.enum(['image/webp', 'image/jpeg', 'image/png']).default('image/jpeg'),
  }),
  outputSchema: z.object({ file: BlobSchema, width: z.number(), height: z.number() }),
  async run({ file, mime }) {
    const res = await renderCanvasBlob(file, mime, 0.95);
    return { file: res.blob, width: res.width, height: res.height };
  },
});

export const watermarkImageTool = defineTool({
  canonicalId: 'image.watermark',
  slug: 'watermark-image',
  name: 'Watermark Image',
  shortDescription: 'Overlay a customizable text watermark onto images locally.',
  categorySlug: 'image-photography',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['image', 'watermark', 'copyright'],
  synonyms: ['add watermark to photo'],
  inputSchema: z.object({
    file: BlobSchema,
    text: z.string().min(1).max(60),
    mime: z.enum(['image/webp', 'image/jpeg', 'image/png']).default('image/png'),
  }),
  outputSchema: z.object({ file: BlobSchema, width: z.number(), height: z.number() }),
  async run({ file, text, mime }) {
    if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function') {
      throw new Error('Browser Canvas APIs are required for client-side image watermarking.');
    }
    const bitmap = await createImageBitmap(file);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to acquire 2D canvas context.');
    ctx.drawImage(bitmap, 0, 0);
    ctx.font = `bold ${Math.max(18, Math.round(bitmap.width / 22))}px sans-serif`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillText(text, 24, bitmap.height - 28);
    bitmap.close();
    const outBlob = await canvas.convertToBlob({ type: mime, quality: 0.92 });
    return { file: outBlob, width: canvas.width, height: canvas.height };
  },
});

export const blurRedactImageTool = defineTool({
  canonicalId: 'image.blur-redact',
  slug: 'blur-redact-image',
  name: 'Blur & Redact Image',
  shortDescription: 'Blur or redact sensitive rectangular regions in screenshots locally.',
  categorySlug: 'image-photography',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['image', 'blur', 'redact', 'privacy'],
  synonyms: ['pixelate image', 'hide sensitive info'],
  inputSchema: z.object({
    file: BlobSchema,
    x: z.number().int().nonnegative(),
    y: z.number().int().nonnegative(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    mode: z.enum(['solid', 'blur']).default('solid'),
    mime: z.enum(['image/webp', 'image/jpeg', 'image/png']).default('image/png'),
  }),
  outputSchema: z.object({ file: BlobSchema, width: z.number(), height: z.number() }),
  async run({ file, x, y, width, height, mode, mime }) {
    if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas !== 'function') {
      throw new Error('Browser Canvas APIs are required for client-side image redaction.');
    }
    const bitmap = await createImageBitmap(file);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Unable to acquire 2D canvas context.');
    ctx.drawImage(bitmap, 0, 0);
    ctx.save();
    if (mode === 'solid') {
      ctx.fillStyle = '#000000';
      ctx.fillRect(x, y, width, height);
    } else {
      ctx.beginPath();
      ctx.rect(x, y, width, height);
      ctx.clip();
      ctx.filter = 'blur(12px)';
      ctx.drawImage(bitmap, 0, 0);
    }
    ctx.restore();
    bitmap.close();
    const outBlob = await canvas.convertToBlob({ type: mime, quality: 0.92 });
    return { file: outBlob, width: canvas.width, height: canvas.height };
  },
});

export const svgToPngTool = defineTool({
  canonicalId: 'image.svg-to-png',
  slug: 'svg-to-png-converter',
  name: 'SVG → PNG / WebP Converter',
  shortDescription: 'Rasterize vector SVG artwork into crisp PNG or WebP images locally.',
  categorySlug: 'image-photography',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['svg', 'png', 'webp', 'rasterize'],
  synonyms: ['svg to png'],
  inputSchema: z.object({
    file: BlobSchema,
    targetMime: z.enum(['image/png', 'image/webp']).default('image/png'),
  }),
  outputSchema: z.object({ file: BlobSchema, width: z.number(), height: z.number() }),
  async run({ file, targetMime }) {
    const res = await renderCanvasBlob(file, targetMime, 0.95);
    return { file: res.blob, width: res.width, height: res.height };
  },
});

export const removeBackgroundTool = defineTool({
  canonicalId: 'image.remove-bg',
  slug: 'remove-background',
  name: 'AI Background Remover',
  shortDescription: 'Remove photo backgrounds at full resolution locally via WebGPU/WASM AI—with background studio & refine brush.',
  categorySlug: 'image-photography',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['image', 'background', 'remove bg', 'ai', 'transparent', 'cutout'],
  synonyms: ['remove.bg alternative', 'bg remover', 'transparent background'],
  inputSchema: z.object({ file: BlobSchema }),
  outputSchema: z.object({ file: BlobSchema, width: z.number(), height: z.number() }),
  async run() {
    throw new Error('AI Background Remover must be executed via the browser WebGPU/WASM BgRemoverWorkspace.');
  },
});

export const imageCollageTool = defineTool({
  canonicalId: 'image.collage',
  slug: 'image-collage-maker',
  name: 'Image Collage Maker',
  shortDescription: 'Combine multiple photos into clean grid, side-by-side, or stacked collages locally.',
  categorySlug: 'image-photography',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['image', 'collage', 'grid', 'combine', 'photo'],
  synonyms: ['photo collage', 'combine images', 'merge photos'],
  inputSchema: z.object({ files: z.array(BlobSchema).min(2).max(9) }),
  outputSchema: z.object({ file: BlobSchema, width: z.number(), height: z.number() }),
  async run() {
    throw new Error('Image Collage Maker must be executed via the browser canvas ImageCollageWorkspace.');
  },
});

export const imageToBase64Tool = defineTool({
  canonicalId: 'image.to-base64',
  slug: 'image-to-base64',
  name: 'Image to Base64',
  shortDescription: 'Convert images into Data URIs, CSS background snippets, and HTML img tags locally.',
  categorySlug: 'image-photography',
  classification: 'BUILT_IN',
  executionMethod: 'BROWSER',
  accessTier: 'FREE',
  version: '1.0.0',
  tags: ['image', 'base64', 'data uri', 'css', 'html', 'encode'],
  synonyms: ['image encoder', 'png to base64', 'svg data uri'],
  inputSchema: z.object({ file: BlobSchema }),
  outputSchema: z.object({ dataUri: z.string() }),
  async run({ file }) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const base64 = btoa(binary);
    const mime = file.type && file.type.trim() ? file.type : 'application/octet-stream';
    return { dataUri: `data:${mime};base64,${base64}` };
  },
});

export const IMAGE_TOOLS = [
  removeBackgroundTool,
  compressImageTool,
  resizeImageTool,
  convertImageTool,
  cropImageTool,
  stripExifTool,
  watermarkImageTool,
  blurRedactImageTool,
  svgToPngTool,
  imageCollageTool,
  imageToBase64Tool,
];
