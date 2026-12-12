'use client';

import type { ToolMetadata } from '@toolsphere/tools';
import { Badge } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useEffect, useRef, useState } from 'react';
import { CategoryIcon } from './CategoryIcon';
import { getExecutionNote, getToolGuide } from './toolGuides';

export function ToolCard({ tool }: { readonly tool: ToolMetadata }) {
  const [infoOpen, setInfoOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!infoOpen) return undefined;
    const onDocClick = (e: MouseEvent) => {
      if (cardRef.current && !cardRef.current.contains(e.target as Node)) {
        setInfoOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInfoOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [infoOpen]);

  return (
    <div
      ref={cardRef}
      onMouseLeave={() => setInfoOpen(false)}
      className="group relative flex flex-col"
    >
      <Link
        href={`/tools/${tool.slug}`}
        className="flex h-full flex-col justify-between gap-2.5 rounded-xl border border-hairline bg-surface p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2563EB] hover:shadow-md"
      >
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <CategoryIcon categorySlug={tool.categorySlug} />
            <div className="flex items-center gap-1.5">
              <Badge tone={tool.executionMethod === 'AI' ? 'signal' : tool.executionMethod === 'SERVER' ? 'signal' : 'teal'}>
                {tool.executionMethod === 'AI' ? 'AI' : tool.executionMethod === 'SERVER' ? 'Server' : 'Free'}
              </Badge>
              <button
                type="button"
                aria-label={`Details about ${tool.name}`}
                aria-expanded={infoOpen}
                onMouseEnter={() => setInfoOpen(true)}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setInfoOpen((prev) => !prev);
                }}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-hairline bg-inset text-ink-muted transition-colors hover:border-[#2563EB] hover:text-[#2563EB] focus-visible:outline-2 focus-visible:outline-[#2563EB]"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
              </button>
            </div>
          </div>

          <div>
            <h3 className="font-display text-[15px] font-semibold leading-snug text-ink-primary group-hover:text-[#2563EB]">
              {tool.name}
            </h3>
            <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-muted">
              {tool.shortDescription}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between pt-1 font-mono text-[11px] text-ink-muted">
          <span>{tool.executionMethod === 'BROWSER' ? 'Browser · Private' : tool.accessTier}</span>
          <span className="text-signal-text transition-transform group-hover:translate-x-0.5">&rarr;</span>
        </div>
      </Link>

      {infoOpen ? (
        <div
          role="tooltip"
          className="absolute right-0 top-12 z-30 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-hairline bg-surface p-3.5 shadow-xl"
        >
          <div className="font-display text-xs font-semibold text-ink-primary">{tool.name}</div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{getToolGuide(tool)}</p>
          <div className="mt-2.5 inline-flex items-center rounded-md bg-inset px-2 py-1 font-mono text-[11px] text-ink-muted">
            {getExecutionNote(tool)}
          </div>
        </div>
      ) : null}
    </div>
  );
}
