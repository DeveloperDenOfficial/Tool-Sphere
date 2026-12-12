'use client';

import type { CategorySeed, ToolMetadata } from '@toolsphere/tools';
import { Badge } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CategoryIcon } from './CategoryIcon';

interface SearchIndexProps {
  readonly categories: readonly CategorySeed[];
  readonly tools: readonly ToolMetadata[];
}

const POPULAR_SLUGS = [
  'merge-pdf',
  'compress-pdf',
  'compress-image',
  'json-formatter',
  'ai-text-summarizer',
  'qr-code-generator',
] as const;

const RECENT_STORAGE_KEY = 'ts-recent-tool-slugs';
const HERO_WORDS = ['Business', 'Your Life', 'Everything', 'Education'] as const;

function ToolCard({ tool }: { readonly tool: ToolMetadata }) {
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="flex flex-col justify-between gap-3 rounded-xl border border-hairline bg-surface p-4 transition-all duration-200 hover:-translate-y-1 hover:border-[#2563EB] hover:shadow-lg md:p-5"
    >
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <CategoryIcon categorySlug={tool.categorySlug} />
          <Badge tone={tool.executionMethod === 'AI' ? 'signal' : tool.executionMethod === 'SERVER' ? 'signal' : 'teal'}>
            {tool.executionMethod === 'AI' ? 'AI' : tool.executionMethod === 'SERVER' ? 'Server' : 'Browser'}
          </Badge>
        </div>
        <div>
          <h3 className="font-display text-base font-semibold text-ink-primary">{tool.name}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{tool.shortDescription}</p>
        </div>
      </div>
      <div className="flex items-center justify-between pt-1 font-mono text-xs text-ink-muted">
        <span>{tool.accessTier}</span>
        <span className="text-signal-text">&rarr;</span>
      </div>
    </Link>
  );
}

export function SearchIndex({ categories, tools }: SearchIndexProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);
  const [heroWordIndex, setHeroWordIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setHeroWordIndex((prev) => (prev + 1) % HERO_WORDS.length);
    }, 2500);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          setRecentSlugs(parsed.filter((s): s is string => typeof s === 'string').slice(0, 4));
        }
      }
    } catch {
      // Ignore storage access errors
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const popularTools = useMemo(
    () => POPULAR_SLUGS.map((slug) => tools.find((t) => t.slug === slug)).filter((t): t is ToolMetadata => Boolean(t)),
    [tools],
  );

  const recentTools = useMemo(
    () => recentSlugs.map((slug) => tools.find((t) => t.slug === slug)).filter((t): t is ToolMetadata => Boolean(t)),
    [recentSlugs, tools],
  );

  const filteredTools = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tools.filter((t) => {
      const matchesCat = activeCategory === 'all' || t.categorySlug === activeCategory;
      if (!matchesCat) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.shortDescription.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.includes(q)) ||
        t.synonyms.some((syn) => syn.includes(q))
      );
    });
  }, [query, activeCategory, tools]);

  const toolsByCategory = useMemo(() => {
    const map = new Map<string, ToolMetadata[]>();
    for (const tool of filteredTools) {
      const list = map.get(tool.categorySlug) ?? [];
      list.push(tool);
      map.set(tool.categorySlug, list);
    }
    return map;
  }, [filteredTools]);

  const showShortcuts = query.trim() === '' && activeCategory === 'all';

  return (
    <div className="space-y-9">
      <div className="mx-auto max-w-3xl space-y-4 text-center">
        <Badge tone="teal">{tools.length} LIVE TOOLS</Badge>
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">
          Fast, private utilities for{' '}
          <span className="inline-flex items-center rounded-xl bg-[#EEF2FF] px-3 py-0.5 text-[#4F46E5] dark:bg-[#312E81]/50 dark:text-[#A5B4FC]">
            {HERO_WORDS[heroWordIndex]}
          </span>
        </h1>
        <p className="text-base text-ink-muted sm:text-lg">
          PDFs, images, developer converters, calculators, SEO checks, and AI writing—zero redirects.
        </p>

        <div className="mx-auto mt-5 flex max-w-2xl items-center gap-3 rounded-xl border border-hairline bg-surface px-4 py-3 focus-within:border-[#2563EB] focus-within:ring-2 focus-within:ring-[#2563EB]/20">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-ink-muted">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools (e.g. merge pdf, compress image, csv, jwt)..."
            aria-label="Search tools"
            className="w-full bg-transparent text-base text-ink-primary outline-none placeholder:text-ink-muted"
          />
          <kbd className="hidden rounded-md border border-hairline bg-inset px-2 py-0.5 font-mono text-xs text-ink-muted sm:inline-block">
            /
          </kbd>
        </div>
      </div>

      {/* Horizontal single-row scrollable pills on mobile (< 768px) */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 md:flex-wrap md:justify-center">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
            activeCategory === 'all'
              ? 'border-[#2563EB] bg-[#2563EB] text-white'
              : 'border-hairline bg-surface text-ink-muted hover:text-ink-primary'
          }`}
        >
          All ({tools.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.slug}
            type="button"
            onClick={() => setActiveCategory(cat.slug)}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors cursor-pointer ${
              activeCategory === cat.slug
                ? 'border-[#2563EB] bg-[#2563EB] text-white'
                : 'border-hairline bg-surface text-ink-muted hover:text-ink-primary'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Above-the-fold Recent & Popular Tools shortcuts */}
      {showShortcuts ? (
        <div className="space-y-8">
          {recentTools.length > 0 ? (
            <section aria-labelledby="recent-tools-heading" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 id="recent-tools-heading" className="font-display text-lg font-bold">
                  Recent Tools
                </h2>
                <Link href="/dashboard" className="font-mono text-xs text-signal-text hover:underline">
                  Workspace &rarr;
                </Link>
              </div>
              <div className="flex flex-wrap gap-2">
                {recentTools.map((rt) => (
                  <Link
                    key={rt.canonicalId}
                    href={`/tools/${rt.slug}`}
                    className="inline-flex items-center gap-2 rounded-lg border border-hairline bg-surface px-3.5 py-2 text-sm font-medium hover:border-[#2563EB]"
                  >
                    <span>{rt.name}</span>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          <section aria-labelledby="popular-tools-heading" className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-hairline pb-2">
              <h2 id="popular-tools-heading" className="font-display text-xl font-bold tracking-tight">
                Popular Tools
              </h2>
              <span className="font-mono text-xs text-ink-muted">6 QUICK START</span>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
              {popularTools.map((tool) => (
                <ToolCard key={tool.canonicalId} tool={tool} />
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {filteredTools.length === 0 ? (
        <div className="rounded-xl border border-hairline bg-surface p-8 text-center text-sm text-ink-muted">
          No tools matched <code className="font-mono text-ink-primary">{query}</code>. Clear your search filter to browse all tools.
        </div>
      ) : (
        <div className="space-y-10">
          {categories.map((cat) => {
            const items = toolsByCategory.get(cat.slug) ?? [];
            if (items.length === 0) return null;
            const isIndexable = items.length >= cat.minToolsToShow;
            return (
              <section key={cat.slug} aria-labelledby={`cat-${cat.slug}`} className="space-y-4">
                <div className="flex items-baseline justify-between border-b border-hairline pb-2.5">
                  <h2 id={`cat-${cat.slug}`} className="font-display text-xl font-bold tracking-tight">
                    {isIndexable ? (
                      <Link href={`/category/${cat.slug}`} className="hover:text-signal-text">
                        {cat.name}
                      </Link>
                    ) : (
                      cat.name
                    )}
                  </h2>
                  <span className="font-mono text-xs text-ink-muted">{items.length} tools</span>
                </div>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
                  {items.map((tool) => (
                    <ToolCard key={tool.canonicalId} tool={tool} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
