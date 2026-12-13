'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@toolsphere/ui';
import { BeforeAfterCompare } from './ImageVisualWorkspace';
import { detectSolidBackground, hexToRgb, removeSolidBackground } from './logoBgKey';

export type BgStudioMode = 'transparent' | 'solid' | 'blur';
export type BgEngineMode = 'logo' | 'ai';

const MAX_INFERENCE_DIM = 1280;

async function detectPreferredDevice(): Promise<'webgpu' | 'wasm'> {
  if (typeof navigator === 'undefined') return 'wasm';
  const nav = navigator as Navigator & {
    gpu?: { requestAdapter?: () => Promise<unknown | null> };
  };
  if (nav.gpu?.requestAdapter) {
    try {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) return 'webgpu';
    } catch {
      return 'wasm';
    }
  }
  return 'wasm';
}

export function preloadBgModel(): void {
  // Lazy-loaded only when Photo AI mode is used so Logo / Solid BG stays instant with zero download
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
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
}

interface BgRemoverWorkspaceProps {
  readonly file: File;
  readonly onResultReady: (blob: Blob, filename: string, summary: string) => void;
  readonly onError: (message: string) => void;
}

export function BgRemoverWorkspace({ file, onResultReady, onError }: BgRemoverWorkspaceProps) {
  const [engineMode, setEngineMode] = useState<BgEngineMode | null>(null);
  const [autoDetectedNote, setAutoDetectedNote] = useState<string>('');
  const [phase, setPhase] = useState<'loading' | 'processing' | 'ready'>('loading');
  const [progressText, setProgressText] = useState('');
  const [progressPct, setProgressPct] = useState(0);

  // Logo / Solid BG controls
  const [keyHex, setKeyHex] = useState('#ffffff');
  const [tolerance, setTolerance] = useState(28);
  const [feather, setFeather] = useState(14);
  const [removeInterior, setRemoveInterior] = useState(true);

  // Studio output controls
  const [studioMode, setStudioMode] = useState<BgStudioMode>('transparent');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [blurAmount, setBlurAmount] = useState(16);
  const [exportMime, setExportMime] = useState<'image/png' | 'image/webp' | 'image/jpeg'>('image/png');
  const [brushMode, setBrushMode] = useState<'off' | 'erase' | 'restore'>('off');
  const [brushSize, setBrushSize] = useState(28);
  const [viewCompare, setViewCompare] = useState(false);

  const [composedUrl, setComposedUrl] = useState<string | null>(null);
  const origCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const origImgRef = useRef<HTMLImageElement | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  const composeOutput = useCallback(
    async (labelPrefix?: string) => {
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
      const tag = labelPrefix ?? (engineMode === 'logo' ? 'Logo / Solid BG' : 'BiRefNet Photo AI');
      onResultReady(
        blob,
        `${baseName}-nobg.${ext}`,
        `${tag} · ${w}×${h} (${(blob.size / 1024).toFixed(1)} KB)`,
      );
    },
    [bgColor, blurAmount, engineMode, exportMime, file.name, onResultReady, studioMode],
  );

  const runLogoMode = useCallback(
    async (overrideHex?: string) => {
      const origCanvas = origCanvasRef.current;
      if (!origCanvas) return;
      const targetHex = overrideHex ?? keyHex;
      maskCanvasRef.current = removeSolidBackground(
        origCanvas,
        hexToRgb(targetHex),
        tolerance,
        feather,
        removeInterior,
      );
      setPhase('ready');
      setProgressPct(100);
      await composeOutput('Logo / Solid BG (Instant)');
    },
    [composeOutput, feather, keyHex, removeInterior, tolerance],
  );

  const runPhotoAiMode = useCallback(async () => {
    const origCanvas = origCanvasRef.current;
    if (!origCanvas) return;

    setPhase('processing');
    setProgressPct(8);
    setProgressText('Loading MIT BiRefNet-lite AI engine (cached after first run)...');

    try {
      const device = await detectPreferredDevice();
      const origBitmap = await createImageBitmap(origCanvas);

      // 1. Primary: @huggingface/transformers + MIT-licensed Xenova/BiRefNet-general-lite
      try {
        const transformers = await import('@huggingface/transformers');
        transformers.env.allowLocalModels = false;

        setProgressText(`Initializing BiRefNet-lite (${device === 'webgpu' ? 'WebGPU' : 'WASM'})...`);
        const segmenter = await transformers.pipeline('image-segmentation', 'Xenova/BiRefNet-general-lite', {
          device,
          progress_callback: (info: { status?: string; progress?: number }) => {
            if (typeof info.progress === 'number') {
              const pct = Math.min(95, Math.round(info.progress));
              setProgressPct(pct);
              if (info.status === 'downloading') {
                setProgressText(`Downloading BiRefNet-lite (${pct}%) · cached locally...`);
              }
            }
          },
        });

        setProgressText('Isolating subject at high precision...');
        const proxyBlob = await createInferenceProxy(origBitmap);
        const inputUrl = URL.createObjectURL(proxyBlob ?? file);
        let maskCanvas: HTMLCanvasElement | null = null;

        try {
          const output = (await segmenter(inputUrl)) as Array<{
            mask?: { toCanvas?: () => HTMLCanvasElement };
          }>;
          const first = output?.[0];
          if (first?.mask && typeof first.mask.toCanvas === 'function') {
            maskCanvas = first.mask.toCanvas();
          }
        } finally {
          URL.revokeObjectURL(inputUrl);
        }

        if (maskCanvas) {
          const cutoutCanvas = document.createElement('canvas');
          cutoutCanvas.width = origBitmap.width;
          cutoutCanvas.height = origBitmap.height;
          const ctx = cutoutCanvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(origBitmap, 0, 0);
            ctx.globalCompositeOperation = 'destination-in';
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(maskCanvas, 0, 0, origBitmap.width, origBitmap.height);
            ctx.globalCompositeOperation = 'source-over';
          }
          maskCanvasRef.current = cutoutCanvas;
          origBitmap.close();
          setPhase('ready');
          setProgressPct(100);
          await composeOutput(`BiRefNet-lite (${device.toUpperCase()})`);
          return;
        }
      } catch {
        setProgressText('Switching to fallback IS-Net AI engine...');
      }

      // 2. Fallback: @imgly/background-removal (isnet_quint8)
      const { removeBackground } = await import('@imgly/background-removal');
      const proxyBlob = await createInferenceProxy(origBitmap);
      const resultBlob = await removeBackground(proxyBlob ?? file, {
        model: 'isnet_quint8',
        device: device === 'webgpu' ? 'gpu' : 'cpu',
        proxyToWorker: true,
        output: { format: 'image/png', quality: 1 },
        progress: (key: string, current: number, total: number) => {
          const pct = total > 0 ? Math.min(99, Math.round((current / total) * 100)) : 30;
          setProgressPct(pct);
          setProgressText(
            key.includes('fetch') ? `Downloading fallback AI (${pct}%)...` : `Isolating subject (${pct}%)...`,
          );
        },
      });

      const cutoutBitmap = await createImageBitmap(resultBlob);
      const cutoutCanvas = document.createElement('canvas');
      cutoutCanvas.width = origBitmap.width;
      cutoutCanvas.height = origBitmap.height;
      const ctx = cutoutCanvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(origBitmap, 0, 0);
        ctx.globalCompositeOperation = 'destination-in';
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(cutoutBitmap, 0, 0, origBitmap.width, origBitmap.height);
        ctx.globalCompositeOperation = 'source-over';
      }
      maskCanvasRef.current = cutoutCanvas;
      origBitmap.close();
      cutoutBitmap.close();

      setPhase('ready');
      setProgressPct(100);
      await composeOutput('IS-Net Photo AI');
    } catch (err) {
      setPhase('ready');
      onError(err instanceof Error ? err.message : 'Photo AI background removal failed in this browser.');
    }
  }, [composeOutput, file, onError]);

  // Load original image once & auto-detect Logo/Solid BG vs Photo
  useEffect(() => {
    let cancelled = false;
    setPhase('loading');
    setProgressPct(0);
    setEngineMode(null);

    void (async () => {
      try {
        const bitmap = await createImageBitmap(file);
        if (cancelled) {
          bitmap.close();
          return;
        }
        const origCanvas = document.createElement('canvas');
        origCanvas.width = bitmap.width;
        origCanvas.height = bitmap.height;
        origCanvas.getContext('2d')?.drawImage(bitmap, 0, 0);
        bitmap.close();
        origCanvasRef.current = origCanvas;

        const origImg = new Image();
        origImg.src = origCanvas.toDataURL('image/png');
        await new Promise<void>((res) => {
          origImg.onload = () => res();
        });
        if (cancelled) return;
        origImgRef.current = origImg;

        const detection = detectSolidBackground(origCanvas);
        setKeyHex(detection.hex);
        if (detection.isSolidBg) {
          setAutoDetectedNote(`Solid background detected (${detection.hex}) — using instant Logo mode`);
          setEngineMode('logo');
        } else {
          setAutoDetectedNote('Complex photo detected — using MIT BiRefNet-lite Photo AI');
          setEngineMode('ai');
        }
      } catch (err) {
        if (!cancelled) onError(err instanceof Error ? err.message : 'Could not decode image.');
      }
    })();

    return () => {
      cancelled = true;
      setComposedUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  // Trigger selected engine once chosen or when mode switches
  useEffect(() => {
    if (!engineMode || !origCanvasRef.current) return;
    if (engineMode === 'logo') {
      void runLogoMode();
    } else {
      void runPhotoAiMode();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engineMode]);

  // Live re-key on Logo slider changes (instant < 100ms)
  useEffect(() => {
    if (engineMode === 'logo' && phase === 'ready' && origCanvasRef.current) {
      void runLogoMode();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keyHex, tolerance, feather, removeInterior]);

  // Re-compose studio background / export format
  useEffect(() => {
    if (phase === 'ready') {
      void composeOutput();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studioMode, bgColor, blurAmount, exportMime]);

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
      {/* 2-Mode Engine Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={engineMode === 'logo' ? 'primary' : 'secondary'}
            onClick={() => setEngineMode('logo')}
          >
            Logo / Solid BG (Instant)
          </Button>
          <Button
            size="sm"
            variant={engineMode === 'ai' ? 'primary' : 'secondary'}
            onClick={() => setEngineMode('ai')}
          >
            Photo AI (BiRefNet-lite)
          </Button>
        </div>
        {autoDetectedNote ? (
          <span className="font-mono text-[11px] text-ink-muted">{autoDetectedNote}</span>
        ) : null}
      </div>

      {phase === 'processing' || phase === 'loading' ? (
        <div className="space-y-2 rounded-xl border border-hairline bg-surface p-5">
          <div className="flex items-center justify-between text-xs font-medium text-ink-primary">
            <span>{progressText || 'Analyzing image...'}</span>
            <span className="font-mono">{progressPct}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-inset">
            <div
              className="h-full rounded-full bg-[#0071e7] transition-all duration-200"
              style={{ width: `${Math.max(8, progressPct)}%` }}
            />
          </div>
        </div>
      ) : null}

      {phase === 'ready' ? (
        <div className="space-y-3 rounded-xl border border-hairline bg-surface p-4">
          {engineMode === 'logo' ? (
            <div className="grid grid-cols-1 gap-3 rounded-lg border border-hairline bg-inset p-3 text-xs sm:grid-cols-4">
              <label className="flex flex-col gap-1 font-medium text-ink-muted">
                <span>BG Color to Remove</span>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={keyHex}
                    onChange={(e) => setKeyHex(e.target.value)}
                    className="h-7 w-10 cursor-pointer rounded border border-hairline bg-transparent"
                  />
                  <span className="font-mono text-ink-primary">{keyHex}</span>
                </div>
              </label>
              <label className="flex flex-col gap-1 font-medium text-ink-muted">
                <span>Tolerance ({tolerance})</span>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={tolerance}
                  onChange={(e) => setTolerance(Number(e.target.value))}
                />
              </label>
              <label className="flex flex-col gap-1 font-medium text-ink-muted">
                <span>Edge Smooth ({feather})</span>
                <input
                  type="range"
                  min={0}
                  max={40}
                  value={feather}
                  onChange={(e) => setFeather(Number(e.target.value))}
                />
              </label>
              <label className="flex items-center gap-2 self-end pb-1 font-medium text-ink-primary">
                <input
                  type="checkbox"
                  checked={removeInterior}
                  onChange={(e) => setRemoveInterior(e.target.checked)}
                />
                <span>Remove inside holes</span>
              </label>
            </div>
          ) : null}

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
            <Button size="sm" variant={viewCompare ? 'primary' : 'secondary'} onClick={() => setViewCompare((v) => !v)}>
              {viewCompare ? 'Studio Canvas' : 'Before / After Slider'}
            </Button>
          </div>

          {studioMode === 'solid' ? (
            <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
              <span>Background:</span>
              {['#FFFFFF', '#000000', '#0071e7', '#10B981', '#F8FAFC'].map((swatch) => (
                <button
                  key={swatch}
                  type="button"
                  aria-label={`Color ${swatch}`}
                  onClick={() => setBgColor(swatch)}
                  style={{ backgroundColor: swatch }}
                  className={`h-6 w-6 rounded-full border ${
                    bgColor === swatch ? 'ring-2 ring-[#0071e7] ring-offset-1' : 'border-hairline'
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
