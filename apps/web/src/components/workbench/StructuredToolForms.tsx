'use client';

import React from 'react';

function parseJsonSafe<T>(raw: string, fallback: T): T {
  try {
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

interface StructuredFormProps {
  readonly canonicalId: string;
  readonly input: string;
  readonly onChange: (nextJson: string) => void;
}

export function StructuredToolForm({ canonicalId, input, onChange }: StructuredFormProps) {
  const inputCls =
    'mt-1 w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-[#0071e7]';

  if (canonicalId === 'calc.percentage') {
    const data = parseJsonSafe(input, { mode: 'percent_of' as 'percent_of' | 'percent_change', a: 15, b: 240 });
    const update = (patch: Partial<typeof data>) => onChange(JSON.stringify({ ...data, ...patch }, null, 2));
    return (
      <div className="space-y-3">
        <label className="block text-xs font-semibold text-ink-muted">
          Calculation Mode
          <select
            value={data.mode}
            onChange={(e) => update({ mode: e.target.value as 'percent_of' | 'percent_change' })}
            className={inputCls}
          >
            <option value="percent_of">What is A% of B?</option>
            <option value="percent_change">% Change from A to B</option>
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-semibold text-ink-muted">
            {data.mode === 'percent_of' ? 'Percentage (A%)' : 'Initial Value (A)'}
            <input
              type="number"
              value={data.a}
              onChange={(e) => update({ a: Number(e.target.value) })}
              className={`${inputCls} font-mono`}
            />
          </label>
          <label className="block text-xs font-semibold text-ink-muted">
            {data.mode === 'percent_of' ? 'Base Value (B)' : 'New Value (B)'}
            <input
              type="number"
              value={data.b}
              onChange={(e) => update({ b: Number(e.target.value) })}
              className={`${inputCls} font-mono`}
            />
          </label>
        </div>
      </div>
    );
  }

  if (canonicalId === 'calc.loan-emi') {
    const data = parseJsonSafe(input, { principal: 250000, annualRatePercent: 7.5, months: 60 });
    const update = (patch: Partial<typeof data>) => onChange(JSON.stringify({ ...data, ...patch }, null, 2));
    return (
      <div className="space-y-3">
        <label className="block text-xs font-semibold text-ink-muted">
          Loan Principal Amount
          <input
            type="number"
            min={1}
            value={data.principal}
            onChange={(e) => update({ principal: Number(e.target.value) })}
            className={`${inputCls} font-mono`}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-semibold text-ink-muted">
            Annual Interest Rate (%)
            <input
              type="number"
              step="0.1"
              min={0}
              max={100}
              value={data.annualRatePercent}
              onChange={(e) => update({ annualRatePercent: Number(e.target.value) })}
              className={`${inputCls} font-mono`}
            />
          </label>
          <label className="block text-xs font-semibold text-ink-muted">
            Tenure (Months)
            <input
              type="number"
              min={1}
              max={600}
              value={data.months}
              onChange={(e) => update({ months: Number(e.target.value) })}
              className={`${inputCls} font-mono`}
            />
          </label>
        </div>
      </div>
    );
  }

  if (canonicalId === 'calc.unit-converter') {
    const units = ['m', 'km', 'cm', 'mm', 'mi', 'ft', 'in'] as const;
    const data = parseJsonSafe(input, { value: 5, from: 'km', to: 'mi' });
    const update = (patch: Partial<typeof data>) => onChange(JSON.stringify({ ...data, ...patch }, null, 2));
    return (
      <div className="space-y-3">
        <label className="block text-xs font-semibold text-ink-muted">
          Value
          <input
            type="number"
            value={data.value}
            onChange={(e) => update({ value: Number(e.target.value) })}
            className={`${inputCls} font-mono`}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-xs font-semibold text-ink-muted">
            From Unit
            <select value={data.from} onChange={(e) => update({ from: e.target.value })} className={inputCls}>
              {units.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-ink-muted">
            To Unit
            <select value={data.to} onChange={(e) => update({ to: e.target.value })} className={inputCls}>
              {units.map((u) => (
                <option key={u} value={u}>{u}</option>
              ))}
            </select>
          </label>
        </div>
      </div>
    );
  }

  if (canonicalId === 'dev.text-diff') {
    const data = parseJsonSafe(input, { original: '', modified: '' });
    const update = (patch: Partial<typeof data>) => onChange(JSON.stringify({ ...data, ...patch }, null, 2));
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block text-xs font-semibold text-ink-muted">
          Original Text
          <textarea
            value={data.original}
            onChange={(e) => update({ original: e.target.value })}
            rows={9}
            className={`${inputCls} font-mono text-xs`}
          />
        </label>
        <label className="block text-xs font-semibold text-ink-muted">
          Modified Text
          <textarea
            value={data.modified}
            onChange={(e) => update({ modified: e.target.value })}
            rows={9}
            className={`${inputCls} font-mono text-xs`}
          />
        </label>
      </div>
    );
  }

  if (canonicalId === 'seo.serp-preview' || canonicalId === 'seo.meta-tag-generator') {
    const data = parseJsonSafe(input, {
      title: 'Tool Sphere — Fast Browser Utilities',
      description: 'Compress PDFs, resize images, and format JSON locally in your browser.',
      url: 'https://toolsphere.app/',
      canonicalUrl: 'https://toolsphere.app/',
      robots: 'index, follow',
    });
    const update = (patch: Partial<typeof data>) => onChange(JSON.stringify({ ...data, ...patch }, null, 2));
    return (
      <div className="space-y-3">
        <label className="block text-xs font-semibold text-ink-muted">
          Page Title ({data.title.length}/60 chars)
          <input type="text" value={data.title} onChange={(e) => update({ title: e.target.value })} className={inputCls} />
        </label>
        <label className="block text-xs font-semibold text-ink-muted">
          Meta Description ({data.description.length}/160 chars)
          <textarea rows={3} value={data.description} onChange={(e) => update({ description: e.target.value })} className={inputCls} />
        </label>
        <label className="block text-xs font-semibold text-ink-muted">
          URL / Canonical URL
          <input
            type="url"
            value={canonicalId === 'seo.serp-preview' ? data.url : data.canonicalUrl}
            onChange={(e) =>
              update(canonicalId === 'seo.serp-preview' ? { url: e.target.value } : { canonicalUrl: e.target.value })
            }
            className={inputCls}
          />
        </label>
        {canonicalId === 'seo.serp-preview' ? (
          <div className="rounded-lg border border-hairline bg-surface p-3">
            <div className="text-[11px] text-ink-muted">{data.url}</div>
            <div className="mt-0.5 truncate text-base font-medium text-[#1a0dab] dark:text-[#8ab4f8]">
              {data.title || 'Untitled Page'}
            </div>
            <div className="mt-0.5 line-clamp-2 text-xs text-ink-muted">
              {data.description || 'Meta description preview appears here.'}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  if (canonicalId === 'seo.utm-builder') {
    const data = parseJsonSafe(input, {
      url: 'https://toolsphere.app/',
      source: 'newsletter',
      medium: 'email',
      campaign: 'spring_launch',
      term: '',
      content: '',
    });
    const update = (patch: Partial<typeof data>) => onChange(JSON.stringify({ ...data, ...patch }, null, 2));
    return (
      <div className="space-y-2.5">
        <label className="block text-xs font-semibold text-ink-muted">
          Destination URL
          <input type="url" value={data.url} onChange={(e) => update({ url: e.target.value })} className={inputCls} />
        </label>
        <div className="grid grid-cols-2 gap-2.5">
          <label className="block text-xs font-semibold text-ink-muted">
            Source (utm_source)
            <input type="text" value={data.source} onChange={(e) => update({ source: e.target.value })} className={inputCls} />
          </label>
          <label className="block text-xs font-semibold text-ink-muted">
            Medium (utm_medium)
            <input type="text" value={data.medium} onChange={(e) => update({ medium: e.target.value })} className={inputCls} />
          </label>
          <label className="block text-xs font-semibold text-ink-muted">
            Campaign (utm_campaign)
            <input type="text" value={data.campaign} onChange={(e) => update({ campaign: e.target.value })} className={inputCls} />
          </label>
          <label className="block text-xs font-semibold text-ink-muted">
            Term (optional)
            <input type="text" value={data.term ?? ''} onChange={(e) => update({ term: e.target.value })} className={inputCls} />
          </label>
        </div>
      </div>
    );
  }

  return null;
}
