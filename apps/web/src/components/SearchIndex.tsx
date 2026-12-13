'use client';

import type { CategorySeed, ToolMetadata } from '@toolsphere/tools';
import Link from 'next/link';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_HOMEPAGE_HERO, type HomepageHeroConfig } from '@/lib/homepageHero';
import { filterTools, openGlobalSearch } from '@/lib/toolSearch';
import { HowItWorksSection } from './HowItWorksSection';
import { useI18n } from './SiteShell';
import { StudioDeck } from './StudioDeck';
import { ToolCard } from './ToolCard';

interface SearchIndexProps {
  readonly categories: readonly CategorySeed[];
  readonly tools: readonly ToolMetadata[];
  readonly mode?: 'home' | 'directory';
  readonly heroConfig?: HomepageHeroConfig;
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

export function SearchIndex({
  categories,
  tools,
  mode = 'home',
  heroConfig = DEFAULT_HOMEPAGE_HERO,
}: SearchIndexProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [recentSlugs, setRecentSlugs] = useState<string[]>([]);
  const { t } = useI18n();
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

    if (mode !== 'directory') return;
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
  }, [mode]);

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

  const filteredTools = useMemo(
    () => filterTools(tools, query, activeCategory),
    [query, activeCategory, tools],
  );

  const toolsByCategory = useMemo(() => {
    const map = new Map<string, ToolMetadata[]>();
    for (const tool of filteredTools) {
      const list = map.get(tool.categorySlug) ?? [];
      list.push(tool);
      map.set(tool.categorySlug, list);
    }
    return map;
  }, [filteredTools]);

  const browserCount = useMemo(() => tools.filter((t) => t.executionMethod === 'BROWSER').length, [tools]);

  // FULL DIRECTORY MODE (/tools)
  if (mode === 'directory') {
    return (
      <div className="space-y-8">
        <section ref={directoryRef} id="tool-directory" className="scroll-mt-20 space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink-primary">
                All Tools ({filteredTools.length})
              </h1>
              <p className="text-sm text-ink-muted">
                Browse every PDF, image, developer, writing, SEO, and calculator utility in one place.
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

          <div className="no-scrollbar flex w-full max-w-full gap-1 overflow-x-auto rounded-full border border-hairline bg-surface p-1.5 shadow-xs sm:w-fit">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`shrink-0 cursor-pointer rounded-full px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                activeCategory === 'all' ? 'bg-ink-primary text-canvas shadow-xs' : 'text-ink-muted hover:text-ink-primary'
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
                  activeCategory === cat.slug ? 'bg-ink-primary text-canvas shadow-xs' : 'text-ink-muted hover:text-ink-primary'
                }`}
              >
                {cat.name.split(' ')[0]}
              </button>
            ))}
          </div>
        </section>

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
      </div>
    );
  }

  // HOME MODE (Approved Curated 8 + Interactive How It Works + Monochrome 4-Stat Row)
  return (
    <div className="space-y-12">
      <StudioDeck
        categories={categories}
        totalTools={tools.length}
        countByCategory={countByCat}
        heroConfig={heroConfig}
        onExploreCategory={(slug) => {
          window.location.href = `/category/${slug}`;
        }}
      />

      <section aria-label="Everyday essentials" className="space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 shrink-0">
            <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
              {query.trim() ? `Search Results (${filteredTools.length})` : t('home.essentials.title', 'Everyday Essentials')}
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted sm:text-sm">
              {query.trim()
                ? `Showing matching tools for "${query.trim()}".`
                : t('home.essentials.subtitle', 'Fast, private utilities—ready in one click.')}
            </p>
          </div>

          <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:items-center lg:w-auto lg:flex-1 lg:justify-end">
            <div className="relative flex w-full items-center rounded-xl border border-hairline bg-surface px-3.5 shadow-xs transition-all focus-within:border-[#0071e7] focus-within:ring-2 focus-within:ring-[#0071e7]/20 sm:flex-1 lg:max-w-md xl:max-w-lg">
              <svg
                className="h-4 w-4 shrink-0 text-ink-muted"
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
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('hero.searchPlaceholder', 'Search any tool (pdf, remove bg, json, qr)...')}
                aria-label="Search tools"
                className="min-h-[46px] w-full bg-transparent px-3 text-sm text-ink-primary placeholder:text-ink-muted focus:outline-none"
              />
              {query.trim() ? (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  className="min-h-[28px] rounded-md bg-inset px-2 text-xs font-semibold text-ink-muted hover:text-ink-primary"
                >
                  Clear
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => openGlobalSearch(query)}
                title="Open Global Search (Ctrl+K)"
                className="hidden shrink-0 whitespace-nowrap rounded border border-hairline bg-inset px-2 py-0.5 font-mono text-[10px] text-ink-muted transition hover:border-[#0071e7] hover:text-[#0071e7] sm:inline-block"
              >
                Ctrl+K
              </button>
            </div>

            <Link
              href="/tools"
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#0071e7] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#0062c8] hover:shadow-md"
            >
              <span>{t('hero.browseAll', 'Browse all tools')}</span>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>

        {query.trim() && filteredTools.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-hairline bg-surface p-8 text-center text-sm text-ink-muted">
            No tools matched &ldquo;{query.trim()}&rdquo;. Try another keyword or press{' '}
            <kbd className="rounded border border-hairline bg-inset px-1.5 py-0.5 font-mono text-xs">Ctrl+K</kbd>.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {(query.trim() ? filteredTools.slice(0, 12) : popularTools).map((tool) => (
              <ToolCard key={tool.canonicalId} tool={tool} />
            ))}
          </div>
        )}

        {heroConfig.showRecentTools && recentTools.length > 0 ? (
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2 text-xs">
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
      </section>

      <HowItWorksSection
        totalTools={tools.length}
        browserCount={browserCount}
        categoriesCount={categories.length}
      />
    </div>
  );
}
