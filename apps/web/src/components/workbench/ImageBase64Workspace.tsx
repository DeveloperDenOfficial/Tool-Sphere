'use client';

import { Button } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useState } from 'react';

export function ImageBase64Workspace() {
  const [dataUri, setDataUri] = useState('');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [mode, setMode] = useState<'uri' | 'css' | 'html'>('uri');
  const [copied, setCopied] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setError(`"${file.name}" exceeds the 15 MB image limit.`);
      return;
    }
    setError(null);
    setFileName(file.name);
    setFileSize(file.size);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setDataUri(reader.result);
    };
    reader.onerror = () => {
      setError('Failed to read image file.');
    };
    reader.readAsDataURL(file);
  };

  const formatted =
    !dataUri
      ? ''
      : mode === 'css'
        ? `background-image: url("${dataUri}");`
        : mode === 'html'
          ? `<img src="${dataUri}" alt="${fileName || 'image'}" />`
          : dataUri;

  const copy = async () => {
    if (!formatted) return;
    await navigator.clipboard.writeText(formatted);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-hairline bg-surface p-5 lg:grid-cols-2">
        <div className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-ink-muted">Choose Image (processed locally · max 15 MB)</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleFile(e.target.files?.[0])}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-xs"
            />
          </label>
          {error ? (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600 dark:text-red-400">
              {error}
            </div>
          ) : null}

          {dataUri ? (
            <div className="space-y-2 rounded-xl border border-hairline bg-inset p-3 text-center">
              <img src={dataUri} alt={fileName} className="mx-auto max-h-52 rounded-lg object-contain" />
              <div className="font-mono text-[11px] text-ink-muted">
                {fileName} · {(fileSize / 1024).toFixed(1)} KB → {(dataUri.length / 1024).toFixed(1)} KB Base64
              </div>
            </div>
          ) : (
            <div className="grid h-48 place-items-center rounded-xl border border-dashed border-hairline bg-inset text-sm text-ink-muted">
              Select PNG, JPG, WebP, or SVG to encode.
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {(['uri', 'css', 'html'] as const).map((m) => (
                <Button key={m} size="sm" variant={mode === m ? 'primary' : 'secondary'} onClick={() => setMode(m)}>
                  {m === 'uri' ? 'Data URI' : m.toUpperCase()}
                </Button>
              ))}
            </div>
            <Button size="sm" variant="primary" disabled={!formatted} onClick={() => void copy()}>
              {copied ? 'Copied!' : 'Copy'}
            </Button>
          </div>
          <textarea
            readOnly
            value={formatted}
            placeholder="Encoded Base64 output will appear here..."
            className="h-60 w-full rounded-xl border border-hairline bg-inset p-3 font-mono text-xs text-ink-primary outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-hairline bg-surface px-4 py-3 text-xs">
        <span className="font-semibold text-ink-muted">Next step:</span>
        <Link href="/tools/compress-image" className="rounded-full border border-hairline bg-inset px-3 py-1 font-semibold hover:border-[#2563EB]">
          Compress Image First →
        </Link>
        <Link href="/tools/svg-to-png-converter" className="rounded-full border border-hairline bg-inset px-3 py-1 font-semibold hover:border-[#2563EB]">
          SVG to PNG/WebP →
        </Link>
      </div>
    </div>
  );
}
