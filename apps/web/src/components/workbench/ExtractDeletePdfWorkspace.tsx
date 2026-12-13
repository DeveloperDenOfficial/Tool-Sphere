'use client';

import { extractDeletePdfTool } from '@toolsphere/tools';
import { Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useState } from 'react';

function parsePages(raw: string): number[] {
  const out: number[] = [];
  for (const part of raw.split(',')) {
    const t = part.trim();
    if (!t) continue;
    if (t.includes('-')) {
      const parts = t.split('-');
      const a = Number.parseInt((parts[0] ?? '').trim(), 10);
      const b = Number.parseInt((parts[1] ?? '').trim(), 10);
      if (Number.isFinite(a) && Number.isFinite(b) && a >= 1 && b >= a) {
        for (let i = a; i <= Math.min(b, a + 500); i++) out.push(i - 1);
      }
    } else {
      const p = Number.parseInt(t, 10);
      if (Number.isFinite(p) && p >= 1) out.push(p - 1);
    }
  }
  return Array.from(new Set(out));
}

export function ExtractDeletePdfWorkspace() {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<'extract' | 'delete'>('extract');
  const [range, setRange] = useState('1');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultInfo, setResultInfo] = useState<{ url: string; pages: number; name: string } | null>(null);

  async function run() {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const indices = parsePages(range);
      if (indices.length === 0) throw new Error('Enter at least one valid page number (e.g. 1, 3-5).');
      const res = await extractDeletePdfTool.run({ file: bytes, mode, pageIndices: indices });
      const blob = new Blob([res.pdf as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      setResultInfo((prev) => {
        if (prev) URL.revokeObjectURL(prev.url);
        return {
          url,
          pages: res.pageCount,
          name: `${mode === 'extract' ? 'extracted' : 'cleaned'}-${file.name}`,
        };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process PDF.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-4 rounded-2xl border border-hairline bg-surface p-5">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-ink-muted">Choose PDF File (100% local in browser)</span>
          <input
            type="file"
            accept="application/pdf"
            onChange={(e) => {
              const selected = e.target.files?.[0] ?? null;
              if (selected && selected.size > 25 * 1024 * 1024) {
                setFile(null);
                setError(`"${selected.name}" exceeds the 25 MB PDF limit.`);
                setResultInfo(null);
                return;
              }
              setFile(selected);
              setResultInfo(null);
              setError(null);
            }}
            className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-xs"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <span className="block text-xs font-semibold text-ink-muted">Action Mode</span>
            <div className="flex gap-2">
              <Button size="sm" variant={mode === 'extract' ? 'primary' : 'secondary'} onClick={() => setMode('extract')}>
                Extract (Keep)
              </Button>
              <Button size="sm" variant={mode === 'delete' ? 'primary' : 'secondary'} onClick={() => setMode('delete')}>
                Delete (Remove)
              </Button>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-ink-muted">Page Numbers / Ranges</span>
            <input
              type="text"
              value={range}
              onChange={(e) => setRange(e.target.value)}
              placeholder="e.g. 1, 3-5, 8"
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs outline-none focus:border-[#0071e7]"
            />
          </label>
        </div>

        {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" size="sm" disabled={!file || busy} onClick={() => void run()}>
            {busy ? 'Processing...' : mode === 'extract' ? 'Extract Pages' : 'Delete Pages'}
          </Button>
          {resultInfo ? (
            <a
              href={resultInfo.url}
              download={resultInfo.name}
              className="inline-flex items-center rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
            >
              Download PDF ({resultInfo.pages} pages)
            </a>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-hairline bg-surface px-4 py-3 text-xs">
        <span className="font-semibold text-ink-muted">Next step:</span>
        <Link href="/tools/compress-pdf" className="rounded-full border border-hairline bg-inset px-3 py-1 font-semibold hover:border-[#0071e7]">
          Compress PDF →
        </Link>
        <Link href="/tools/watermark-pdf" className="rounded-full border border-hairline bg-inset px-3 py-1 font-semibold hover:border-[#0071e7]">
          Add Watermark →
        </Link>
        <Link href="/tools/add-pdf-page-numbers" className="rounded-full border border-hairline bg-inset px-3 py-1 font-semibold hover:border-[#0071e7]">
          Add Page Numbers →
        </Link>
      </div>
    </div>
  );
}
