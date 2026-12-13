'use client';

import Link from 'next/link';
import React, { useMemo, useState } from 'react';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'her', 'was',
  'one', 'our', 'out', 'with', 'that', 'this', 'from', 'have', 'your', 'will',
]);

export function KeywordDensityWorkspace() {
  const [text, setText] = useState(
    'Tool Sphere helps teams compress PDF files, remove image backgrounds, and format JSON quickly inside the browser.',
  );

  const result = useMemo(() => {
    const words = text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2);
    const counts = new Map<string, number>();
    for (const w of words) {
      if (STOP_WORDS.has(w)) continue;
      counts.set(w, (counts.get(w) ?? 0) + 1);
    }
    const topKeywords = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([word, count]) => ({
        word,
        count,
        pct: words.length > 0 ? Number(((count / words.length) * 100).toFixed(2)) : 0,
      }));
    return { totalWords: words.length, topKeywords };
  }, [text]);

  const readMins = Math.max(1, Math.ceil(result.totalWords / 200));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-hairline bg-surface p-5 lg:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-muted">Paste Article / Draft</span>
            <span className="font-mono text-[11px] text-ink-muted">
              {result.totalWords} words · ~{readMins} min read
            </span>
          </div>
          <textarea
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Paste your text here..."
            className="w-full rounded-xl border border-hairline bg-inset p-3 text-sm text-ink-primary outline-none focus:border-[#0071e7]"
          />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-ink-muted">Top Keywords (Stop-words Excluded)</span>
          {result.topKeywords.length === 0 ? (
            <div className="grid h-60 place-items-center rounded-xl border border-dashed border-hairline bg-inset text-xs text-ink-muted">
              Enter more text to calculate density.
            </div>
          ) : (
            <div className="divide-y divide-hairline overflow-hidden rounded-xl border border-hairline">
              {result.topKeywords.map((row) => (
                <div key={row.word} className="flex items-center gap-3 px-3.5 py-2 text-xs">
                  <span className="w-28 truncate font-mono font-semibold text-ink-primary">{row.word}</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-inset">
                    <div className="h-full rounded-full bg-[#4F46E5]" style={{ width: `${Math.min(100, row.pct * 5)}%` }} />
                  </div>
                  <span className="w-16 text-right font-mono tabular-nums text-ink-muted">
                    {row.count} ({row.pct}%)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-hairline bg-surface px-4 py-3 text-xs">
        <span className="font-semibold text-ink-muted">Next step:</span>
        <Link href="/tools/serp-snippet-preview" className="rounded-full border border-hairline bg-inset px-3 py-1 font-semibold hover:border-[#0071e7]">
          SERP Snippet Preview →
        </Link>
        <Link href="/tools/meta-tag-generator" className="rounded-full border border-hairline bg-inset px-3 py-1 font-semibold hover:border-[#0071e7]">
          Meta Tag Generator →
        </Link>
      </div>
    </div>
  );
}
