'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@toolsphere/ui';
import { BeforeAfterCompare } from './ImageVisualWorkspace';

export type BgStudioMode = 'transparent' | 'solid' | 'blur';

const MAX_INFERENCE_DIM = 1280;

async function detectPreferredDevice(): Promise<'gpu' | 'cpu'> {
  if (typeof navigator === 'undefined') return 'cpu';
  const nav = navigator as Navigator & {
    gpu?: { requestAdapter?: () => Promise<unknown | null> };
  };
  if (nav.gpu?.requestAdapter) {
    try {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) return 'gpu';
    } catch {
      return 'cpu';
    }
  }
  return 'cpu';
}

let preloadStarted = false;

export function preloadBgModel(): void {
  if (preloadStarted || typeof window === 'undefined') return;
  preloadStarted = true;
  void (async () => {
    try {
      const [{ preload }, device] = await Promise.all([
        import('@imgly/background-removal'),
        detectPreferredDevice(),
      ]);
      await preload({
        model: 'isnet_quint8',
        device,
        proxyToWorker: true,
      });
    } catch {
      // Non-fatal: runRemoval will load/retry when the user picks an image
      preloadStarted = false;
    }
  })();
}

async function createInferenceProxy(bitmap: ImageBitmap): Promise<Blob | null> {
  const maxDim = Math.max(bitmap.width, bitmap.height);
  if (maxDim <= MAX_INFERENCE_DIM) return null;
  const scale = MAX_INFERENCE_DIM / maxDim;
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, w, h);
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
}

interface BgRemoverWorkspaceProps {
  readonly file: File;
  readonly onResultReady: (blob: Blob, filename: string, summary: string) => void;
  readonly onError: (message: string) => void;
}

export function BgRemoverWorkspace({ file, onResultReady, onError }: BgRemoverWorkspaceProps) {
  const [phase, setPhase] = useState<'idle' | 'processing' | 'ready'>('idle');
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);

  const [studioMode, setStudioMode] = useState<BgStudioMode>('transparent');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [blurAmount, setBlurAmount] = useState(16);
  const [exportMime, setExportMime] = useState<'image/png' | 'image/webp' | 'image/jpeg'>('image/png');
  const [brushMode, setBrushMode] = useState<'off' | 'erase' | 'restore'>('off');
  const [brushSize, setBrushSize] = useState(28);
  const [viewCompare, setViewCompare] = useState(false);

  const [composedUrl, setComposedUrl] = useState<string | null>(null);
  const origImgRef = useRef<HTMLImageElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  const composeOutput = useCallback(async () => {
    const orig = origImgRef.current;
    const cutout = maskCanvasRef.current;
    if (!orig || !cutout) return;

    const w = cutout.width;
    const h = cutout.height;
    const outCanvas = document.createElement('canvas');
    outCanvas.width = w;
    outCanvas.height = h;
    const ctx = outCanvas.getContext('2d');
    if (!ctx) return;

    const effectiveMime = studioMode === 'transparent' && exportMime === 'image/jpeg' ? 'image/png' : exportMime;

    if (studioMode === 'solid' || effectiveMime === 'image/jpeg') {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, w, h);
    } else if (studioMode === 'blur') {
      ctx.save();
      ctx.filter = `blur(${blurAmount}px)`;
      ctx.drawImage(orig, -blurAmount, -blurAmount, w + blurAmount * 2, h + blurAmount * 2);
      ctx.restore();
    }

    ctx.drawImage(cutout, 0, 0);

    // Sync visible preview canvas
    const visible = previewCanvasRef.current;
    if (visible) {
      visible.width = w;
      visible.height = h;
      const vctx = visible.getContext('2d');
      if (vctx) {
        vctx.clearRect(0, 0, w, h);
        vctx.drawImage(outCanvas, 0, 0);
      }
    }

    const blob = await new Promise<Blob | null>((resolve) => outCanvas.toBlob(resolve, effectiveMime, 0.94));
    if (!blob) return;

    setComposedUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(blob);
    });

    const ext = effectiveMime === 'image/jpeg' ? 'jpg' : effectiveMime === 'image/webp' ? 'webp' : 'png';
    const baseName = file.name.replace(/\.[^.]+$/, '');
    onResultReady(
      blob,
      `${baseName}-nobg.${ext}`,
      `Full-res cutout ${w}×${h} (${(blob.size / 1024).toFixed(1)} KB)`,
    );
  }, [bgColor, blurAmount, exportMime, file.name, onResultReady, studioMode]);

  const runRemoval = useCallback(async () => {
    setPhase('processing');
    setProgressPct(5);
    setProgressText('Preparing fast AI engine (WebGPU / quantized IS-Net)...');
    try {
      const [{ removeBackground }, preferredDevice, origBitmap] = await Promise.all([
        import('@imgly/background-removal'),
        detectPreferredDevice(),
        createImageBitmap(file),
      ]);

      const proxyBlob = await createInferenceProxy(origBitmap);
      const inferenceInput: Blob = proxyBlob ?? file;

      const makeConfig = (device: 'gpu' | 'cpu') => ({
        model: 'isnet_quint8' as const,
        device,
        proxyToWorker: true,
        output: { format: 'image/png' as const, quality: 1 },
        progress: (key: string, current: number, total: number) => {
          const pct = total > 0 ? Math.min(99, Math.round((current / total) * 100)) : 25;
          setProgressPct(pct);
          setProgressText(
            key.includes('fetch')
              ? `Downloading fast AI model (${pct}%) · cached for future runs...`
              : `Isolating subject via ${device === 'gpu' ? 'WebGPU' : 'WASM'} (${pct}%)...`,
          );
        },
      });

      let resultBlob: Blob;
      try {
        resultBlob = await removeBackground(inferenceInput, makeConfig(preferredDevice));
      } catch (firstErr) {
        if (preferredDevice === 'gpu') {
          setProgressText('WebGPU unavailable — falling back to WASM...');
          resultBlob = await removeBackground(inferenceInput, makeConfig('cpu'));
        } else {
          throw firstErr;
        }
      }

      const cutoutBitmap = await createImageBitmap(resultBlob);

      // Keep 100% original resolution for compositing & restore brush
      const origCanvas = document.createElement('canvas');
      origCanvas.width = origBitmap.width;
      origCanvas.height = origBitmap.height;
      origCanvas.getContext('2d')?.drawImage(origBitmap, 0, 0);
      const origImg = new Image();
      origImg.src = origCanvas.toDataURL('image/png');
      await new Promise<void>((res) => {
        origImg.onload = () => res();
      });
      origImgRef.current = origImg;

      // Apply AI alpha mask at 100% full original resolution
      const cutoutCanvas = document.createElement('canvas');
      cutoutCanvas.width = origBitmap.width;
      cutoutCanvas.height = origBitmap.height;
      const cutoutCtx = cutoutCanvas.getContext('2d');
      if (cutoutCtx) {
        if (cutoutBitmap.width === origBitmap.width && cutoutBitmap.height === origBitmap.height) {
          cutoutCtx.drawImage(cutoutBitmap, 0, 0);
        } else {
          cutoutCtx.drawImage(origBitmap, 0, 0);
          cutoutCtx.globalCompositeOperation = 'destination-in';
          cutoutCtx.imageSmoothingEnabled = true;
          cutoutCtx.imageSmoothingQuality = 'high';
          cutoutCtx.drawImage(cutoutBitmap, 0, 0, origBitmap.width, origBitmap.height);
          cutoutCtx.globalCompositeOperation = 'source-over';
        }
      }
      maskCanvasRef.current = cutoutCanvas;

      origBitmap.close();
      cutoutBitmap.close();

      setPhase('ready');
      setProgressPct(100);
      await composeOutput();
    } catch (err) {
      setPhase('idle');
      onError(err instanceof Error ? err.message : 'Background removal failed in this browser.');
    }
  }, [composeOutput, file, onError]);

  useEffect(() => {
    void runRemoval();
    return () => {
      setComposedUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
    // Run automatically once when file changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  useEffect(() => {
    if (phase === 'ready') {
      void composeOutput();
    }
  }, [phase, studioMode, bgColor, blurAmount, exportMime, composeOutput]);

  function applyBrush(clientX: number, clientY: number) {
    if (brushMode === 'off') return;
    const visible = previewCanvasRef.current;
    const cutout = maskCanvasRef.current;
    const orig = origImgRef.current;
    if (!visible || !cutout || !orig) return;

    const rect = visible.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * cutout.width;
    const y = ((clientY - rect.top) / rect.height) * cutout.height;
    const radius = (brushSize / rect.width) * cutout.width * 0.5;
    const ctx = cutout.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, Math.max(2, radius), 0, Math.PI * 2);
    if (brushMode === 'erase') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = '#000';
      ctx.fill();
    } else {
      ctx.clip();
      ctx.drawImage(orig, 0, 0, cutout.width, cutout.height);
    }
    ctx.restore();

    // Fast live redraw onto visible canvas
    const vctx = visible.getContext('2d');
    if (vctx) {
      vctx.clearRect(0, 0, visible.width, visible.height);
      if (studioMode === 'solid') {
        vctx.fillStyle = bgColor;
        vctx.fillRect(0, 0, visible.width, visible.height);
      } else if (studioMode === 'blur') {
        vctx.save();
        vctx.filter = `blur(${blurAmount}px)`;
        vctx.drawImage(orig, -blurAmount, -blurAmount, visible.width + blurAmount * 2, visible.height + blurAmount * 2);
        vctx.restore();
      }
      vctx.drawImage(cutout, 0, 0);
    }
  }

  return (
    <div className="space-y-4">
      {phase === 'processing' ? (
        <div className="space-y-2 rounded-xl border border-hairline bg-surface p-5">
          <div className="flex items-center justify-between text-xs font-medium text-ink-primary">
            <span>{progressText}</span>
            <span className="font-mono">{progressPct}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-inset">
            <div
              className="h-full rounded-full bg-[#2563EB] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      ) : null}

      {phase === 'ready' ? (
        <div className="space-y-3 rounded-xl border border-hairline bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(['transparent', 'solid', 'blur'] as const).map((m) => (
                <Button
                  key={m}
                  size="sm"
                  variant={studioMode === m ? 'primary' : 'secondary'}
                  onClick={() => setStudioMode(m)}
                >
                  {m === 'transparent' ? 'Transparent' : m === 'solid' ? 'Solid Color' : 'Portrait Blur'}
                </Button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant={viewCompare ? 'primary' : 'secondary'} onClick={() => setViewCompare((v) => !v)}>
                {viewCompare ? 'Studio Canvas' : 'Before / After Slider'}
              </Button>
            </div>
          </div>

          {studioMode === 'solid' ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <span>Background:</span>
              {['#FFFFFF', '#000000', '#2563EB', '#10B981', '#F8FAFC'].map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={`Color ${swatch}`}
                  onClick={() => setBgColor(swatch)}
                  style={{ backgroundColor: swatch }}
                  className={`h-6 w-6 rounded-full border ${
                    bgColor === swatch ? 'ring-2 ring-[#2563EB] ring-offset-1' : 'border-hairline'
                  }`}
                />
              ))}
              <input
                type="color"
                value={bgColor}
                aria-label="Custom background color"
                onChange={(e) => setBgColor(e.target.value)}
                className="h-7 w-9 cursor-pointer rounded border border-hairline bg-transparent"
              />
            </div>
          ) : null}

          {studioMode === 'blur' ? (
            <label className="block text-xs font-medium text-ink-muted">
              Background Bokeh Blur ({blurAmount}px)
              <input
                type="range"
                min={4}
                max={32}
                value={blurAmount}
                onChange={(e) => setBlurAmount(Number(e.target.value))}
                className="mt-1 w-full"
              />
            </label>
          ) : null}

          {/* Manual Edge Refine Brush */}
          <div className="flex flex-wrap items-center gap-2 border-t border-hairline pt-2.5 text-xs">
            <span className="font-medium text-ink-muted">Edge Brush:</span>
            <Button size="sm" variant={brushMode === 'off' ? 'primary' : 'secondary'} onClick={() => setBrushMode('off')}>
              Pan / View
            </Button>
            <Button size="sm" variant={brushMode === 'erase' ? 'primary' : 'secondary'} onClick={() => { setViewCompare(false); setBrushMode('erase'); }}>
              Erase
            </Button>
            <Button size="sm" variant={brushMode === 'restore' ? 'primary' : 'secondary'} onClick={() => { setViewCompare(false); setBrushMode('restore'); }}>
              Restore
            </Button>
            {brushMode !== 'off' ? (
              <label className="flex items-center gap-2 text-ink-muted">
                <span>Size</span>
                <input
                  type="range"
                  min={8}
                  max={80}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                />
              </label>
            ) : null}
            <label className="ml-auto flex items-center gap-1.5 text-ink-muted">
              <span>Format</span>
              <select
                value={exportMime}
                onChange={(e) => setExportMime(e.target.value as 'image/png' | 'image/webp' | 'image/jpeg')}
                className="rounded-md border border-hairline bg-inset px-2 py-1 text-xs text-ink-primary"
              >
                <option value="image/png">PNG (Alpha)</option>
                <option value="image/webp">WebP (Alpha)</option>
                <option value="image/jpeg">JPEG</option>
              </select>
            </label>
          </div>

          {viewCompare && composedUrl ? (
            <BeforeAfterCompare originalFile={file} processedUrl={composedUrl} summary="Drag slider to compare original vs cutout" />
          ) : (
            <div
              className="relative flex justify-center overflow-hidden rounded-xl border border-hairline p-3"
              style={{
                backgroundImage:
                  studioMode === 'transparent'
                    ? 'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)'
                    : undefined,
                backgroundSize: '20px 20px',
                backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0px',
              }}
            >
              <canvas
                ref={previewCanvasRef}
                onPointerDown={(e) => {
                  if (brushMode === 'off') return;
                  isDrawingRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  applyBrush(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (!isDrawingRef.current) return;
                  applyBrush(e.clientX, e.clientY);
                }}
                onPointerUp={() => {
                  if (!isDrawingRef.current) return;
                  isDrawingRef.current = false;
                  void composeOutput();
                }}
                className={`max-h-80 w-auto max-w-full object-contain ${
                  brushMode !== 'off' ? 'cursor-crosshair touch-none' : ''
                }`}
              />
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
