'use client';

import type { ToolMetadata } from '@toolsphere/tools';
import { useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { filterTools, GLOBAL_SEARCH_OPEN_EVENT } from '@/lib/toolSearch';

interface GlobalSearchModalProps {
  readonly tools: readonly ToolMetadata[];
}

export function GlobalSearchModal({ tools }: GlobalSearchModalProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const matches = useMemo(() => filterTools(tools, query).slice(0, 10), [tools, query]);

  useEffect(() => {
    const onOpenEvent = (e: Event) => {
      const detail = (e as CustomEvent<{ initialQuery?: string }>).detail;
      if (typeof detail?.initialQuery === 'string') {
        setQuery(detail.initialQuery);
      }
      setActiveIdx(0);
      setOpen(true);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };

    window.addEventListener(GLOBAL_SEARCH_OPEN_EVENT, onOpenEvent);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener(GLOBAL_SEARCH_OPEN_EVENT, onOpenEvent);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const id = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      window.clearTimeout(id);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    if (activeIdx >= matches.length) setActiveIdx(0);
  }, [matches.length, activeIdx]);

  if (!open) return null;

  function selectTool(slug: string) {
    setOpen(false);
    router.push(`/tools/${slug}`);
  }

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' && matches.length > 0) {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % matches.length);
    } else if (e.key === 'ArrowUp' && matches.length > 0) {
      e.preventDefault();
      setActiveIdx((prev) => (prev - 1 + matches.length) % matches.length);
    } else if (e.key === 'Enter' && matches[activeIdx]) {
      e.preventDefault();
      selectTool(matches[activeIdx].slug);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global tool search"
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/55 p-4 pt-16 backdrop-blur-xs sm:pt-20"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-hairline bg-surface shadow-2xl">
        <div className="flex items-center border-b border-hairline px-4">
          <svg
            className="h-5 w-5 shrink-0 text-[#2563EB]"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Jump to any tool (e.g. merge pdf, remove bg, json)..."
            aria-label="Search all tools"
            className="min-h-[52px] w-full bg-transparent px-3 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded border border-hairline bg-inset px-2 py-0.5 font-mono text-[11px] text-ink-muted hover:text-ink-primary"
          >
            ESC
          </button>
        </div>

        <div className="max-h-80 space-y-1 overflow-y-auto p-2">
          {matches.length === 0 ? (
            <div className="p-6 text-center text-xs text-ink-muted">
              No matching tools found for &ldquo;{query.trim()}&rdquo;.
            </div>
          ) : (
            matches.map((tool, idx) => {
              const isSelected = idx === activeIdx;
              return (
                <button
                  key={tool.canonicalId}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => selectTool(tool.slug)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    isSelected
                      ? 'bg-[#2563EB]/12 text-[#2563EB] dark:bg-[#2563EB]/25 dark:text-white'
                      : 'text-ink-primary hover:bg-inset'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{tool.name}</div>
                    <div className="truncate text-xs text-ink-muted">{tool.shortDescription}</div>
                  </div>
                  <span className="shrink-0 rounded-md bg-inset px-2 py-0.5 font-mono text-[10px] text-ink-muted">
                    {tool.categorySlug.split('-')[0]}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-hairline bg-inset/70 px-4 py-2 text-[11px] text-ink-muted">
          <span>
            Use <kbd className="font-mono">↑</kbd> <kbd className="font-mono">↓</kbd> to navigate ·{' '}
            <kbd className="font-mono">Enter</kbd> to open
          </span>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              router.push('/tools');
            }}
            className="font-semibold text-[#2563EB] hover:underline"
          >
            Browse all tools →
          </button>
        </div>
      </div>
    </div>
  );
}
