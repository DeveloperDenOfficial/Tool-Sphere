'use client';

import type { ToolMetadata } from '@toolsphere/tools';
import Link from 'next/link';
import React, { useEffect, useRef, useState } from 'react';
import { ToolLiveIcon } from './LiveToolSvg';
import { getExecutionNote, getToolGuide } from './toolGuides';

const CATEGORY_LABEL_STYLE: Record<string, { label: string; color: string }> = {
  'pdf-document': { label: 'PDF Tools', color: 'text-[#6D28D9] dark:text-[#A78BFA]' },
  'image-photography': { label: 'Image Tools', color: 'text-[#EA580C] dark:text-[#FB923C]' },
  'developer-programming': { label: 'Developer', color: 'text-[#0D9488] dark:text-[#5EEAD4]' },
  'writing-text-publishing': { label: 'Writing Tools', color: 'text-[#2563EB] dark:text-[#93C5FD]' },
  'math-science-engineering': { label: 'Calculators', color: 'text-[#059669] dark:text-[#34D399]' },
  'seo-search': { label: 'SEO Tools', color: 'text-[#D97706] dark:text-[#FBBF24]' },
  'personal-productivity': { label: 'Productivity', color: 'text-[#E11D48] dark:text-[#FB7185]' },
  'ai-ml-automation': { label: 'AI Write', color: 'text-[#2563EB] dark:text-[#60A5FA]' },
};

const FLAGSHIP_SLUGS = new Set([
  'remove-background',
  'compress-pdf',
  'merge-pdf',
  'compress-image',
]);

export function ToolCard({ tool }: { readonly tool: ToolMetadata }) {
  const [infoOpen, setInfoOpen] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);
  const isFlagship = FLAGSHIP_SLUGS.has(tool.slug);
  const catStyle = CATEGORY_LABEL_STYLE[tool.categorySlug] ?? {
    label: 'Utility',
    color: 'text-ink-muted',
  };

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
        className="flex h-full flex-col gap-2.5 rounded-2xl border border-slate-100 bg-surface p-4 shadow-[0_2px_10px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-1 hover:border-slate-200 hover:shadow-[0_12px_28px_rgba(15,23,42,0.08)] dark:border-hairline dark:shadow-none dark:hover:border-[#3B82F6]/60"
      >
        {/* TinyWow-inspired clean horizontal header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <ToolLiveIcon slug={tool.slug} categorySlug={tool.categorySlug} />
            <div className="min-w-0">
              <h3 className="truncate font-display text-[15px] font-bold leading-snug text-ink-primary transition-colors group-hover:text-[#2563EB]">
                {tool.name}
              </h3>
              <div className="mt-0.5 flex items-center gap-1.5">
                <span className={`text-[11px] font-semibold ${catStyle.color}`}>
                  {catStyle.label}
                </span>
                {isFlagship ? (
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#2563EB]" title="Popular Tool" />
                ) : null}
              </div>
            </div>
          </div>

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
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EFF6FF] text-[#2563EB] opacity-80 transition-all hover:bg-[#2563EB] hover:text-white hover:opacity-100 focus-visible:outline-2 focus-visible:outline-[#2563EB] dark:bg-[#1E3A8A]/40 dark:text-[#93C5FD]"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 4.75a1.25 1.25 0 1 1-1.25 1.25A1.25 1.25 0 0 1 12 6.75ZM13.5 17h-3a.75.75 0 0 1 0-1.5h.75v-4h-.5a.75.75 0 0 1 0-1.5h1.25a.75.75 0 0 1 .75.75v4.75h.75a.75.75 0 0 1 0 1.5Z" />
            </svg>
          </button>
        </div>

        <p className="line-clamp-2 text-[13px] leading-relaxed text-ink-muted">
          {tool.shortDescription}
        </p>
      </Link>

      {infoOpen ? (
        <div
          role="tooltip"
          className="absolute right-0 top-12 z-30 w-72 max-w-[calc(100vw-2rem)] rounded-xl border border-hairline bg-surface p-3.5 shadow-xl"
        >
          <div className="font-display text-xs font-bold text-ink-primary">{tool.name}</div>
          <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{getToolGuide(tool)}</p>
          <div className="mt-2.5 inline-flex items-center rounded-md bg-inset px-2 py-1 font-mono text-[11px] text-ink-muted">
            {getExecutionNote(tool)}
          </div>
        </div>
      ) : null}
    </div>
  );
}
