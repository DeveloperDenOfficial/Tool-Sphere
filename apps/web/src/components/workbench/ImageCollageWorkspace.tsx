'use client';

import { assertImageWithinLimits } from '@toolsphere/tools';
import { Button } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useRef, useState } from 'react';

type LayoutPreset = '2x1' | '1x2' | '2x2' | '3x1';

export function ImageCollageWorkspace() {
  const [files, setFiles] = useState<File[]>([]);
  const [layout, setLayout] = useState<LayoutPreset>('2x2');
  const [gap, setGap] = useState(16);
  const [radius, setRadius] = useState(12);
  const [bgColor, setBgColor] = useState('#ffffff');
  const [format, setFormat] = useState<'image/png' | 'image/jpeg' | 'image/webp'>('image/png');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const renderCollage = useCallback(async () => {
    const canvas = canvasRef.current;
    if (!canvas || files.length === 0) {
      setPreviewUrl(null);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const selected = files.slice(0, 9);
      const totalBytes = selected.reduce((sum, f) => sum + f.size, 0);
      if (totalBytes > 60 * 1024 * 1024) {
        throw new Error('Total collage batch size exceeds 60 MB. Please select fewer or smaller images.');
      }
      const bitmaps: ImageBitmap[] = [];
      for (const f of selected) {
        const bmp = await createImageBitmap(f);
        try {
          assertImageWithinLimits({ byteLength: f.size, width: bmp.width, height: bmp.height, tier: 'FREE' });
        } catch (err) {
          bmp.close();
          bitmaps.forEach((b) => b.close());
          throw err;
        }
        bitmaps.push(bmp);
      }
      const cols = layout === '2x1' || layout === '2x2' ? 2 : layout === '3x1' ? 3 : 1;
      const rows = Math.max(1, Math.ceil(bitmaps.length / cols));
      const cellW = 480;
      const cellH = 360;
      const totalW = cols * cellW + (cols + 1) * gap;
      const totalH = rows * cellH + (rows + 1) * gap;

      canvas.width = totalW;
      canvas.height = totalH;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, totalW, totalH);

      bitmaps.forEach((bmp, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const x = gap + c * (cellW + gap);
        const y = gap + r * (cellH + gap);

        ctx.save();
        ctx.beginPath();
        const rr = Math.min(radius, cellW / 2, cellH / 2);
        ctx.roundRect(x, y, cellW, cellH, rr);
        ctx.clip();

        // Cover fit
        const scale = Math.max(cellW / bmp.width, cellH / bmp.height);
        const dw = bmp.width * scale;
        const dh = bmp.height * scale;
        ctx.drawImage(bmp, x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);
        ctx.restore();
        bmp.close();
      });

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format, 0.92));
      if (blob) {
        setPreviewUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return URL.createObjectURL(blob);
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to render collage.');
      setPreviewUrl(null);
    } finally {
      setBusy(false);
    }
  }, [files, layout, gap, radius, bgColor, format]);

  useEffect(() => {
    void renderCollage();
  }, [renderCollage]);

  const ext = format === 'image/jpeg' ? 'jpg' : format === 'image/webp' ? 'webp' : 'png';

  const download = () => {
    if (!previewUrl) return;
    const a = document.createElement('a');
    a.href = previewUrl;
    a.download = `toolsphere-collage.${ext}`;
    a.click();
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-hairline bg-surface p-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-ink-muted">
              Add 2–9 Images (stays 100% on your device · max 15 MB each)
            </label>
            {error ? (
              <div className="mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                {error}
              </div>
            ) : null}
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? []);
                if (picked.length > 0) setFiles((prev) => [...prev, ...picked].slice(0, 9));
              }}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-xs"
            />
            {files.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {files.map((f, i) => (
                  <button
                    key={`${f.name}-${i}`}
                    type="button"
                    onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== i))}
                    className="cursor-pointer rounded-full border border-hairline bg-inset px-2.5 py-0.5 text-[11px] hover:border-rose-500"
                    title="Click to remove"
                  >
                    {f.name.slice(0, 18)} ×
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-muted">Layout</span>
              <select
                value={layout}
                onChange={(e) => setLayout(e.target.value as LayoutPreset)}
                className="w-full rounded-lg border border-hairline bg-inset px-2.5 py-1.5 text-xs"
              >
                <option value="2x2">2×2 Grid</option>
                <option value="2x1">2×1 Side-by-Side</option>
                <option value="1x2">1×2 Stacked</option>
                <option value="3x1">3×1 Strip</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-muted">Format</span>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value as 'image/png' | 'image/jpeg' | 'image/webp')}
                className="w-full rounded-lg border border-hairline bg-inset px-2.5 py-1.5 text-xs"
              >
                <option value="image/png">PNG</option>
                <option value="image/webp">WebP</option>
                <option value="image/jpeg">JPEG</option>
              </select>
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Spacing: {gap}px</span>
            <input type="range" min={0} max={48} value={gap} onChange={(e) => setGap(Number(e.target.value))} className="w-full" />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Corner Radius: {radius}px</span>
            <input type="range" min={0} max={48} value={radius} onChange={(e) => setRadius(Number(e.target.value))} className="w-full" />
          </label>

          <label className="flex items-center justify-between rounded-lg border border-hairline bg-canvas px-3 py-2 text-xs font-semibold">
            <span>Background Color</span>
            <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-7 w-10 cursor-pointer border-0 bg-transparent" />
          </label>

          <div className="flex flex-wrap gap-2 pt-1">
            <Button variant="primary" size="sm" disabled={!previewUrl || busy} onClick={download}>
              {busy ? 'Rendering...' : `Download ${ext.toUpperCase()}`}
            </Button>
            {files.length > 0 ? (
              <Button variant="secondary" size="sm" onClick={() => setFiles([])}>
                Clear
              </Button>
            ) : null}
          </div>
        </div>

        <div className="flex min-h-[280px] items-center justify-center rounded-xl border border-dashed border-hairline bg-inset p-4 lg:col-span-7">
          <canvas ref={canvasRef} className="hidden" />
          {previewUrl ? (
            <img src={previewUrl} alt="Collage preview" className="max-h-[420px] w-auto rounded-lg shadow-sm" />
          ) : (
            <p className="text-center text-sm text-ink-muted">Upload 2 or more images to preview your collage live.</p>
          )}
        </div>
      </div>

      {/* Next-Step Workflow Suggestions */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-hairline bg-surface px-4 py-3 text-xs">
        <span className="font-semibold text-ink-muted">Next step:</span>
        <Link href="/tools/compress-image" className="rounded-full border border-hairline bg-inset px-3 py-1 font-semibold hover:border-[#2563EB]">
          Compress Image →
        </Link>
        <Link href="/tools/resize-image" className="rounded-full border border-hairline bg-inset px-3 py-1 font-semibold hover:border-[#2563EB]">
          Resize Image →
        </Link>
        <Link href="/tools/convert-image-format" className="rounded-full border border-hairline bg-inset px-3 py-1 font-semibold hover:border-[#2563EB]">
          Convert Format →
        </Link>
      </div>
    </div>
  );
}
