'use client';

import type { CategorySeed, ToolMetadata } from '@toolsphere/tools';
import Link from 'next/link';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StudioDeck } from './StudioDeck';
import { ToolCard } from './ToolCard';

interface SearchIndexProps {
  readonly categories: readonly CategorySeed[];
  readonly tools: readonly ToolMetadata[];
}

const POPULAR_SLUGS = [
  'remove-background',
  'merge-pdf',
  'compress-pdf',
  'compress-image',
  'json-formatter',
  'ai-text-summarizer',
  'split-pdf',
  'qr-code-generator',
] as const;

const RECENT_STORAGE_KEY = 'ts-recent-tool-slugs';

export function SearchIndex({ categories, tools }: SearchIndexProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const directoryRef = useRef<HTMLElement>(null);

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
      // Ignore storage errors
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') ||
        ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')
      ) {
        e.preventDefault();
        directoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.setTimeout(() => inputRef.current?.focus(), 120);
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

  const countByCat = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of tools) map.set(t.categorySlug, (map.get(t.categorySlug) ?? 0) + 1);
    return map;
  }, [tools]);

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

  const isDefaultView = query.trim() === '' && activeCategory === 'all';
  const browserCount = useMemo(() => tools.filter((t) => t.executionMethod === 'BROWSER').length, [tools]);

  const handleExploreCategory = (categorySlug: string) => {
    setQuery('');
    setActiveCategory(categorySlug);
    directoryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="space-y-12">
      {/* Approved Mobile-First Dynamic Auto-Animating Studio Deck */}
      <StudioDeck
        categories={categories}
        totalTools={tools.length}
        countByCategory={countByCat}
        onExploreCategory={handleExploreCategory}
      />

      {/* Compact Recent Tools bar placed cleanly below the Deck */}
      {recentTools.length > 0 ? (
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="font-semibold text-ink-muted">Recent Tools:</span>
          {recentTools.map((rt) => (
            <Link
              key={rt.canonicalId}
              href={`/tools/${rt.slug}`}
              className="rounded-full border border-[#4F46E5]/25 bg-[#4F46E5]/10 px-3 py-1 font-medium text-[#4F46E5] transition-colors hover:bg-[#4F46E5] hover:text-white dark:border-[#818CF8]/35 dark:bg-[#818CF8]/15 dark:text-[#A5B4FC]"
            >
              {rt.name}
            </Link>
          ))}
        </div>
      ) : null}

      {/* Tool Directory: Search + Category Pill Filter + Popular / Filtered Grid */}
      <section ref={directoryRef} id="tool-directory" className="scroll-mt-20 space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
              {isDefaultView ? 'Most Popular Tools' : `Filtered Tools (${filteredTools.length})`}
            </h2>
            <p className="text-sm text-ink-muted">
              Fast, clean, and ready to use right in your browser—click any card or tap the info icon for a quick guide.
            </p>
          </div>

          <form
            onSubmit={(e) => e.preventDefault()}
            className="flex w-full items-center gap-2 rounded-full border border-hairline bg-surface px-4 py-2 shadow-xs focus-within:border-[#4F46E5] sm:w-80"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-ink-muted">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tools… (⌘K or /)"
              aria-label="Search tools"
              className="w-full bg-transparent text-sm text-ink-primary outline-none placeholder:text-ink-muted"
            />
          </form>
        </div>

        {/* Single rounded pill container for filter tabs (mobile horizontal scroll) */}
        <div className="no-scrollbar flex w-full max-w-full gap-1 overflow-x-auto rounded-full border border-hairline bg-surface p-1.5 shadow-xs sm:w-fit">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`shrink-0 cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
              activeCategory === 'all'
                ? 'bg-ink-primary text-canvas shadow-xs'
                : 'text-ink-muted hover:text-ink-primary'
            }`}
          >
            All Tools
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setActiveCategory(cat.slug)}
              className={`shrink-0 cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                activeCategory === cat.slug
                  ? 'bg-ink-primary text-canvas shadow-xs'
                  : 'text-ink-muted hover:text-ink-primary'
              }`}
            >
              {cat.name.split(' ')[0]}
            </button>
          ))}
        </div>

        {isDefaultView ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {popularTools.map((tool) => (
              <ToolCard key={tool.canonicalId} tool={tool} />
            ))}
          </div>
        ) : null}
      </section>

      {/* Full Categorized Directory */}
      {filteredTools.length === 0 ? (
        <div className="rounded-2xl border border-hairline bg-surface p-8 text-center text-sm text-ink-muted">
          No tools matched <code className="font-mono text-ink-primary">{query}</code>. Clear your search to browse all {tools.length} tools.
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
                      <Link href={`/category/${cat.slug}`} className="hover:text-[#4F46E5] dark:hover:text-[#818CF8]">
                        {cat.name}
                      </Link>
                    ) : (
                      cat.name
                    )}
                  </h2>
                  <span className="font-mono text-xs text-ink-muted">{items.length} tools</span>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {items.map((tool) => (
                    <ToolCard key={tool.canonicalId} tool={tool} />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Clean Deck Value Strip (Real Live Metrics Only) */}
      <section
        aria-label="Why Tool Sphere"
        className="grid grid-cols-1 gap-5 rounded-3xl border border-hairline bg-inset p-6 sm:grid-cols-3 sm:p-8"
      >
        <div className="space-y-1.5">
          <h3 className="font-display text-base font-bold text-ink-primary">Private by Default</h3>
          <p className="text-sm leading-relaxed text-ink-muted">
            {browserCount} of {tools.length} tools process files directly in your browser memory—no waiting queues or silent uploads.
          </p>
        </div>
        <div className="space-y-1.5">
          <h3 className="font-display text-base font-bold text-ink-primary">Clear, Human Guides</h3>
          <p className="text-sm leading-relaxed text-ink-muted">
            Every tool card includes a high-contrast info icon explaining what it does and when to use it.
          </p>
        </div>
        <div className="space-y-1.5">
          <h3 className="font-display text-base font-bold text-ink-primary">Built for Daily Speed</h3>
          <p className="text-sm leading-relaxed text-ink-muted">
            Press <kbd className="rounded border border-hairline bg-surface px-1.5 py-0.5 font-mono text-xs">⌘K</kbd> or{' '}
            <kbd className="rounded border border-hairline bg-surface px-1.5 py-0.5 font-mono text-xs">/</kbd> anywhere to jump straight to any tool.
          </p>
        </div>
      </section>
    </div>
  );
}
