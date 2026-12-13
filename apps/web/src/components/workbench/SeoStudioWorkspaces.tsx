'use client';

import { Button } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useMemo, useState } from 'react';

export function SitemapGeneratorWorkspace() {
  const [urlsText, setUrlsText] = useState(
    'https://toolsphere.app/\nhttps://toolsphere.app/tools\nhttps://toolsphere.app/pricing',
  );
  const [changefreq, setChangefreq] = useState('weekly');
  const [priority, setPriority] = useState('0.8');
  const [copied, setCopied] = useState(false);

  const { xml, validCount, invalidCount } = useMemo(() => {
    const lines = urlsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const esc = (v: string) =>
      v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const valid: string[] = [];
    let invalid = 0;
    for (const line of lines) {
      try {
        const parsed = new URL(line);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          valid.push(parsed.toString());
        } else {
          invalid++;
        }
      } catch {
        invalid++;
      }
    }
    const items = valid.map(
      (u) =>
        `  <url>\n    <loc>${esc(u)}</loc>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${priority}</priority>\n  </url>`,
    );
    return {
      xml: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${items.join('\n')}\n</urlset>`,
      validCount: valid.length,
      invalidCount: invalid,
    };
  }, [urlsText, changefreq, priority]);

  const copy = async () => {
    await navigator.clipboard.writeText(xml);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const download = () => {
    const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sitemap.xml';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-hairline bg-surface p-5 lg:grid-cols-2">
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">URLs (one per line)</span>
            <textarea
              rows={9}
              value={urlsText}
              onChange={(e) => setUrlsText(e.target.value)}
              className="w-full rounded-xl border border-hairline bg-inset p-3 font-mono text-xs text-ink-primary outline-none focus:border-[#0071e7]"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-muted">Change Frequency</span>
              <select
                value={changefreq}
                onChange={(e) => setChangefreq(e.target.value)}
                className="w-full rounded-lg border border-hairline bg-inset px-2.5 py-1.5 text-xs"
              >
                {['daily', 'weekly', 'monthly', 'yearly', 'always', 'hourly', 'never'].map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-muted">Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-lg border border-hairline bg-inset px-2.5 py-1.5 text-xs"
              >
                {['1.0', '0.9', '0.8', '0.6', '0.5', '0.3'].map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="font-mono text-[11px] text-ink-muted">
            Valid URLs: {validCount} {invalidCount > 0 ? `· Skipped invalid: ${invalidCount}` : ''}
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-ink-muted">Generated sitemap.xml</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => void copy()}>
                {copied ? 'Copied!' : 'Copy'}
              </Button>
              <Button size="sm" variant="primary" disabled={validCount === 0} onClick={download}>
                Download XML
              </Button>
            </div>
          </div>
          <textarea
            readOnly
            value={xml}
            className="h-72 w-full rounded-xl border border-hairline bg-inset p-3 font-mono text-xs text-ink-primary outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-hairline bg-surface px-4 py-3 text-xs">
        <span className="font-semibold text-ink-muted">Next step:</span>
        <Link href="/tools/robots-sitemap-validator" className="rounded-full border border-hairline bg-inset px-3 py-1 font-semibold hover:border-[#0071e7]">
          Validate Sitemap &amp; robots.txt →
        </Link>
        <Link href="/tools/json-ld-schema-generator" className="rounded-full border border-hairline bg-inset px-3 py-1 font-semibold hover:border-[#0071e7]">
          JSON-LD Schema Generator →
        </Link>
      </div>
    </div>
  );
}

export function SchemaGeneratorWorkspace() {
  const [type, setType] = useState<'Organization' | 'Article' | 'Product' | 'FAQPage'>('Organization');
  const [name, setName] = useState('Tool Sphere');
  const [url, setUrl] = useState('https://toolsphere.app/');
  const [description, setDescription] = useState('Fast, private browser-first utilities for everyday work.');
  const [copied, setCopied] = useState(false);

  const output = useMemo(() => {
    const base: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': type,
    };
    if (type === 'Article') {
      base.headline = name;
      base.url = url;
      base.description = description;
    } else if (type === 'FAQPage') {
      base.mainEntity = [
        {
          '@type': 'Question',
          name: name || 'How does Tool Sphere work?',
          acceptedAnswer: { '@type': 'Answer', text: description },
        },
      ];
    } else {
      base.name = name;
      base.url = url;
      if (description) base.description = description;
    }
    return `<script type="application/ld+json">\n${JSON.stringify(base, null, 2)}\n</script>`;
  }, [type, name, url, description]);

  const copy = async () => {
    await navigator.clipboard.writeText(output);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-hairline bg-surface p-5 lg:grid-cols-2">
        <div className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">Schema Type</span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as 'Organization' | 'Article' | 'Product' | 'FAQPage')}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm"
            >
              <option value="Organization">Organization</option>
              <option value="Article">Article</option>
              <option value="Product">Product</option>
              <option value="FAQPage">FAQPage</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">
              {type === 'FAQPage' ? 'Question' : type === 'Article' ? 'Headline' : 'Name'}
            </span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm outline-none focus:border-[#0071e7]"
            />
          </label>
          {type !== 'FAQPage' ? (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-muted">Canonical URL</span>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs outline-none focus:border-[#0071e7]"
              />
            </label>
          ) : null}
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-muted">
              {type === 'FAQPage' ? 'Answer' : 'Description'}
            </span>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm outline-none focus:border-[#0071e7]"
            />
          </label>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-muted">JSON-LD Snippet</span>
            <Button size="sm" variant="primary" onClick={() => void copy()}>
              {copied ? 'Copied!' : 'Copy Snippet'}
            </Button>
          </div>
          <textarea
            readOnly
            value={output}
            className="h-72 w-full rounded-xl border border-hairline bg-inset p-3 font-mono text-xs text-ink-primary outline-none"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-hairline bg-surface px-4 py-3 text-xs">
        <span className="font-semibold text-ink-muted">Next step:</span>
        <Link href="/tools/meta-tag-generator" className="rounded-full border border-hairline bg-inset px-3 py-1 font-semibold hover:border-[#0071e7]">
          Meta Tag Generator →
        </Link>
        <Link href="/tools/serp-snippet-preview" className="rounded-full border border-hairline bg-inset px-3 py-1 font-semibold hover:border-[#0071e7]">
          SERP Snippet Preview →
        </Link>
      </div>
    </div>
  );
}
