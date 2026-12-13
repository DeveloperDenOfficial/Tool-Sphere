'use client';

import React, { useEffect, useState } from 'react';
import { imagesToPdfTool } from '@toolsphere/tools';
import { Button } from '@toolsphere/ui';

export interface PdfPageThumb {
  readonly pageIndex: number; // 0-based
  readonly dataUrl: string;
  readonly width: number;
  readonly height: number;
}

let pdfjsPromise: Promise<typeof import('pdfjs-dist')> | null = null;

async function getPdfJs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import('pdfjs-dist').then((mod) => {
      mod.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
      return mod;
    });
  }
  return pdfjsPromise;
}

export async function renderPdfThumbnails(file: File, maxPages = 36): Promise<{ thumbs: PdfPageThumb[]; totalPages: number }> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const totalPages = doc.numPages;
  const count = Math.min(totalPages, maxPages);
  const thumbs: PdfPageThumb[] = [];

  for (let i = 1; i <= count; i++) {
    const page = await doc.getPage(i);
    const viewport = page.getViewport({ scale: 0.35 });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvas, canvasContext: ctx, viewport }).promise;
      thumbs.push({
        pageIndex: i - 1,
        dataUrl: canvas.toDataURL('image/jpeg', 0.75),
        width: canvas.width,
        height: canvas.height,
      });
    }
  }
  return { thumbs, totalPages };
}

export async function deepCompressPdf(file: File, quality: number): Promise<Uint8Array> {
  const pdfjs = await getPdfJs();
  const data = new Uint8Array(await file.arrayBuffer());
  const srcDoc = await pdfjs.getDocument({ data }).promise;
  const jpgImages: Array<{ bytes: Uint8Array; mime: 'image/jpeg' }> = [];

  const scale = quality >= 0.75 ? 1.5 : quality >= 0.5 ? 1.25 : 1.0;

  for (let i = 1; i <= srcDoc.numPages; i++) {
    const page = await srcDoc.getPage(i);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.floor(viewport.width));
    canvas.height = Math.max(1, Math.floor(viewport.height));
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport }).promise;

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) continue;
    jpgImages.push({ bytes: new Uint8Array(await blob.arrayBuffer()), mime: 'image/jpeg' });
  }

  if (jpgImages.length === 0) {
    throw new Error('Could not render any PDF pages for compression.');
  }
  const res = await imagesToPdfTool.run({ images: jpgImages });
  return res.pdf;
}

interface PdfPageSelectorProps {
  readonly file: File;
  readonly mode: 'split' | 'rotate-reorder';
  readonly selectedIndices: number[];
  readonly onSelectedIndicesChange: (indices: number[]) => void;
  readonly pageOrder: number[];
  readonly onPageOrderChange: (order: number[]) => void;
  readonly rotateDeg: '0' | '90' | '180' | '270';
}

export function PdfPageSelector({
  file,
  mode,
  selectedIndices,
  onSelectedIndicesChange,
  pageOrder,
  onPageOrderChange,
  rotateDeg,
}: PdfPageSelectorProps) {
  const [thumbs, setThumbs] = useState<PdfPageThumb[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    renderPdfThumbnails(file)
      .then(({ thumbs: rendered, totalPages: total }) => {
        if (cancelled) return;
        setThumbs(rendered);
        setTotalPages(total);
        if (pageOrder.length === 0) {
          onPageOrderChange(Array.from({ length: total }, (_, i) => i));
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not render PDF preview.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  if (loading) {
    return (
      <div className="rounded-lg border border-hairline bg-surface p-4 text-center font-mono text-xs text-ink-muted">
        Rendering visual page thumbnails...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-hairline bg-surface p-3 text-xs text-ink-muted">
        Preview unavailable ({error}). You can still use the page controls below.
      </div>
    );
  }

  const thumbByIndex = new Map(thumbs.map((t) => [t.pageIndex, t]));
  const displayOrder = mode === 'rotate-reorder' && pageOrder.length > 0 ? pageOrder : thumbs.map((t) => t.pageIndex);

  function toggleSplitPage(idx: number) {
    if (selectedIndices.includes(idx)) {
      onSelectedIndicesChange(selectedIndices.filter((i) => i !== idx));
    } else {
      onSelectedIndicesChange([...selectedIndices, idx].sort((a, b) => a - b));
    }
  }

  function movePage(pos: number, delta: -1 | 1) {
    const target = pos + delta;
    if (target < 0 || target >= displayOrder.length) return;
    const next = [...displayOrder];
    const item = next[pos]!;
    next[pos] = next[target]!;
    next[target] = item;
    onPageOrderChange(next);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs text-ink-muted">
        <span className="font-medium">
          {mode === 'split'
            ? `Click pages to extract (${selectedIndices.length} selected of ${totalPages})`
            : `Reorder or rotate ${totalPages} pages`}
        </span>
        {mode === 'split' ? (
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => onSelectedIndicesChange(Array.from({ length: totalPages }, (_, i) => i))}
            >
              All
            </Button>
            <Button size="sm" onClick={() => onSelectedIndicesChange([])}>
              None
            </Button>
          </div>
        ) : null}
      </div>

      <div className="grid max-h-72 grid-cols-3 gap-2 overflow-y-auto rounded-lg border border-hairline bg-surface p-2 sm:grid-cols-4">
        {displayOrder.slice(0, 36).map((pageIdx, pos) => {
          const thumb = thumbByIndex.get(pageIdx);
          if (!thumb) return null;
          const isSelected = selectedIndices.includes(pageIdx);
          return (
            <div
              key={`${pageIdx}-${pos}`}
              onClick={() => (mode === 'split' ? toggleSplitPage(pageIdx) : undefined)}
              className={`group relative flex flex-col items-center gap-1 rounded-lg border p-1.5 transition-all ${
                mode === 'split' ? 'cursor-pointer' : ''
              } ${
                mode === 'split' && isSelected
                  ? 'border-[#0071e7] bg-[#EFF6FF] ring-2 ring-[#0071e7]/25 dark:bg-[#1E3A8A]/30'
                  : 'border-hairline bg-inset hover:border-[#0071e7]/60'
              }`}
            >
              <div className="flex h-24 w-full items-center justify-center overflow-hidden rounded bg-white">
                <img
                  src={thumb.dataUrl}
                  alt={`Page ${pageIdx + 1}`}
                  style={
                    mode === 'rotate-reorder'
                      ? { transform: `rotate(${rotateDeg}deg)`, transition: 'transform 150ms ease' }
                      : undefined
                  }
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <div className="flex w-full items-center justify-between px-0.5 font-mono text-[10px] text-ink-muted">
                <span>p.{pageIdx + 1}</span>
                {mode === 'split' && isSelected ? (
                  <span className="font-semibold text-[#0071e7]">✓</span>
                ) : null}
                {mode === 'rotate-reorder' ? (
                  <span className="flex gap-1">
                    <button
                      type="button"
                      disabled={pos === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        movePage(pos, -1);
                      }}
                      className="rounded px-1 hover:bg-surface disabled:opacity-30"
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      disabled={pos === displayOrder.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        movePage(pos, 1);
                      }}
                      className="rounded px-1 hover:bg-surface disabled:opacity-30"
                    >
                      →
                    </button>
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
