'use client';

import {
  base64Tool,
  caseConverterTool,
  chmodCalculatorTool,
  colorConverterTool,
  compressPdfTool,
  cronExplainerTool,
  csvJsonTool,
  hashGeneratorTool,
  htmlMarkdownTool,
  jsonFormatterTool,
  jwtDecoderTool,
  markdownPreviewTool,
  mergePdfTool,
  pageNumbersPdfTool,
  passwordGeneratorTool,
  qrGeneratorTool,
  regexTesterTool,
  robotsSitemapValidatorTool,
  slugGeneratorTool,
  sqlFormatterTool,
  stripPdfMetadataTool,
  timestampConverterTool,
  urlEncodeTool,
  uuidGeneratorTool,
  watermarkPdfTool,
  wordCounterTool,
  xmlFormatterTool,
  yamlJsonTool,
  type ToolMetadata,
} from '@toolsphere/tools';
import { Badge, Button, Notice } from '@toolsphere/ui';
import React, { useEffect, useRef, useState } from 'react';

const RECENT_STORAGE_KEY = 'ts-recent-tool-slugs';

function recordRecentTool(slug: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    const list = Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && item !== slug)
      : [];
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify([slug, ...list].slice(0, 8)));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface ToolWorkbenchProps {
  readonly tool: ToolMetadata;
}

const SAMPLE_BY_SLUG: Record<string, string> = {
  'json-formatter': '{"service":"toolsphere","browserFirst":true,"limits":{"freeMb":25,"proMb":100}}',
  'base64-encode-decode': 'Tool Sphere Precision Workbench',
  'url-encode-decode': 'https://toolsphere.app/?q=json formatter&tier=free',
  'hash-generator': 'toolsphere.app',
  'jwt-decoder': 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c2VyXzEiLCJwbGFuIjoiZnJlZSJ9.sig',
  'regex-tester': 'Order #1042 shipped on 2026-12-09 for $49.00',
  'timestamp-converter': '1765290000',
  'cron-explainer': '*/15 * * * *',
  'word-character-counter': 'Tool Sphere runs fast, private utilities directly in your browser.',
  'case-converter': 'precisionWorkbenchTools',
  'slug-generator': 'Precision Workbench Tools 2026!',
  'markdown-live-preview': '# Tool Sphere\n\nFast **browser-first** utilities with `zero` redirects.',
  'color-converter': '#E5461E',
  'robots-sitemap-validator': 'User-agent: *\nDisallow: /admin\nSitemap: https://toolsphere.app/sitemap.xml',
  'qr-code-generator': 'https://toolsphere.app',
  'csv-json-converter': 'name,role,tier\nAlice,Admin,Pro\nBob,Member,Free',
  'yaml-json-converter': '{"service":"toolsphere","port":4000,"ssl":true}',
  'xml-formatter': '<urlset><url><loc>https://toolsphere.app/</loc></url></urlset>',
  'sql-formatter': 'select id, email, created_at from users where is_active = true order by created_at desc limit 25',
  'html-markdown-converter': '<h1>Tool Sphere</h1><p>Fast <strong>browser-first</strong> utilities.</p>',
  'chmod-calculator': '755',
  'ai-text-summarizer': 'Tool Sphere is a privacy-first online utility platform running PDF, image, developer, and SEO tools locally in your browser.',
  'ai-paraphraser': 'Our team ships reliable software by writing clear tests and keeping architecture boundaries clean.',
  'ai-grammar-fixer': 'The system have several issue when user upload large file without checking limits first.',
  'ai-email-writer': 'Follow up with client about Q1 launch timeline, confirm Friday review call at 2pm.',
  'ai-seo-meta-writer': 'Compress, merge, and split PDFs locally in your browser without uploading sensitive files to external servers.',
  'ai-code-explainer': 'const res = await Promise.all(items.map((x) => fetch(x.url).then((r) => r.json())));',
};

export function ToolWorkbench({ tool }: ToolWorkbenchProps) {
  const isFileTool = tool.categorySlug === 'pdf-document' || tool.categorySlug === 'image-photography';
  const isAiTool = tool.executionMethod === 'AI';
  const [input, setInput] = useState(SAMPLE_BY_SLUG[tool.slug] ?? '');
  const [files, setFiles] = useState<File[]>([]);
  const [output, setOutput] = useState('');
  const [downloadBlob, setDownloadBlob] = useState<{ blob: Blob; filename: string } | null>(null);
  const [status, setStatus] = useState<'idle' | 'running' | 'complete' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [sizeStats, setSizeStats] = useState<{ beforeBytes: number; afterBytes: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    recordRecentTool(tool.slug);
  }, [tool.slug]);

  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';
  const maxMb = tool.categorySlug === 'pdf-document' ? 25 : 15;

  function handleFilesSelected(incoming: File[]) {
    if (incoming.length === 0) return;
    const oversized = incoming.find((f) => f.size > maxMb * 1024 * 1024);
    if (oversized) {
      setErrorMsg(`"${oversized.name}" exceeds the ${maxMb} MB Free tier limit. Please choose a smaller file.`);
      setStatus('error');
      return;
    }
    if (tool.categorySlug === 'image-photography') {
      const invalidImage = incoming.find((f) => !f.type.startsWith('image/'));
      if (invalidImage) {
        setErrorMsg(`"${invalidImage.name}" is not a supported image file.`);
        setStatus('error');
        return;
      }
    }
    setErrorMsg(null);
    setDownloadBlob(null);
    setOutput('');
    setSizeStats(null);
    setStatus('idle');
    setFiles(incoming);
  }

  function handleReset() {
    setFiles([]);
    setOutput('');
    setDownloadBlob(null);
    setSizeStats(null);
    setErrorMsg(null);
    setStatus('idle');
  }

  async function handleRun() {
    setStatus('running');
    setErrorMsg(null);
    setDownloadBlob(null);
    setSizeStats(null);
    recordRecentTool(tool.slug);
    try {
      if (isFileTool) {
        if (files.length === 0) throw new Error('Select at least one file before running.');
        const oversized = files.find((f) => f.size > maxMb * 1024 * 1024);
        if (oversized) {
          throw new Error(`"${oversized.name}" exceeds the ${maxMb} MB Free tier limit.`);
        }
        // PDF / Image file handling continues below...
        if (tool.canonicalId === 'pdf.merge') {
          const buffers = await Promise.all(files.map(async (f) => new Uint8Array(await f.arrayBuffer())));
          const res = await mergePdfTool.run({ files: buffers });
          const blob = new Blob([new Uint8Array(res.pdf)], { type: 'application/pdf' });
          const totalInputBytes = files.reduce((sum, f) => sum + f.size, 0);
          setDownloadBlob({ blob, filename: 'merged.pdf' });
          setSizeStats({ beforeBytes: totalInputBytes, afterBytes: blob.size });
          setOutput(`Merged ${files.length} files (${res.pageCount} pages, ${blob.size} bytes).`);
        } else if (tool.canonicalId === 'pdf.compress') {
          const buf = new Uint8Array(await files[0]!.arrayBuffer());
          const res = await compressPdfTool.run({ file: buf });
          const blob = new Blob([new Uint8Array(res.pdf)], { type: 'application/pdf' });
          setDownloadBlob({ blob, filename: `compressed-${files[0]!.name}` });
          setSizeStats({ beforeBytes: res.originalBytes, afterBytes: res.outputBytes });
          setOutput(`Original: ${res.originalBytes} bytes\nCompressed: ${res.outputBytes} bytes`);
        } else if (tool.canonicalId === 'pdf.watermark') {
          const buf = new Uint8Array(await files[0]!.arrayBuffer());
          const res = await watermarkPdfTool.run({ file: buf, text: 'CONFIDENTIAL', opacity: 0.25 });
          const blob = new Blob([new Uint8Array(res.pdf)], { type: 'application/pdf' });
          setDownloadBlob({ blob, filename: `watermarked-${files[0]!.name}` });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: blob.size });
          setOutput(`Added watermark across ${res.pageCount} pages (${blob.size} bytes).`);
        } else if (tool.canonicalId === 'pdf.page-numbers') {
          const buf = new Uint8Array(await files[0]!.arrayBuffer());
          const res = await pageNumbersPdfTool.run({ file: buf });
          const blob = new Blob([new Uint8Array(res.pdf)], { type: 'application/pdf' });
          setDownloadBlob({ blob, filename: `numbered-${files[0]!.name}` });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: blob.size });
          setOutput(`Numbered ${res.pageCount} pages (${blob.size} bytes).`);
        } else if (tool.canonicalId === 'pdf.metadata') {
          const buf = new Uint8Array(await files[0]!.arrayBuffer());
          const res = await stripPdfMetadataTool.run({ file: buf });
          const blob = new Blob([new Uint8Array(res.pdf)], { type: 'application/pdf' });
          setDownloadBlob({ blob, filename: `clean-${files[0]!.name}` });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: blob.size });
          setOutput(`Stripped metadata (previous title: ${res.previousTitle ?? 'none'}, author: ${res.previousAuthor ?? 'none'}).`);
        } else {
          setOutput(`Ready: ${files.map((f) => `${f.name} (${f.size} bytes)`).join(', ')}`);
        }
        setStatus('complete');
        return;
      }

      if (isAiTool) {
        const res = await fetch(`${apiUrl}/tools/ai/run`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            toolSlug: tool.slug,
            prompt: input,
            idempotencyKey: globalThis.crypto.randomUUID(),
          }),
        });
        if (!res.ok) {
          const errBody = (await res.json().catch(() => ({}))) as { message?: string };
          throw new Error(
            res.status === 401
              ? 'Sign in at /auth to run credit-metered AI tools.'
              : (errBody.message ?? `AI execution failed (${res.status})`),
          );
        }
        const data = (await res.json()) as { output: unknown; model: string; creditCost: number };
        setOutput(JSON.stringify(data.output, null, 2));
        setStatus('complete');
        return;
      }

      switch (tool.canonicalId) {
        case 'dev.json-formatter': {
          const res = await jsonFormatterTool.run({ raw: input, mode: 'format', indent: 2 });
          setOutput(res.output);
          break;
        }
        case 'dev.base64': {
          const res = await base64Tool.run({ text: input, action: 'encode' });
          setOutput(res.output);
          break;
        }
        case 'dev.url-encode': {
          const res = await urlEncodeTool.run({ text: input, action: 'encode' });
          setOutput(res.output);
          break;
        }
        case 'dev.hash-generator': {
          const res = await hashGeneratorTool.run({ text: input, algorithm: 'SHA-256' });
          setOutput(`SHA-256:\n${res.hex}`);
          break;
        }
        case 'dev.jwt-decoder': {
          const res = await jwtDecoderTool.run({ token: input });
          setOutput(JSON.stringify(res, null, 2));
          break;
        }
        case 'dev.regex-tester': {
          const res = await regexTesterTool.run({ pattern: '\\d+', flags: 'g', text: input });
          setOutput(JSON.stringify(res, null, 2));
          break;
        }
        case 'dev.uuid-generator': {
          const res = await uuidGeneratorTool.run({ count: 5 });
          setOutput(res.uuids.join('\n'));
          break;
        }
        case 'dev.timestamp-converter': {
          const res = await timestampConverterTool.run({ value: input });
          setOutput(JSON.stringify(res, null, 2));
          break;
        }
        case 'dev.cron-explainer': {
          const res = await cronExplainerTool.run({ expression: input });
          setOutput(res.summary);
          break;
        }
        case 'text.word-counter': {
          const res = await wordCounterTool.run({ text: input });
          setOutput(JSON.stringify(res, null, 2));
          break;
        }
        case 'text.case-converter': {
          const res = await caseConverterTool.run({ text: input, target: 'kebab' });
          setOutput(res.output);
          break;
        }
        case 'text.slug-generator': {
          const res = await slugGeneratorTool.run({ text: input, separator: '-' });
          setOutput(res.slug);
          break;
        }
        case 'text.markdown-preview': {
          const res = await markdownPreviewTool.run({ markdown: input });
          setOutput(res.html);
          break;
        }
        case 'calc.color-converter': {
          const res = await colorConverterTool.run({ hex: input.trim() });
          setOutput(JSON.stringify(res, null, 2));
          break;
        }
        case 'seo.robots-sitemap-validator': {
          const res = await robotsSitemapValidatorTool.run({ kind: 'robots', content: input });
          setOutput(JSON.stringify(res, null, 2));
          break;
        }
        case 'prod.password-generator': {
          const res = await passwordGeneratorTool.run({ length: 24, symbols: true });
          setOutput(res.password);
          break;
        }
        case 'prod.qr-generator': {
          const res = await qrGeneratorTool.run({ content: input || 'https://toolsphere.app', margin: 2 });
          const blob = new Blob([res.svg], { type: 'image/svg+xml' });
          setDownloadBlob({ blob, filename: 'qrcode.svg' });
          setOutput(res.svg);
          break;
        }
        case 'dev.csv-json': {
          const res = await csvJsonTool.run({ raw: input, direction: 'csv-to-json' });
          setOutput(res.output);
          break;
        }
        case 'dev.yaml-json': {
          const res = await yamlJsonTool.run({ raw: input, direction: 'json-to-yaml' });
          setOutput(res.output);
          break;
        }
        case 'dev.xml-formatter': {
          const res = await xmlFormatterTool.run({ xml: input });
          setOutput(res.output);
          break;
        }
        case 'dev.sql-formatter': {
          const res = await sqlFormatterTool.run({ sql: input });
          setOutput(res.output);
          break;
        }
        case 'dev.html-markdown': {
          const res = await htmlMarkdownTool.run({ html: input });
          setOutput(res.markdown);
          break;
        }
        case 'dev.chmod-calculator': {
          const res = await chmodCalculatorTool.run({ octal: input.trim() });
          setOutput(JSON.stringify(res, null, 2));
          break;
        }
        default:
          setOutput(JSON.stringify({ tool: tool.canonicalId, input }, null, 2));
      }
      setStatus('complete');
      void fetch(`${apiUrl}/workspace/executions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ toolSlug: tool.slug, status: 'COMPLETE' }),
      }).catch(() => undefined);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Execution failed.');
      setStatus('error');
    }
  }

  async function handleCopy() {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  async function handleSave() {
    if (!output) return;
    const res = await fetch(`${apiUrl}/workspace/saved-items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        toolSlug: tool.slug,
        title: `${tool.name} (${new Date().toISOString().slice(0, 10)})`,
        payload: { output: output.slice(0, 4000) },
      }),
    }).catch(() => null);
    if (res?.ok) {
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2000);
    }
  }

  function handleDownload() {
    const blob = downloadBlob?.blob ?? new Blob([output], { type: 'text/plain;charset=utf-8' });
    const filename = downloadBlob?.filename ?? `${tool.slug}-output.txt`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  const hasInput = isFileTool ? files.length > 0 : input.trim().length > 0;
  const computedBeforeBytes =
    sizeStats?.beforeBytes ?? (isFileTool ? files.reduce((sum, f) => sum + f.size, 0) : new TextEncoder().encode(input).byteLength);
  const computedAfterBytes =
    sizeStats?.afterBytes ?? (downloadBlob ? downloadBlob.blob.size : new TextEncoder().encode(output).byteLength);
  const savedPercent =
    computedBeforeBytes > 0 && computedAfterBytes < computedBeforeBytes
      ? Math.round(((computedBeforeBytes - computedAfterBytes) / computedBeforeBytes) * 100)
      : 0;

  return (
    <div className="space-y-5 pb-32 sm:pb-0">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <div className="text-xs font-medium text-ink-muted">{tool.categorySlug}</div>
          <h1 className="font-display text-2xl font-bold tracking-tight">{tool.name}</h1>
          <p className="mt-1 text-sm text-ink-muted">{tool.shortDescription}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="teal">
            {isAiTool
              ? 'AI · 1 credit / run'
              : tool.executionMethod === 'SERVER'
                ? 'Server · SSRF-safe'
                : 'Browser-only · No upload'}
          </Badge>
          {isFileTool ? <Badge className="font-mono">Max {maxMb} MB · Free</Badge> : null}
          <Button variant="primary" onClick={handleRun} disabled={status === 'running'} className="hidden sm:inline-flex">
            {status === 'running' ? 'Running...' : `Run ${tool.name}`}
          </Button>
        </div>
      </div>

      {/* Standardized 3-step TinyTools flow */}
      <ol
        aria-label="Tool progress"
        className="grid grid-cols-3 gap-2 rounded-lg border border-hairline bg-surface p-2 text-xs"
      >
        {[
          {
            step: '1',
            label: isFileTool ? 'Upload' : 'Input',
            state: status === 'complete' || hasInput ? 'done' : 'active',
          },
          {
            step: '2',
            label: 'Configure & Run',
            state: status === 'complete' ? 'done' : status === 'running' || hasInput ? 'active' : 'pending',
          },
          {
            step: '3',
            label: 'Download',
            state: status === 'complete' ? 'done' : 'pending',
          },
        ].map((item) => (
          <li
            key={item.step}
            className={`flex items-center gap-2 rounded-md px-2.5 py-2 font-medium transition-colors ${
              item.state === 'done'
                ? 'bg-[#ECFDF5] text-[#047857] dark:bg-[#064E3B]/35 dark:text-[#34D399]'
                : item.state === 'active'
                  ? 'bg-signal/10 text-signal'
                  : 'text-ink-muted'
            }`}
          >
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current font-mono text-[11px] font-semibold">
              {item.state === 'done' ? '✓' : item.step}
            </span>
            <span className="truncate">{item.label}</span>
          </li>
        ))}
      </ol>

      {status === 'complete' ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#10B981]/40 bg-[#ECFDF5] px-4 py-4 text-sm text-[#065F46] dark:border-[#10B981]/30 dark:bg-[#064E3B]/25 dark:text-[#A7F3D0]">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center rounded-md bg-[#10B981]/15 px-2.5 py-1 font-mono text-xs font-semibold text-[#047857] dark:text-[#34D399]">
              {isFileTool ? 'Your file is ready!' : 'Complete'}
            </span>
            <span className="font-mono text-xs">
              {formatBytes(computedBeforeBytes)} → {formatBytes(computedAfterBytes)}
            </span>
            {savedPercent > 0 ? (
              <span className="rounded-md bg-[#047857] px-2 py-0.5 font-mono text-xs font-semibold text-white">
                -{savedPercent}% Smaller
              </span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {downloadBlob ? (
              <Button size="md" variant="primary" onClick={handleDownload} className="rounded-xl px-6">
                Download Result
              </Button>
            ) : (
              <Button size="md" variant="primary" onClick={handleCopy} disabled={!output} className="rounded-xl px-6">
                {copied ? 'Copied' : 'Copy Output'}
              </Button>
            )}
            {isFileTool ? (
              <Button size="sm" onClick={handleReset}>
                Process Another File
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {status === 'error' && errorMsg ? (
        <Notice
          tone="error"
          title="Error"
          action={
            <div className="flex items-center gap-2">
              <Button size="sm" variant="primary" onClick={handleRun}>
                Try Again
              </Button>
              <Button size="sm" onClick={() => setStatus('idle')}>
                Dismiss
              </Button>
            </div>
          }
        >
          {errorMsg}
        </Notice>
      ) : null}

      {isFileTool && files.length === 0 ? (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFilesSelected(Array.from(e.dataTransfer.files ?? []));
          }}
          className="flex min-h-[300px] flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-control bg-surface p-8 text-center transition-colors hover:border-[#2563EB]"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple={tool.canonicalId === 'pdf.merge' || tool.canonicalId === 'pdf.images-to-pdf'}
            accept={tool.categorySlug === 'pdf-document' ? 'application/pdf,image/*' : 'image/*'}
            onChange={(e) => handleFilesSelected(Array.from(e.target.files ?? []))}
            className="hidden"
          />
          <Button
            variant="primary"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl px-8 py-3.5 text-base"
          >
            {tool.categorySlug === 'pdf-document' ? 'Select PDF File' : 'Select Image'}
          </Button>
          <p className="text-sm font-medium text-ink-primary">or drag and drop here</p>
          <p className="font-mono text-xs text-ink-muted">
            {tool.categorySlug === 'pdf-document' ? 'PDF' : 'Image'} up to {maxMb} MB · Processed locally in your browser
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-hairline bg-surface lg:grid-cols-2">
          <div className="flex min-h-[320px] flex-col gap-3 p-4">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <span>Input</span>
              {!isFileTool ? (
                <Button
                  size="sm"
                  onClick={() => setInput(SAMPLE_BY_SLUG[tool.slug] ?? '')}
                >
                  Load sample
                </Button>
              ) : (
                <Button size="sm" onClick={handleReset}>
                  Clear files
                </Button>
              )}
            </div>

            {isFileTool ? (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleFilesSelected(Array.from(e.dataTransfer.files ?? []));
                }}
                className="flex flex-1 flex-col justify-between gap-4 rounded-xl border-2 border-dashed border-control bg-inset p-4 transition-colors hover:border-[#2563EB]"
              >
                <div className="flex flex-wrap gap-2">
                  {files.map((file, idx) => (
                    <span
                      key={`${file.name}-${idx}`}
                      className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-surface px-3 py-1.5 font-mono text-xs text-ink-primary"
                    >
                      <span className="max-w-[200px] truncate">{file.name}</span>
                      <span className="text-ink-muted">({formatBytes(file.size)})</span>
                      <button
                        type="button"
                        aria-label={`Remove ${file.name}`}
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="ml-1 text-ink-muted hover:text-ink-primary"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple={tool.canonicalId === 'pdf.merge' || tool.canonicalId === 'pdf.images-to-pdf'}
                    accept={tool.categorySlug === 'pdf-document' ? 'application/pdf,image/*' : 'image/*'}
                    onChange={(e) => handleFilesSelected(Array.from(e.target.files ?? []))}
                    className="hidden"
                  />
                  <Button size="sm" onClick={() => fileInputRef.current?.click()}>
                    Change file
                  </Button>
                  <Button size="sm" variant="primary" onClick={handleRun} disabled={status === 'running'}>
                    {status === 'running' ? 'Running...' : `Run ${tool.name}`}
                  </Button>
                </div>
              </div>
            ) : (
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                aria-label="Tool input"
                placeholder="Paste input here..."
                className="min-h-[260px] flex-1 resize-y rounded-sm border border-hairline bg-inset p-3 font-mono text-sm leading-relaxed text-ink-primary outline-none focus:border-signal"
              />
            )}
          </div>

          <div className="flex min-h-[320px] flex-col gap-3 border-t border-hairline p-4 lg:border-s lg:border-t-0">
            <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide text-ink-muted">
              <span>
                Output {output ? `· ${new TextEncoder().encode(output).byteLength} bytes` : ''}
              </span>
              <div className="flex gap-2">
                <Button size="sm" onClick={handleCopy} disabled={!output}>
                  {copied ? 'Copied' : 'Copy'}
                </Button>
                <Button size="sm" onClick={handleSave} disabled={!output}>
                  {savedNotice ? 'Saved' : 'Save'}
                </Button>
                <Button size="sm" onClick={handleDownload} disabled={!output && !downloadBlob}>
                  Download
                </Button>
              </div>
            </div>

            <textarea
              readOnly
              value={output}
              aria-label="Tool output"
              placeholder="Run the tool to view structured output..."
              className="min-h-[260px] flex-1 resize-y rounded-sm border border-hairline bg-inset p-3 font-mono text-sm leading-relaxed text-ink-primary outline-none"
            />
          </div>
        </div>
      )}

      {/* Mobile sticky action bar (§11.4), offset above Mobile BottomNavBar */}
      <div className="fixed inset-x-0 bottom-16 z-20 flex items-center justify-between gap-2 border-t border-hairline bg-canvas px-4 py-3 sm:hidden">
        <Button variant="primary" onClick={handleRun} disabled={status === 'running'} className="flex-1">
          {status === 'running' ? 'Running...' : 'Run Tool'}
        </Button>
        <Button onClick={handleCopy} disabled={!output}>
          {copied ? 'Copied' : 'Copy'}
        </Button>
      </div>
    </div>
  );
}
