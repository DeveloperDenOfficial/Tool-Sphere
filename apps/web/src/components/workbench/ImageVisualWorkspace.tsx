'use client';

import React, { useEffect, useRef, useState } from 'react';

interface RegionRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface InteractiveRegionSelectorProps {
  readonly file: File;
  readonly mode: 'crop' | 'blur';
  readonly region: RegionRect;
  readonly onChange: (rect: RegionRect) => void;
}

export function InteractiveRegionSelector({ file, mode, region, onChange }: InteractiveRegionSelectorProps) {
  const [srcUrl, setSrcUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 800, h: 600 });
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setSrcUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function toImageCoords(clientX: number, clientY: number): { x: number; y: number } | null {
    const el = imgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const relX = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const relY = Math.max(0, Math.min(rect.height, clientY - rect.top));
    return {
      x: Math.round((relX / rect.width) * naturalSize.w),
      y: Math.round((relY / rect.height) * naturalSize.h),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    const pt = toImageCoords(e.clientX, e.clientY);
    if (!pt) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragStart(pt);
    onChange({ x: pt.x, y: pt.y, width: 1, height: 1 });
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragStart) return;
    const pt = toImageCoords(e.clientX, e.clientY);
    if (!pt) return;
    const x = Math.min(dragStart.x, pt.x);
    const y = Math.min(dragStart.y, pt.y);
    const width = Math.max(8, Math.abs(pt.x - dragStart.x));
    const height = Math.max(8, Math.abs(pt.y - dragStart.y));
    onChange({ x, y, width, height });
  }

  function handlePointerUp() {
    setDragStart(null);
  }

  const pctLeft = naturalSize.w > 0 ? (region.x / naturalSize.w) * 100 : 0;
  const pctTop = naturalSize.h > 0 ? (region.y / naturalSize.h) * 100 : 0;
  const pctWidth = naturalSize.w > 0 ? Math.min(100 - pctLeft, (region.width / naturalSize.w) * 100) : 50;
  const pctHeight = naturalSize.h > 0 ? Math.min(100 - pctTop, (region.height / naturalSize.h) * 100) : 50;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span className="font-medium">
          Drag on image to select {mode === 'crop' ? 'crop area' : 'blur / redact area'}
        </span>
        <span className="font-mono text-[11px]">
          {region.width}×{region.height} at ({region.x}, {region.y})
        </span>
      </div>
      {srcUrl ? (
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          className="relative inline-block max-h-64 touch-none cursor-crosshair select-none overflow-hidden rounded-lg border border-hairline bg-surface"
        >
          <img
            ref={imgRef}
            src={srcUrl}
            alt="Interactive selection canvas"
            draggable={false}
            onLoad={(e) => {
              const img = e.currentTarget;
              const w = img.naturalWidth || 800;
              const h = img.naturalHeight || 600;
              setNaturalSize({ w, h });
              onChange({
                x: Math.round(w * 0.1),
                y: Math.round(h * 0.1),
                width: Math.max(16, Math.round(w * 0.6)),
                height: Math.max(16, Math.round(h * 0.6)),
              });
            }}
            className="block max-h-64 w-auto max-w-full object-contain"
          />
          <div
            aria-hidden="true"
            style={{
              left: `${pctLeft}%`,
              top: `${pctTop}%`,
              width: `${pctWidth}%`,
              height: `${pctHeight}%`,
            }}
            className={`pointer-events-none absolute border-2 ${
              mode === 'crop'
                ? 'border-[#0071e7] bg-[#0071e7]/15'
                : 'border-[#E11D48] bg-[#E11D48]/20 backdrop-blur-[2px]'
            }`}
          />
        </div>
      ) : null}
    </div>
  );
}

interface BeforeAfterCompareProps {
  readonly originalFile: File;
  readonly processedUrl: string;
  readonly summary: string;
}

export function BeforeAfterCompare({ originalFile, processedUrl, summary }: BeforeAfterCompareProps) {
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [splitPct, setSplitPct] = useState(50);

  useEffect(() => {
    const url = URL.createObjectURL(originalFile);
    setOriginalUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [originalFile]);

  return (
    <div className="space-y-2 rounded-lg border border-hairline bg-inset p-3">
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span className="font-mono">Before / After Comparison</span>
        <span className="font-mono text-[11px]">{splitPct}%</span>
      </div>
      <div className="relative mx-auto flex max-h-60 w-fit items-center justify-center overflow-hidden rounded-md border border-hairline bg-surface">
        <img src={processedUrl} alt="Processed output" className="block max-h-60 w-auto max-w-full object-contain" />
        {originalUrl ? (
          <img
            src={originalUrl}
            alt="Original input"
            style={{ clipPath: `inset(0 ${100 - splitPct}% 0 0)` }}
            className="pointer-events-none absolute inset-0 h-full w-full object-contain"
          />
        ) : null}
        <div
          aria-hidden="true"
          style={{ left: `${splitPct}%` }}
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#0071e7] shadow"
        />
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={splitPct}
        aria-label="Before and after comparison slider"
        onChange={(e) => setSplitPct(Number(e.target.value))}
        className="w-full"
      />
      <p className="text-center font-mono text-xs text-ink-muted">{summary}</p>
    </div>
  );
}
