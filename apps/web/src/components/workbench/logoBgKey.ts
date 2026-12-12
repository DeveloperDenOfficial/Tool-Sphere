export interface RgbColor {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export interface SolidBgDetection {
  readonly isSolidBg: boolean;
  readonly dominantColor: RgbColor;
  readonly hex: string;
  readonly uniformity: number; // 0..1
}

function rgbToHex({ r, g, b }: RgbColor): string {
  const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function colorDistSq(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return dr * dr + dg * dg + db * db;
}

/**
 * Samples the 4 image borders to determine if the image is a logo / graphic on a uniform solid background.
 */
export function detectSolidBackground(canvas: HTMLCanvasElement): SolidBgDetection {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx || w < 4 || h < 4) {
    return { isSolidBg: false, dominantColor: { r: 255, g: 255, b: 255 }, hex: '#ffffff', uniformity: 0 };
  }

  const data = ctx.getImageData(0, 0, w, h).data;
  const samples: RgbColor[] = [];
  const stepX = Math.max(1, Math.floor(w / 60));
  const stepY = Math.max(1, Math.floor(h / 60));

  for (let x = 0; x < w; x += stepX) {
    const topIdx = x * 4;
    const botIdx = ((h - 1) * w + x) * 4;
    samples.push({ r: data[topIdx]!, g: data[topIdx + 1]!, b: data[topIdx + 2]! });
    samples.push({ r: data[botIdx]!, g: data[botIdx + 1]!, b: data[botIdx + 2]! });
  }
  for (let y = 0; y < h; y += stepY) {
    const leftIdx = y * w * 4;
    const rightIdx = (y * w + (w - 1)) * 4;
    samples.push({ r: data[leftIdx]!, g: data[leftIdx + 1]!, b: data[leftIdx + 2]! });
    samples.push({ r: data[rightIdx]!, g: data[rightIdx + 1]!, b: data[rightIdx + 2]! });
  }

  // Bucket samples to find dominant border color (16-level quantization)
  const buckets = new Map<string, { count: number; sumR: number; sumG: number; sumB: number }>();
  for (const s of samples) {
    const key = `${s.r >> 4},${s.g >> 4},${s.b >> 4}`;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.sumR += s.r;
      existing.sumG += s.g;
      existing.sumB += s.b;
    } else {
      buckets.set(key, { count: 1, sumR: s.r, sumG: s.g, sumB: s.b });
    }
  }

  let best = { count: 0, sumR: 255, sumG: 255, sumB: 255 };
  for (const entry of buckets.values()) {
    if (entry.count > best.count) best = entry;
  }

  const dominantColor: RgbColor = {
    r: Math.round(best.sumR / Math.max(1, best.count)),
    g: Math.round(best.sumG / Math.max(1, best.count)),
    b: Math.round(best.sumB / Math.max(1, best.count)),
  };

  // Measure fraction of border pixels close to dominantColor (distance <= 32)
  const thresholdSq = 32 * 32;
  let matching = 0;
  for (const s of samples) {
    if (colorDistSq(s.r, s.g, s.b, dominantColor.r, dominantColor.g, dominantColor.b) <= thresholdSq) {
      matching += 1;
    }
  }
  const uniformity = matching / Math.max(1, samples.length);

  return {
    isSolidBg: uniformity >= 0.78,
    dominantColor,
    hex: rgbToHex(dominantColor),
    uniformity,
  };
}

/**
 * Razor-sharp solid background remover with anti-aliased alpha edge matting & halo decontamination.
 */
export function removeSolidBackground(
  origCanvas: HTMLCanvasElement,
  keyColor: RgbColor,
  tolerance: number, // 5..100
  feather: number, // 0..40
  removeInterior: boolean,
): HTMLCanvasElement {
  const w = origCanvas.width;
  const h = origCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const origCtx = origCanvas.getContext('2d');
  const outCtx = out.getContext('2d');
  if (!origCtx || !outCtx) return out;

  const img = origCtx.getImageData(0, 0, w, h);
  const data = img.data;
  const total = w * h;

  const lowDist = Math.max(4, tolerance * 1.4);
  const highDist = lowDist + Math.max(6, feather * 1.6);
  const lowSq = lowDist * lowDist;
  const highSq = highDist * highDist;

  // Determine which pixels belong to the background
  const isBgMask = new Uint8Array(total);
  if (removeInterior) {
    for (let i = 0; i < total; i++) {
      const idx = i * 4;
      const dSq = colorDistSq(data[idx]!, data[idx + 1]!, data[idx + 2]!, keyColor.r, keyColor.g, keyColor.b);
      if (dSq <= highSq) isBgMask[i] = 1;
    }
  } else {
    // Border-seeded BFS flood fill preserves enclosed interior shapes
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;

    const tryEnqueue = (x: number, y: number) => {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      const pos = y * w + x;
      if (isBgMask[pos]) return;
      const idx = pos * 4;
      const dSq = colorDistSq(data[idx]!, data[idx + 1]!, data[idx + 2]!, keyColor.r, keyColor.g, keyColor.b);
      if (dSq <= highSq) {
        isBgMask[pos] = 1;
        queue[tail++] = pos;
      }
    };

    for (let x = 0; x < w; x++) {
      tryEnqueue(x, 0);
      tryEnqueue(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
      tryEnqueue(0, y);
      tryEnqueue(w - 1, y);
    }

    while (head < tail) {
      const pos = queue[head++]!;
      const x = pos % w;
      const y = (pos - x) / w;
      tryEnqueue(x - 1, y);
      tryEnqueue(x + 1, y);
      tryEnqueue(x, y - 1);
      tryEnqueue(x, y + 1);
    }
  }

  // Apply crisp alpha + foreground color decontamination on transition band
  for (let i = 0; i < total; i++) {
    if (!isBgMask[i]) continue;
    const idx = i * 4;
    const r = data[idx]!;
    const g = data[idx + 1]!;
    const b = data[idx + 2]!;
    const dSq = colorDistSq(r, g, b, keyColor.r, keyColor.g, keyColor.b);

    if (dSq <= lowSq) {
      data[idx + 3] = 0;
    } else if (dSq < highSq) {
      const d = Math.sqrt(dSq);
      const alpha = Math.max(0, Math.min(1, (d - lowDist) / Math.max(1, highDist - lowDist)));
      data[idx + 3] = Math.round(alpha * 255);
      // Decontaminate edge color from keyColor halo
      if (alpha > 0.08) {
        data[idx] = Math.max(0, Math.min(255, Math.round((r - (1 - alpha) * keyColor.r) / alpha)));
        data[idx + 1] = Math.max(0, Math.min(255, Math.round((g - (1 - alpha) * keyColor.g) / alpha)));
        data[idx + 2] = Math.max(0, Math.min(255, Math.round((b - (1 - alpha) * keyColor.b) / alpha)));
      }
    }
  }

  outCtx.putImageData(img, 0, 0);
  return out;
}

export function hexToRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { r: 255, g: 255, b: 255 };
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16),
  };
}
