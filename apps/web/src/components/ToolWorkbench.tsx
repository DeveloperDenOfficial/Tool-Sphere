'use client';

import Link from 'next/link';
import {
  assertImageWithinLimits,
  base64Tool,
  blurRedactImageTool,
  caseConverterTool,
  chmodCalculatorTool,
  colorConverterTool,
  compressImageTool,
  compressPdfTool,
  convertImageTool,
  cronExplainerTool,
  cropImageTool,
  csvJsonTool,
  hashGeneratorTool,
  htmlMarkdownTool,
  imagesToPdfTool,
  jsonFormatterTool,
  jwtDecoderTool,
  loanEmiCalculatorTool,
  markdownPreviewTool,
  mergePdfTool,
  metaTagGeneratorTool,
  pageNumbersPdfTool,
  passwordGeneratorTool,
  percentageCalculatorTool,
  qrGeneratorTool,
  regexTesterTool,
  resizeImageTool,
  robotsSitemapValidatorTool,
  rotateReorderPdfTool,
  serpPreviewTool,
  slugGeneratorTool,
  splitPdfTool,
  sqlFormatterTool,
  stripExifTool,
  stripPdfMetadataTool,
  svgToPngTool,
  textDiffTool,
  timestampConverterTool,
  unitConverterTool,
  urlEncodeTool,
  utmBuilderTool,
  uuidGeneratorTool,
  watermarkImageTool,
  watermarkPdfTool,
  wordCounterTool,
  xmlFormatterTool,
  yamlJsonTool,
  type ToolMetadata,
} from '@toolsphere/tools';
import { Badge, Button, Notice } from '@toolsphere/ui';
import dynamic from 'next/dynamic';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { CodeLanguage } from './workbench/CodeEditor';

const BgRemoverWorkspace = dynamic(
  () => import('./workbench/BgRemoverWorkspace').then((m) => m.BgRemoverWorkspace),
  { ssr: false, loading: () => <div className="p-6 text-center font-mono text-xs text-ink-muted">Loading Background Studio...</div> },
);
const ImageCollageWorkspace = dynamic(
  () => import('./workbench/ImageCollageWorkspace').then((m) => m.ImageCollageWorkspace),
  { ssr: false, loading: () => <div className="p-6 text-center font-mono text-xs text-ink-muted">Loading Collage Maker...</div> },
);
const ImageBase64Workspace = dynamic(
  () => import('./workbench/ImageBase64Workspace').then((m) => m.ImageBase64Workspace),
  { ssr: false, loading: () => <div className="p-6 text-center font-mono text-xs text-ink-muted">Loading Base64 Encoder...</div> },
);
const SitemapGeneratorWorkspace = dynamic(
  () => import('./workbench/SeoStudioWorkspaces').then((m) => m.SitemapGeneratorWorkspace),
  { ssr: false, loading: () => <div className="p-6 text-center font-mono text-xs text-ink-muted">Loading Sitemap Generator...</div> },
);
const SchemaGeneratorWorkspace = dynamic(
  () => import('./workbench/SeoStudioWorkspaces').then((m) => m.SchemaGeneratorWorkspace),
  { ssr: false, loading: () => <div className="p-6 text-center font-mono text-xs text-ink-muted">Loading Schema Generator...</div> },
);
const ExtractDeletePdfWorkspace = dynamic(
  () => import('./workbench/ExtractDeletePdfWorkspace').then((m) => m.ExtractDeletePdfWorkspace),
  { ssr: false, loading: () => <div className="p-6 text-center font-mono text-xs text-ink-muted">Loading PDF Page Manager...</div> },
);
const KeywordDensityWorkspace = dynamic(
  () => import('./workbench/KeywordDensityWorkspace').then((m) => m.KeywordDensityWorkspace),
  { ssr: false, loading: () => <div className="p-6 text-center font-mono text-xs text-ink-muted">Loading Keyword Analyzer...</div> },
);
const CodeEditor = dynamic(
  () => import('./workbench/CodeEditor').then((m) => m.CodeEditor),
  { ssr: false, loading: () => <div className="min-h-[260px] rounded-sm border border-hairline bg-inset p-3 font-mono text-xs text-ink-muted">Loading editor...</div> },
);
const PdfPageSelector = dynamic(
  () => import('./workbench/PdfVisualWorkspace').then((m) => m.PdfPageSelector),
  { ssr: false, loading: () => <div className="p-4 text-center font-mono text-xs text-ink-muted">Loading PDF preview...</div> },
);
const InteractiveRegionSelector = dynamic(
  () => import('./workbench/ImageVisualWorkspace').then((m) => m.InteractiveRegionSelector),
  { ssr: false },
);
const BeforeAfterCompare = dynamic(
  () => import('./workbench/ImageVisualWorkspace').then((m) => m.BeforeAfterCompare),
  { ssr: false },
);
const StructuredToolForm = dynamic(
  () => import('./workbench/StructuredToolForms').then((m) => m.StructuredToolForm),
  { ssr: false },
);

const STRUCTURED_FORM_IDS = new Set([
  'calc.percentage',
  'calc.loan-emi',
  'calc.unit-converter',
  'dev.text-diff',
  'seo.serp-preview',
  'seo.meta-tag-generator',
  'seo.utm-builder',
]);

function getCodeLanguage(canonicalId: string): CodeLanguage | null {
  switch (canonicalId) {
    case 'dev.json-formatter':
    case 'dev.jwt-decoder':
    case 'dev.csv-json':
    case 'dev.yaml-json':
      return 'json';
    case 'dev.sql-formatter':
      return 'sql';
    case 'dev.xml-formatter':
      return 'xml';
    case 'dev.html-markdown':
      return 'html';
    case 'text.markdown-preview':
      return 'markdown';
    case 'dev.regex-tester':
    case 'ai.code-explainer':
      return 'plain';
    default:
      return null;
  }
}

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

function parsePageRanges(spec: string): number[] {
  const indices: number[] = [];
  for (const part of spec.split(',').map((s) => s.trim()).filter(Boolean)) {
    const dash = part.indexOf('-');
    if (dash !== -1) {
      const start = Number.parseInt(part.slice(0, dash).trim(), 10);
      const end = Number.parseInt(part.slice(dash + 1).trim(), 10);
      if (Number.isFinite(start) && Number.isFinite(end) && start >= 1 && end >= start) {
        for (let p = start; p <= Math.min(end, 500); p++) indices.push(p - 1);
      }
    } else {
      const page = Number.parseInt(part, 10);
      if (Number.isFinite(page) && page >= 1) indices.push(page - 1);
    }
  }
  return Array.from(new Set(indices));
}

function extFromMime(mime: 'image/webp' | 'image/jpeg' | 'image/png'): string {
  return mime === 'image/jpeg' ? 'jpg' : mime === 'image/webp' ? 'webp' : 'png';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface ToolWorkbenchProps {
  readonly tool: ToolMetadata;
  readonly maxUploadMb?: number | undefined;
  readonly planTier?: 'GUEST' | 'FREE' | 'PRO' | undefined;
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
  'percentage-calculator': JSON.stringify({ mode: 'percent_of', a: 15, b: 240 }, null, 2),
  'loan-emi-calculator': JSON.stringify({ principal: 250000, annualRatePercent: 7.5, months: 60 }, null, 2),
  'unit-converter': JSON.stringify({ value: 5, from: 'km', to: 'mi' }, null, 2),
  'text-diff-checker': JSON.stringify({ original: 'line one\nline two\nline three', modified: 'line one\nline 2 updated\nline three' }, null, 2),
  'serp-snippet-preview': JSON.stringify({ title: 'Tool Sphere — Free Browser-First Online Utilities', description: 'Compress PDFs, resize images, and format JSON locally in your browser with zero file uploads.', url: 'https://toolsphere.app/' }, null, 2),
  'meta-tag-generator': JSON.stringify({ title: 'Tool Sphere', description: 'Privacy-first browser utilities for PDF, Image, and Developer workflows.', canonicalUrl: 'https://toolsphere.app/', robots: 'index, follow' }, null, 2),
  'utm-link-builder': JSON.stringify({ url: 'https://toolsphere.app/', source: 'newsletter', medium: 'email', campaign: 'spring_launch' }, null, 2),
};

export function ToolWorkbench({ tool, maxUploadMb, planTier }: ToolWorkbenchProps) {
  useEffect(() => {
    recordRecentTool(tool.slug);
  }, [tool.slug]);

  if (tool.canonicalId === 'image.collage') return <ImageCollageWorkspace />;
  if (tool.canonicalId === 'image.to-base64') return <ImageBase64Workspace />;
  if (tool.canonicalId === 'seo.sitemap-generator') return <SitemapGeneratorWorkspace />;
  if (tool.canonicalId === 'seo.schema-generator') return <SchemaGeneratorWorkspace />;
  if (tool.canonicalId === 'pdf.extract-delete') return <ExtractDeletePdfWorkspace />;
  if (tool.canonicalId === 'seo.keyword-density') return <KeywordDensityWorkspace />;

  return (
    <StandardToolWorkbench
      key={tool.slug}
      tool={tool}
      maxUploadMb={maxUploadMb}
      planTier={planTier}
    />
  );
}

function replaceFileExtension(filename: string, ext: string): string {
  const cleanExt = ext.replace(/^\./, '');
  const dotIdx = filename.lastIndexOf('.');
  const stem = dotIdx > 0 ? filename.slice(0, dotIdx) : filename;
  return `${stem}.${cleanExt}`;
}

function StandardToolWorkbench({ tool, maxUploadMb, planTier }: ToolWorkbenchProps) {
  const isFileTool = tool.categorySlug === 'pdf-document' || tool.categorySlug === 'image-photography';
  const isMultiFileTool = tool.canonicalId === 'pdf.merge' || tool.canonicalId === 'pdf.images-to-pdf';
  const isAiTool = tool.executionMethod === 'AI';
  const [input, setInput] = useState(SAMPLE_BY_SLUG[tool.slug] ?? '');
  const [files, setFiles] = useState<File[]>([]);
  const [output, setOutput] = useState('');
  const [downloadBlob, setDownloadBlob] = useState<{ blob: Blob; filename: string } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'running' | 'complete' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [sizeStats, setSizeStats] = useState<{ beforeBytes: number; afterBytes: number } | null>(null);

  // Per-tool configurable options
  const [splitPages, setSplitPages] = useState('1');
  const [splitSelectedIndices, setSplitSelectedIndices] = useState<number[]>([0]);
  const [rotateDeg, setRotateDeg] = useState<'0' | '90' | '180' | '270'>('90');
  const [pdfPageOrder, setPdfPageOrder] = useState<number[]>([]);
  const [pdfCompressMode, setPdfCompressMode] = useState<'deep' | 'structural'>('structural');
  const [pdfCompressQuality, setPdfCompressQuality] = useState(0.72);
  const [redactMode, setRedactMode] = useState<'solid' | 'blur'>('solid');
  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [imageMime, setImageMime] = useState<'image/webp' | 'image/jpeg' | 'image/png'>('image/webp');
  const [imageQuality, setImageQuality] = useState(0.8);
  const [resizeW, setResizeW] = useState(800);
  const [resizeH, setResizeH] = useState(600);
  const [cropX, setCropX] = useState(0);
  const [cropY, setCropY] = useState(0);
  const [textAction, setTextAction] = useState<'encode' | 'decode'>('encode');
  const [jsonMode, setJsonMode] = useState<'format' | 'minify'>('format');
  const [hashAlgorithm, setHashAlgorithm] = useState<'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-512'>('SHA-256');
  const [regexPattern, setRegexPattern] = useState('\\d+');
  const [regexFlags, setRegexFlags] = useState('g');
  const [uuidCount, setUuidCount] = useState(5);
  const [caseTarget, setCaseTarget] = useState<'upper' | 'lower' | 'title' | 'camel' | 'snake' | 'kebab'>('kebab');
  const [validatorKind, setValidatorKind] = useState<'robots' | 'sitemap'>('robots');
  const [passwordLength, setPasswordLength] = useState(24);
  const [passwordSymbols, setPasswordSymbols] = useState(true);
  const [csvDirection, setCsvDirection] = useState<'csv-to-json' | 'json-to-csv'>('csv-to-json');
  const [yamlDirection, setYamlDirection] = useState<'json-to-yaml' | 'yaml-to-json'>('json-to-yaml');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (downloadBlob && downloadBlob.blob.type.startsWith('image/')) {
      const url = URL.createObjectURL(downloadBlob.blob);
      setPreviewUrl(url);
      return () => URL.revokeObjectURL(url);
    }
    setPreviewUrl(null);
    return undefined;
  }, [downloadBlob]);

  const apiUrl =
    process.env.NEXT_PUBLIC_API_URL ??
    (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
      ? '/api/v1'
      : 'http://localhost:4000/api/v1');
  const maxMb = maxUploadMb ?? (tool.categorySlug === 'pdf-document' ? 25 : 15);

  function handleFilesSelected(incoming: File[]) {
    if (incoming.length === 0) return;
    const oversized = incoming.find((f) => f.size > maxMb * 1024 * 1024);
    if (oversized) {
      setErrorMsg(`"${oversized.name}" exceeds the ${maxMb} MB upload limit. Please choose a smaller file.`);
      setStatus('error');
      return;
    }
    const nextBatch = isMultiFileTool ? [...files, ...incoming] : incoming;
    const totalBatchBytes = nextBatch.reduce((sum, f) => sum + f.size, 0);
    const maxBatchMb = 80;
    if (totalBatchBytes > maxBatchMb * 1024 * 1024) {
      setErrorMsg(`Combined batch size exceeds ${maxBatchMb} MB. Please remove a file or use smaller files.`);
      setStatus('error');
      return;
    }
    if (tool.categorySlug === 'image-photography' || tool.canonicalId === 'pdf.images-to-pdf') {
      const invalidImage = incoming.find((f) => !f.type.startsWith('image/'));
      if (invalidImage) {
        setErrorMsg(`"${invalidImage.name}" is not a supported image file.`);
        setStatus('error');
        return;
      }
    } else if (tool.categorySlug === 'pdf-document') {
      const invalidPdf = incoming.find((f) => f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf'));
      if (invalidPdf) {
        setErrorMsg(`"${invalidPdf.name}" is not a valid .PDF file.`);
        setStatus('error');
        return;
      }
    }
    setErrorMsg(null);
    setDownloadBlob(null);
    setOutput('');
    setSizeStats(null);
    setStatus('idle');
    setFiles(nextBatch);
  }

  function moveFile(index: number, delta: -1 | 1) {
    setFiles((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const item = next[index]!;
      next[index] = next[target]!;
      next[target] = item;
      return next;
    });
  }

  const isBgRemover = tool.canonicalId === 'image.remove-bg';

  const handleBgResultReady = useCallback(
    (blob: Blob, filename: string, summary: string) => {
      setDownloadBlob({ blob, filename });
      if (files[0]) {
        setSizeStats({ beforeBytes: files[0].size, afterBytes: blob.size });
      }
      setOutput(summary);
      setStatus('complete');
    },
    [files],
  );

  const handleBgError = useCallback((msg: string) => {
    setErrorMsg(msg);
    setStatus('error');
  }, []);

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
          if (files.length < 2) {
            throw new Error('Add at least 2 PDF files to merge them in order.');
          }
          const buffers = await Promise.all(files.map(async (f) => new Uint8Array(await f.arrayBuffer())));
          const res = await mergePdfTool.run({ files: buffers });
          const blob = new Blob([new Uint8Array(res.pdf)], { type: 'application/pdf' });
          const totalInputBytes = files.reduce((sum, f) => sum + f.size, 0);
          setDownloadBlob({ blob, filename: 'merged.pdf' });
          setSizeStats({ beforeBytes: totalInputBytes, afterBytes: blob.size });
          setOutput(`Merged ${files.length} PDFs (${res.pageCount} total pages, ${formatBytes(blob.size)}).`);
        } else if (tool.canonicalId === 'pdf.split') {
          const buf = new Uint8Array(await files[0]!.arrayBuffer());
          const pageIndices = splitSelectedIndices.length > 0 ? splitSelectedIndices : parsePageRanges(splitPages);
          if (pageIndices.length === 0) {
            throw new Error('Select at least one page thumbnail or enter 1-based page numbers (e.g. 1-2, 4).');
          }
          const res = await splitPdfTool.run({ file: buf, pageIndices });
          const blob = new Blob([new Uint8Array(res.pdf)], { type: 'application/pdf' });
          setDownloadBlob({ blob, filename: `split-${files[0]!.name}` });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: blob.size });
          setOutput(`Extracted ${res.pageCount} page(s) into split-${files[0]!.name} (${formatBytes(blob.size)}).`);
        } else if (tool.canonicalId === 'pdf.compress') {
          if (pdfCompressMode === 'deep') {
            const { deepCompressPdf } = await import('./workbench/PdfVisualWorkspace');
            const compressedBytes = await deepCompressPdf(files[0]!, pdfCompressQuality);
            const blob = new Blob([new Uint8Array(compressedBytes)], { type: 'application/pdf' });
            setDownloadBlob({ blob, filename: `compressed-${files[0]!.name}` });
            setSizeStats({ beforeBytes: files[0]!.size, afterBytes: blob.size });
            setOutput(`Deep Compressed (${Math.round(pdfCompressQuality * 100)}% quality)\nOriginal: ${formatBytes(files[0]!.size)}\nCompressed: ${formatBytes(blob.size)}`);
          } else {
            const buf = new Uint8Array(await files[0]!.arrayBuffer());
            const res = await compressPdfTool.run({ file: buf });
            const blob = new Blob([new Uint8Array(res.pdf)], { type: 'application/pdf' });
            setDownloadBlob({ blob, filename: `compressed-${files[0]!.name}` });
            setSizeStats({ beforeBytes: res.originalBytes, afterBytes: res.outputBytes });
            setOutput(`Original: ${formatBytes(res.originalBytes)}\nCompressed: ${formatBytes(res.outputBytes)}`);
          }
        } else if (tool.canonicalId === 'pdf.rotate-reorder') {
          const buf = new Uint8Array(await files[0]!.arrayBuffer());
          const order = pdfPageOrder.length > 0 ? pdfPageOrder : undefined;
          const res = await rotateReorderPdfTool.run({
            file: buf,
            order,
            rotateDegrees: rotateDeg,
          });
          const blob = new Blob([new Uint8Array(res.pdf)], { type: 'application/pdf' });
          setDownloadBlob({ blob, filename: `rotated-${files[0]!.name}` });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: blob.size });
          setOutput(`Rotated ${res.pageCount} pages by ${rotateDeg}° (${formatBytes(blob.size)}).`);
        } else if (tool.canonicalId === 'pdf.images-to-pdf') {
          const images = await Promise.all(
            files.map(async (f) => ({
              bytes: new Uint8Array(await f.arrayBuffer()),
              mime: (f.type === 'image/png' ? 'image/png' : 'image/jpeg') as 'image/png' | 'image/jpeg',
            })),
          );
          const res = await imagesToPdfTool.run({ images });
          const blob = new Blob([new Uint8Array(res.pdf)], { type: 'application/pdf' });
          const totalInputBytes = files.reduce((sum, f) => sum + f.size, 0);
          setDownloadBlob({ blob, filename: 'images.pdf' });
          setSizeStats({ beforeBytes: totalInputBytes, afterBytes: blob.size });
          setOutput(`Created ${res.pageCount}-page PDF from ${files.length} image(s) (${formatBytes(blob.size)}).`);
        } else if (tool.canonicalId === 'pdf.watermark') {
          const buf = new Uint8Array(await files[0]!.arrayBuffer());
          const res = await watermarkPdfTool.run({
            file: buf,
            text: watermarkText.trim() || 'CONFIDENTIAL',
            opacity: 0.25,
          });
          const blob = new Blob([new Uint8Array(res.pdf)], { type: 'application/pdf' });
          setDownloadBlob({ blob, filename: `watermarked-${files[0]!.name}` });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: blob.size });
          setOutput(`Added "${watermarkText.trim() || 'CONFIDENTIAL'}" watermark across ${res.pageCount} pages.`);
        } else if (tool.canonicalId === 'pdf.page-numbers') {
          const buf = new Uint8Array(await files[0]!.arrayBuffer());
          const res = await pageNumbersPdfTool.run({ file: buf });
          const blob = new Blob([new Uint8Array(res.pdf)], { type: 'application/pdf' });
          setDownloadBlob({ blob, filename: `numbered-${files[0]!.name}` });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: blob.size });
          setOutput(`Numbered ${res.pageCount} pages (${formatBytes(blob.size)}).`);
        } else if (tool.canonicalId === 'pdf.metadata') {
          const buf = new Uint8Array(await files[0]!.arrayBuffer());
          const res = await stripPdfMetadataTool.run({ file: buf });
          const blob = new Blob([new Uint8Array(res.pdf)], { type: 'application/pdf' });
          setDownloadBlob({ blob, filename: `clean-${files[0]!.name}` });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: blob.size });
          setOutput(`Stripped metadata (previous title: ${res.previousTitle ?? 'none'}, author: ${res.previousAuthor ?? 'none'}).`);
        } else {
          if (tool.categorySlug === 'image-photography' && tool.canonicalId !== 'image.svg-to-png') {
            const bmp = await createImageBitmap(files[0]!);
            try {
              assertImageWithinLimits({
                byteLength: files[0]!.size,
                width: bmp.width,
                height: bmp.height,
                tier: planTier ?? 'FREE',
                maxBytesOverride: maxUploadMb ? maxUploadMb * 1024 * 1024 : undefined,
              });
            } finally {
              bmp.close();
            }
          }
          if (tool.canonicalId === 'image.compress') {
          const res = await compressImageTool.run({ file: files[0]!, quality: imageQuality, mime: imageMime });
          setDownloadBlob({ blob: res.file, filename: `compressed.${extFromMime(imageMime)}` });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: res.file.size });
          setOutput(`Compressed ${res.width}×${res.height} (${formatBytes(files[0]!.size)} → ${formatBytes(res.file.size)})`);
        } else if (tool.canonicalId === 'image.resize') {
          const res = await resizeImageTool.run({ file: files[0]!, width: resizeW, height: resizeH, mime: imageMime });
          setDownloadBlob({ blob: res.file, filename: `resized-${res.width}x${res.height}.${extFromMime(imageMime)}` });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: res.file.size });
          setOutput(`Resized image to ${res.width}×${res.height} (${formatBytes(res.file.size)}).`);
        } else if (tool.canonicalId === 'image.convert') {
          const res = await convertImageTool.run({ file: files[0]!, targetMime: imageMime, quality: imageQuality });
          setDownloadBlob({ blob: res.file, filename: `converted.${extFromMime(imageMime)}` });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: res.file.size });
          setOutput(`Converted to ${imageMime} (${res.width}×${res.height}, ${formatBytes(res.file.size)}).`);
        } else if (tool.canonicalId === 'image.crop') {
          const res = await cropImageTool.run({
            file: files[0]!,
            x: cropX,
            y: cropY,
            width: resizeW,
            height: resizeH,
            mime: imageMime,
          });
          setDownloadBlob({ blob: res.file, filename: `cropped-${res.width}x${res.height}.${extFromMime(imageMime)}` });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: res.file.size });
          setOutput(`Cropped region ${res.width}×${res.height} at (${cropX}, ${cropY}).`);
        } else if (tool.canonicalId === 'image.strip-exif') {
          const res = await stripExifTool.run({ file: files[0]!, mime: 'image/jpeg' });
          setDownloadBlob({ blob: res.file, filename: replaceFileExtension(`clean-${files[0]!.name}`, 'jpg') });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: res.file.size });
          setOutput(`Stripped EXIF/GPS metadata (${res.width}×${res.height}, ${formatBytes(res.file.size)}).`);
        } else if (tool.canonicalId === 'image.watermark') {
          const res = await watermarkImageTool.run({
            file: files[0]!,
            text: watermarkText.trim() || 'Tool Sphere',
            mime: 'image/png',
          });
          setDownloadBlob({ blob: res.file, filename: replaceFileExtension(`watermarked-${files[0]!.name}`, 'png') });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: res.file.size });
          setOutput(`Added "${watermarkText.trim() || 'Tool Sphere'}" watermark (${res.width}×${res.height}).`);
        } else if (tool.canonicalId === 'image.blur-redact') {
          const res = await blurRedactImageTool.run({
            file: files[0]!,
            x: cropX,
            y: cropY,
            width: resizeW,
            height: resizeH,
            mode: redactMode,
            mime: 'image/png',
          });
          setDownloadBlob({ blob: res.file, filename: replaceFileExtension(`redacted-${files[0]!.name}`, 'png') });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: res.file.size });
          setOutput(
            `${redactMode === 'solid' ? 'Redacted (opaque black)' : 'Blurred'} region ${resizeW}×${resizeH} at (${cropX}, ${cropY}).`,
          );
        } else if (tool.canonicalId === 'image.svg-to-png') {
          const targetMime = imageMime === 'image/webp' ? 'image/webp' : 'image/png';
          const res = await svgToPngTool.run({ file: files[0]!, targetMime });
          setDownloadBlob({ blob: res.file, filename: `rasterized.${extFromMime(targetMime)}` });
          setSizeStats({ beforeBytes: files[0]!.size, afterBytes: res.file.size });
          setOutput(`Rasterized SVG to ${res.width}×${res.height} (${formatBytes(res.file.size)}).`);
        } else {
          throw new Error(`Unsupported file tool: ${tool.canonicalId}`);
        }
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
              ? 'Please sign in to run credit-metered AI tools.'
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
          const res = await jsonFormatterTool.run({ raw: input, mode: jsonMode, indent: 2 });
          setOutput(res.output);
          break;
        }
        case 'dev.base64': {
          const res = await base64Tool.run({ text: input, action: textAction });
          setOutput(res.output);
          break;
        }
        case 'dev.url-encode': {
          const res = await urlEncodeTool.run({ text: input, action: textAction });
          setOutput(res.output);
          break;
        }
        case 'dev.hash-generator': {
          const res = await hashGeneratorTool.run({ text: input, algorithm: hashAlgorithm });
          setOutput(`${hashAlgorithm}:\n${res.hex}`);
          break;
        }
        case 'dev.jwt-decoder': {
          const res = await jwtDecoderTool.run({ token: input });
          setOutput(JSON.stringify(res, null, 2));
          break;
        }
        case 'dev.regex-tester': {
          const res = await regexTesterTool.run({ pattern: regexPattern, flags: regexFlags, text: input });
          setOutput(JSON.stringify(res, null, 2));
          break;
        }
        case 'dev.uuid-generator': {
          const clampedCount = Math.min(100, Math.max(1, Math.round(uuidCount)));
          const res = await uuidGeneratorTool.run({ count: clampedCount });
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
          const res = await caseConverterTool.run({ text: input, target: caseTarget });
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
          const res = await robotsSitemapValidatorTool.run({ kind: validatorKind, content: input });
          setOutput(JSON.stringify(res, null, 2));
          break;
        }
        case 'prod.password-generator': {
          const clampedLen = Math.min(128, Math.max(8, Math.round(passwordLength)));
          const res = await passwordGeneratorTool.run({ length: clampedLen, symbols: passwordSymbols });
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
          const res = await csvJsonTool.run({ raw: input, direction: csvDirection });
          setOutput(res.output);
          break;
        }
        case 'dev.yaml-json': {
          const res = await yamlJsonTool.run({ raw: input, direction: yamlDirection });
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
        case 'dev.text-diff': {
          const parsed = JSON.parse(input) as { original: string; modified: string };
          const res = await textDiffTool.run(parsed);
          setOutput(
            res.changes
              .map((c: { type: string; line: string }) => `${c.type === 'added' ? '+' : c.type === 'removed' ? '-' : ' '} ${c.line}`)
              .join('\n'),
          );
          break;
        }
        case 'calc.percentage': {
          const parsed = JSON.parse(input) as { mode: 'percent_of' | 'percent_change'; a: number; b: number };
          const res = await percentageCalculatorTool.run(parsed);
          setOutput(JSON.stringify(res, null, 2));
          break;
        }
        case 'calc.loan-emi': {
          const parsed = JSON.parse(input) as { principal: number; annualRatePercent: number; months: number };
          const res = await loanEmiCalculatorTool.run(parsed);
          setOutput(JSON.stringify(res, null, 2));
          break;
        }
        case 'calc.unit-converter': {
          const parsed = unitConverterTool.inputSchema.parse(JSON.parse(input));
          const res = await unitConverterTool.run(parsed);
          setOutput(JSON.stringify(res, null, 2));
          break;
        }
        case 'seo.serp-preview': {
          const parsed = serpPreviewTool.inputSchema.parse(JSON.parse(input));
          const res = await serpPreviewTool.run(parsed);
          setOutput(JSON.stringify(res, null, 2));
          break;
        }
        case 'seo.meta-tag-generator': {
          const parsed = metaTagGeneratorTool.inputSchema.parse(JSON.parse(input));
          const res = await metaTagGeneratorTool.run(parsed);
          setOutput(res.html);
          break;
        }
        case 'seo.utm-builder': {
          const parsed = JSON.parse(input) as { url: string; source: string; medium: string; campaign: string; term?: string; content?: string };
          const res = await utmBuilderTool.run(parsed);
          setOutput(res.url);
          break;
        }
        default:
          throw new Error(`Unsupported tool: ${tool.canonicalId}`);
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
          {!isBgRemover ? (
            <Button variant="primary" onClick={handleRun} disabled={status === 'running'} className="hidden sm:inline-flex">
              {status === 'running' ? 'Running...' : `Run ${tool.name}`}
            </Button>
          ) : null}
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
              {errorMsg.toLowerCase().includes('sign in') ? (
                <Link href="/auth">
                  <Button size="sm" variant="primary">
                    Sign In
                  </Button>
                </Link>
              ) : (
                <Button size="sm" variant="primary" onClick={handleRun}>
                  Try Again
                </Button>
              )}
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
          className="flex min-h-[300px] flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed border-control bg-surface p-8 text-center transition-colors hover:border-[#0071e7]"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple={isMultiFileTool}
            accept={
              tool.canonicalId === 'pdf.images-to-pdf'
                ? 'image/png,image/jpeg'
                : tool.canonicalId === 'image.svg-to-png'
                  ? '.svg,image/svg+xml'
                  : tool.categorySlug === 'pdf-document'
                    ? 'application/pdf,.pdf'
                    : 'image/*'
            }
            onChange={(e) => {
              handleFilesSelected(Array.from(e.target.files ?? []));
              e.target.value = '';
            }}
            className="hidden"
          />
          <Button
            variant="primary"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl px-8 py-3.5 text-base"
          >
            {tool.canonicalId === 'pdf.merge'
              ? 'Select PDFs to Merge'
              : tool.canonicalId === 'pdf.images-to-pdf'
                ? 'Select PNG / JPEG Images'
                : tool.categorySlug === 'pdf-document'
                  ? 'Select PDF File'
                  : 'Select Image'}
          </Button>
          <p className="text-sm font-medium text-ink-primary">or drag and drop here</p>
          <p className="font-mono text-xs text-ink-muted">
            {tool.categorySlug === 'pdf-document' ? 'PDF' : 'Image'} up to {maxMb} MB · Processed locally in your browser
          </p>
        </div>
      ) : isBgRemover && files[0] ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-surface px-4 py-3">
            <span className="font-mono text-xs text-ink-primary">
              {files[0].name} ({formatBytes(files[0].size)})
            </span>
            <Button size="sm" onClick={handleReset}>
              Upload Another Image
            </Button>
          </div>
          <BgRemoverWorkspace
            file={files[0]}
            onResultReady={handleBgResultReady}
            onError={handleBgError}
          />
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
                className="flex flex-1 flex-col justify-between gap-4 rounded-xl border-2 border-dashed border-control bg-inset p-4 transition-colors hover:border-[#0071e7]"
              >
                <div className="flex flex-wrap gap-2">
                  {files.map((file, idx) => (
                    <span
                      key={`${file.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 font-mono text-xs text-ink-primary"
                    >
                      {isMultiFileTool ? <span className="text-ink-muted">{idx + 1}.</span> : null}
                      <span className="max-w-[180px] truncate">{file.name}</span>
                      <span className="text-ink-muted">({formatBytes(file.size)})</span>
                      {isMultiFileTool && files.length > 1 ? (
                        <>
                          <button
                            type="button"
                            aria-label={`Move ${file.name} up`}
                            disabled={idx === 0}
                            onClick={() => moveFile(idx, -1)}
                            className="px-1 text-ink-muted hover:text-ink-primary disabled:opacity-30"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            aria-label={`Move ${file.name} down`}
                            disabled={idx === files.length - 1}
                            onClick={() => moveFile(idx, 1)}
                            className="px-1 text-ink-muted hover:text-ink-primary disabled:opacity-30"
                          >
                            ↓
                          </button>
                        </>
                      ) : null}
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

                {/* Per-tool visual & advanced options */}
                {(tool.canonicalId === 'pdf.split' || tool.canonicalId === 'pdf.rotate-reorder') && files[0] ? (
                  <PdfPageSelector
                    file={files[0]}
                    mode={tool.canonicalId === 'pdf.split' ? 'split' : 'rotate-reorder'}
                    selectedIndices={splitSelectedIndices}
                    onSelectedIndicesChange={(indices) => {
                      setSplitSelectedIndices(indices);
                      setSplitPages(indices.map((i) => i + 1).join(', '));
                    }}
                    pageOrder={pdfPageOrder}
                    onPageOrderChange={setPdfPageOrder}
                    rotateDeg={rotateDeg}
                  />
                ) : null}
                {tool.canonicalId === 'pdf.compress' ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 gap-2 text-xs font-medium text-ink-muted sm:grid-cols-2">
                      <label>
                        Compression Engine
                        <select
                          value={pdfCompressMode}
                          onChange={(e) => setPdfCompressMode(e.target.value as 'deep' | 'structural')}
                          className="mt-1 w-full rounded-md border border-hairline bg-surface px-2.5 py-1.5 text-xs text-ink-primary"
                        >
                          <option value="structural">Lossless Structural (Preserves text &amp; links)</option>
                          <option value="deep">Deep Rasterize (60–85% smaller, flattens pages)</option>
                        </select>
                      </label>
                      {pdfCompressMode === 'deep' ? (
                        <label>
                          Image Quality ({Math.round(pdfCompressQuality * 100)}%)
                          <input
                            type="range"
                            min="0.35"
                            max="0.9"
                            step="0.05"
                            value={pdfCompressQuality}
                            onChange={(e) => setPdfCompressQuality(Number(e.target.value))}
                            className="mt-2 w-full"
                          />
                        </label>
                      ) : null}
                    </div>
                    {pdfCompressMode === 'deep' ? (
                      <Notice tone="info">
                        Deep mode converts each page into a JPEG image. Selectable text, hyperlinks, forms, and bookmarks will be removed.
                      </Notice>
                    ) : null}
                  </div>
                ) : null}
                {tool.canonicalId === 'pdf.split' ? (
                  <label className="block text-xs font-medium text-ink-muted">
                    Or type page ranges (1-based, e.g. 1-2, 4)
                    <input
                      type="text"
                      value={splitPages}
                      onChange={(e) => {
                        setSplitPages(e.target.value);
                        setSplitSelectedIndices(parsePageRanges(e.target.value));
                      }}
                      className="mt-1 w-full rounded-md border border-hairline bg-surface px-3 py-1.5 font-mono text-xs text-ink-primary"
                    />
                  </label>
                ) : null}
                {tool.canonicalId === 'pdf.rotate-reorder' ? (
                  <label className="block text-xs font-medium text-ink-muted">
                    Rotation angle
                    <select
                      value={rotateDeg}
                      onChange={(e) => setRotateDeg(e.target.value as '0' | '90' | '180' | '270')}
                      className="mt-1 w-full rounded-md border border-hairline bg-surface px-3 py-1.5 text-xs text-ink-primary"
                    >
                      <option value="90">90° clockwise</option>
                      <option value="180">180°</option>
                      <option value="270">270° clockwise</option>
                      <option value="0">0° (no rotation)</option>
                    </select>
                  </label>
                ) : null}
                {(tool.canonicalId === 'image.crop' || tool.canonicalId === 'image.blur-redact') && files[0] ? (
                  <InteractiveRegionSelector
                    file={files[0]}
                    mode={tool.canonicalId === 'image.crop' ? 'crop' : 'blur'}
                    region={{ x: cropX, y: cropY, width: resizeW, height: resizeH }}
                    onChange={(r) => {
                      setCropX(r.x);
                      setCropY(r.y);
                      setResizeW(r.width);
                      setResizeH(r.height);
                    }}
                  />
                ) : null}
                {(tool.canonicalId === 'pdf.watermark' || tool.canonicalId === 'image.watermark') ? (
                  <label className="block text-xs font-medium text-ink-muted">
                    Watermark text
                    <input
                      type="text"
                      value={watermarkText}
                      onChange={(e) => setWatermarkText(e.target.value)}
                      className="mt-1 w-full rounded-md border border-hairline bg-surface px-3 py-1.5 text-xs text-ink-primary"
                    />
                  </label>
                ) : null}
                {(tool.canonicalId === 'image.compress' || tool.canonicalId === 'image.convert' || tool.canonicalId === 'image.resize' || tool.canonicalId === 'image.crop' || tool.canonicalId === 'image.svg-to-png') ? (
                  <div className="grid grid-cols-2 gap-2 text-xs font-medium text-ink-muted">
                    <label>
                      Format
                      <select
                        value={imageMime}
                        onChange={(e) => setImageMime(e.target.value as 'image/webp' | 'image/jpeg' | 'image/png')}
                        className="mt-1 w-full rounded-md border border-hairline bg-surface px-2.5 py-1.5 text-xs text-ink-primary"
                      >
                        <option value="image/webp">WebP</option>
                        <option value="image/png">PNG</option>
                        {tool.canonicalId !== 'image.svg-to-png' ? <option value="image/jpeg">JPEG</option> : null}
                      </select>
                    </label>
                    {(tool.canonicalId === 'image.compress' || tool.canonicalId === 'image.convert') ? (
                      <label>
                        Quality ({Math.round(imageQuality * 100)}%)
                        <input
                          type="range"
                          min="0.1"
                          max="1"
                          step="0.05"
                          value={imageQuality}
                          onChange={(e) => setImageQuality(Number(e.target.value))}
                          className="mt-2 w-full"
                        />
                      </label>
                    ) : null}
                  </div>
                ) : null}
                {(tool.canonicalId === 'image.resize' || tool.canonicalId === 'image.crop' || tool.canonicalId === 'image.blur-redact') ? (
                  <div className="grid grid-cols-2 gap-2 text-xs font-medium text-ink-muted sm:grid-cols-4">
                    {(tool.canonicalId === 'image.crop' || tool.canonicalId === 'image.blur-redact') ? (
                      <>
                        <label>
                          X (px)
                          <input type="number" min={0} value={cropX} onChange={(e) => setCropX(Number(e.target.value))} className="mt-1 w-full rounded-md border border-hairline bg-surface px-2 py-1 font-mono text-xs text-ink-primary" />
                        </label>
                        <label>
                          Y (px)
                          <input type="number" min={0} value={cropY} onChange={(e) => setCropY(Number(e.target.value))} className="mt-1 w-full rounded-md border border-hairline bg-surface px-2 py-1 font-mono text-xs text-ink-primary" />
                        </label>
                      </>
                    ) : null}
                    <label>
                      Width (px)
                      <input type="number" min={1} value={resizeW} onChange={(e) => setResizeW(Number(e.target.value))} className="mt-1 w-full rounded-md border border-hairline bg-surface px-2 py-1 font-mono text-xs text-ink-primary" />
                    </label>
                    <label>
                      Height (px)
                      <input type="number" min={1} value={resizeH} onChange={(e) => setResizeH(Number(e.target.value))} className="mt-1 w-full rounded-md border border-hairline bg-surface px-2 py-1 font-mono text-xs text-ink-primary" />
                    </label>
                    {tool.canonicalId === 'image.blur-redact' ? (
                      <label className="col-span-2 sm:col-span-4">
                        Redaction Mode
                        <select
                          value={redactMode}
                          onChange={(e) => setRedactMode(e.target.value as 'solid' | 'blur')}
                          className="mt-1 w-full rounded-md border border-hairline bg-surface px-2.5 py-1.5 text-xs text-ink-primary"
                        >
                          <option value="solid">Solid Black Box (Irreversible Secure Redaction)</option>
                          <option value="blur">Gaussian Blur (Visual Only — Not Cryptographic)</option>
                        </select>
                      </label>
                    ) : null}
                  </div>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple={isMultiFileTool}
                    accept={
                      tool.canonicalId === 'pdf.images-to-pdf'
                        ? 'image/png,image/jpeg'
                        : tool.canonicalId === 'image.svg-to-png'
                          ? '.svg,image/svg+xml'
                          : tool.categorySlug === 'pdf-document'
                            ? 'application/pdf,.pdf'
                            : 'image/*'
                    }
                    onChange={(e) => {
                      handleFilesSelected(Array.from(e.target.files ?? []));
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <Button size="sm" onClick={() => fileInputRef.current?.click()}>
                    {isMultiFileTool ? '+ Add more files' : 'Change file'}
                  </Button>
                  <Button size="sm" variant="primary" onClick={handleRun} disabled={status === 'running'}>
                    {status === 'running' ? 'Running...' : `Run ${tool.name}`}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col gap-2">
                {(tool.canonicalId === 'dev.base64' || tool.canonicalId === 'dev.url-encode') ? (
                  <div className="flex gap-2">
                    <Button size="sm" variant={textAction === 'encode' ? 'primary' : 'secondary'} onClick={() => setTextAction('encode')}>
                      Encode
                    </Button>
                    <Button size="sm" variant={textAction === 'decode' ? 'primary' : 'secondary'} onClick={() => setTextAction('decode')}>
                      Decode
                    </Button>
                  </div>
                ) : null}
                {tool.canonicalId === 'dev.json-formatter' ? (
                  <div className="flex gap-2">
                    <Button size="sm" variant={jsonMode === 'format' ? 'primary' : 'secondary'} onClick={() => setJsonMode('format')}>
                      Format
                    </Button>
                    <Button size="sm" variant={jsonMode === 'minify' ? 'primary' : 'secondary'} onClick={() => setJsonMode('minify')}>
                      Minify
                    </Button>
                  </div>
                ) : null}
                {tool.canonicalId === 'dev.hash-generator' ? (
                  <label className="block max-w-xs text-xs font-medium text-ink-muted">
                    Hash algorithm
                    <select
                      value={hashAlgorithm}
                      onChange={(e) => setHashAlgorithm(e.target.value as 'MD5' | 'SHA-1' | 'SHA-256' | 'SHA-512')}
                      className="mt-1 w-full rounded-md border border-hairline bg-surface px-2.5 py-1.5 text-xs text-ink-primary"
                    >
                      <option value="SHA-256">SHA-256</option>
                      <option value="SHA-512">SHA-512</option>
                      <option value="SHA-1">SHA-1</option>
                      <option value="MD5">MD5</option>
                    </select>
                  </label>
                ) : null}
                {tool.canonicalId === 'dev.regex-tester' ? (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <label className="text-xs font-medium text-ink-muted sm:col-span-2">
                      Pattern
                      <input
                        type="text"
                        value={regexPattern}
                        onChange={(e) => setRegexPattern(e.target.value)}
                        placeholder="e.g. \\d+"
                        className="mt-1 w-full rounded-md border border-hairline bg-surface px-2.5 py-1.5 font-mono text-xs text-ink-primary"
                      />
                    </label>
                    <label className="text-xs font-medium text-ink-muted">
                      Flags
                      <input
                        type="text"
                        value={regexFlags}
                        onChange={(e) => setRegexFlags(e.target.value)}
                        placeholder="g, i, m"
                        className="mt-1 w-full rounded-md border border-hairline bg-surface px-2.5 py-1.5 font-mono text-xs text-ink-primary"
                      />
                    </label>
                  </div>
                ) : null}
                {tool.canonicalId === 'dev.uuid-generator' ? (
                  <label className="block max-w-xs text-xs font-medium text-ink-muted">
                    Count (1–100)
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={uuidCount}
                      onChange={(e) => setUuidCount(Number(e.target.value))}
                      className="mt-1 w-full rounded-md border border-hairline bg-surface px-2.5 py-1.5 font-mono text-xs text-ink-primary"
                    />
                  </label>
                ) : null}
                {tool.canonicalId === 'text.case-converter' ? (
                  <label className="block max-w-xs text-xs font-medium text-ink-muted">
                    Target case
                    <select
                      value={caseTarget}
                      onChange={(e) =>
                        setCaseTarget(
                          e.target.value as 'upper' | 'lower' | 'title' | 'camel' | 'snake' | 'kebab',
                        )
                      }
                      className="mt-1 w-full rounded-md border border-hairline bg-surface px-2.5 py-1.5 text-xs text-ink-primary"
                    >
                      <option value="kebab">kebab-case</option>
                      <option value="snake">snake_case</option>
                      <option value="camel">camelCase</option>
                      <option value="title">Title Case</option>
                      <option value="upper">UPPERCASE</option>
                      <option value="lower">lowercase</option>
                    </select>
                  </label>
                ) : null}
                {tool.canonicalId === 'seo.robots-sitemap-validator' ? (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant={validatorKind === 'robots' ? 'primary' : 'secondary'}
                      onClick={() => setValidatorKind('robots')}
                    >
                      robots.txt
                    </Button>
                    <Button
                      size="sm"
                      variant={validatorKind === 'sitemap' ? 'primary' : 'secondary'}
                      onClick={() => setValidatorKind('sitemap')}
                    >
                      XML Sitemap
                    </Button>
                  </div>
                ) : null}
                {tool.canonicalId === 'prod.password-generator' ? (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label className="text-xs font-medium text-ink-muted">
                      Length ({passwordLength})
                      <input
                        type="range"
                        min={8}
                        max={128}
                        value={passwordLength}
                        onChange={(e) => setPasswordLength(Number(e.target.value))}
                        className="mt-2 w-full"
                      />
                    </label>
                    <label className="flex items-center gap-2 self-end pb-1 text-xs font-medium text-ink-muted">
                      <input
                        type="checkbox"
                        checked={passwordSymbols}
                        onChange={(e) => setPasswordSymbols(e.target.checked)}
                        className="h-4 w-4 accent-[#0071e7]"
                      />
                      Include symbols (!@#$%)
                    </label>
                  </div>
                ) : null}
                {tool.canonicalId === 'dev.csv-json' ? (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant={csvDirection === 'csv-to-json' ? 'primary' : 'secondary'}
                      onClick={() => setCsvDirection('csv-to-json')}
                    >
                      CSV → JSON
                    </Button>
                    <Button
                      size="sm"
                      variant={csvDirection === 'json-to-csv' ? 'primary' : 'secondary'}
                      onClick={() => setCsvDirection('json-to-csv')}
                    >
                      JSON → CSV
                    </Button>
                  </div>
                ) : null}
                {tool.canonicalId === 'dev.yaml-json' ? (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant={yamlDirection === 'json-to-yaml' ? 'primary' : 'secondary'}
                      onClick={() => setYamlDirection('json-to-yaml')}
                    >
                      JSON → YAML
                    </Button>
                    <Button
                      size="sm"
                      variant={yamlDirection === 'yaml-to-json' ? 'primary' : 'secondary'}
                      onClick={() => setYamlDirection('yaml-to-json')}
                    >
                      YAML → JSON
                    </Button>
                  </div>
                ) : null}
                {STRUCTURED_FORM_IDS.has(tool.canonicalId) ? (
                  <StructuredToolForm canonicalId={tool.canonicalId} input={input} onChange={setInput} />
                ) : getCodeLanguage(tool.canonicalId) ? (
                  <CodeEditor
                    value={input}
                    onChange={setInput}
                    language={getCodeLanguage(tool.canonicalId)!}
                    placeholder="Paste code or structured text here..."
                    ariaLabel="Tool input"
                  />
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

            {previewUrl && files[0] ? (
              <BeforeAfterCompare originalFile={files[0]} processedUrl={previewUrl} summary={output} />
            ) : previewUrl ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-hairline bg-inset p-3">
                <img src={previewUrl} alt="Processed output preview" className="max-h-56 rounded-md object-contain" />
                <span className="font-mono text-xs text-ink-muted">{output}</span>
              </div>
            ) : tool.canonicalId === 'prod.qr-generator' && output.startsWith('<svg') ? (
              <div className="flex flex-col items-center gap-3 rounded-lg border border-hairline bg-inset p-4">
                <div
                  className="rounded-lg bg-white p-3 shadow-sm [&>svg]:h-44 [&>svg]:w-44"
                  dangerouslySetInnerHTML={{ __html: output }}
                />
                <span className="font-mono text-xs text-ink-muted">SVG ready · click Download for qrcode.svg</span>
              </div>
            ) : getCodeLanguage(tool.canonicalId) ? (
              <CodeEditor
                value={output}
                readOnly
                language={getCodeLanguage(tool.canonicalId)!}
                placeholder="Run the tool to view structured output..."
                ariaLabel="Tool output"
              />
            ) : (
              <textarea
                readOnly
                value={output}
                aria-label="Tool output"
                placeholder="Run the tool to view structured output..."
                className="min-h-[260px] flex-1 resize-y rounded-sm border border-hairline bg-inset p-3 font-mono text-sm leading-relaxed text-ink-primary outline-none"
              />
            )}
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
