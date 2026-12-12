'use client';

import type { CategorySeed, ToolMetadata } from '@toolsphere/tools';
import Link from 'next/link';
import React, { useEffect, useMemo, useRef, useState } from 'react';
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
const HERO_WORDS = ['Business', 'Your Life', 'Everything', 'Education'] as const;

const CATEGORY_SHOWCASE = [
  {
    slug: 'pdf-document',
    title: 'PDF Tools',
    subtitle: 'Merge, split & compress PDFs',
    gradient: 'from-[#8B5CF6] to-[#6D28D9]',
    accentText: 'text-[#6D28D9]',
    featuredLabel: 'Merge PDF',
    featuredHref: '/tools/merge-pdf',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
      </svg>
    ),
  },
  {
    slug: 'image-photography',
    title: 'Image Tools',
    subtitle: 'Remove BG, crop & compress',
    gradient: 'from-[#FB923C] to-[#EA580C]',
    accentText: 'text-[#EA580C]',
    featuredLabel: 'Remove BG',
    featuredHref: '/tools/remove-background',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <polyline points="21 15 16 10 5 21" />
      </svg>
    ),
  },
  {
    slug: 'ai-ml-automation',
    title: 'AI Write',
    subtitle: 'Summarize, rewrite & draft',
    gradient: 'from-[#3B82F6] to-[#1D4ED8]',
    accentText: 'text-[#1D4ED8]',
    featuredLabel: 'Summarizer',
    featuredHref: '/tools/ai-text-summarizer',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
  },
  {
    slug: 'developer-programming',
    title: 'Developer',
    subtitle: 'JSON, JWT, Diff & converters',
    gradient: 'from-[#14B8A6] to-[#0F766E]',
    accentText: 'text-[#0F766E]',
    featuredLabel: 'JSON Format',
    featuredHref: '/tools/json-formatter',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    ),
  },
  {
    slug: 'seo-search',
    title: 'SEO & Calc',
    subtitle: 'SERP, meta, EMI & QR tools',
    gradient: 'from-[#F43F5E] to-[#BE123C]',
    accentText: 'text-[#BE123C]',
    featuredLabel: 'SERP Preview',
    featuredHref: '/tools/serp-snippet-preview',
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="11" cy="11" r="8" />
        <path d="m21 21-4.3-4.3" />
      </svg>
    ),
  },
] as const;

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
      // Ignore storage errors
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

  return (
    <div className="space-y-12">
      {/* Compact Recent Tools bar (TinyWow-style) */}
      {recentTools.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-ink-muted">Recent Tools:</span>
          {recentTools.map((rt) => (
            <Link
              key={rt.canonicalId}
              href={`/tools/${rt.slug}`}
              className="rounded-full border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-1 font-medium text-[#1D4ED8] transition-colors hover:bg-[#2563EB] hover:text-white dark:border-[#3B82F6]/40 dark:bg-[#1E3A8A]/35 dark:text-[#93C5FD]"
            >
              {rt.name}
            </Link>
          ))}
        </div>
      ) : null}

      {/* Hero Section */}
      <div className="space-y-6">
        <div className="mx-auto max-w-3xl space-y-4 text-center">
          <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink-primary sm:text-5xl">
            Free Tools to Make{' '}
            <span className="inline-flex items-center rounded-lg bg-[#0F766E] px-3.5 py-0.5 text-white shadow-sm">
              {HERO_WORDS[heroWordIndex]}
            </span>{' '}
            Simple
          </h1>
          <p className="text-sm text-ink-muted sm:text-base">
            We offer PDF, image, AI writing, developer, and SEO tools to make your work faster—private in your browser.
          </p>

          {/* TinyWow-style rounded-full Search bar with solid Search button */}
          <form
            onSubmit={(e) => e.preventDefault()}
            className="mx-auto mt-4 flex max-w-xl items-center gap-2 rounded-full border border-slate-200 bg-surface p-1.5 pl-4 shadow-[0_6px_24px_rgba(15,23,42,0.06)] focus-within:border-[#2563EB] dark:border-hairline dark:shadow-none"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="shrink-0 text-ink-muted">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tools (e.g. remove bg, merge pdf, json)..."
              aria-label="Search tools"
              className="w-full bg-transparent text-sm text-ink-primary outline-none placeholder:text-ink-muted"
            />
            <button
              type="submit"
              className="shrink-0 rounded-full bg-[#2563EB] px-5 py-2 font-display text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] cursor-pointer"
            >
              Search
            </button>
          </form>
        </div>

        {/* 5 Vibrant Full-Color Category Hero Cards */}
        {isDefaultView ? (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
            {CATEGORY_SHOWCASE.map((cat) => {
              const count = countByCat.get(cat.slug) ?? 0;
              return (
                <div
                  key={cat.slug}
                  className="group overflow-hidden rounded-2xl border border-slate-100 bg-surface shadow-[0_6px_24px_rgba(15,23,42,0.06)] transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_14px_32px_rgba(15,23,42,0.12)] dark:border-hairline"
                >
                  <button
                    type="button"
                    onClick={() => setActiveCategory(cat.slug)}
                    className={`flex w-full flex-col justify-between bg-gradient-to-br ${cat.gradient} p-4 text-left text-white cursor-pointer`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/20 backdrop-blur-xs">
                        {cat.icon}
                      </span>
                      <span className="rounded-full bg-white/20 px-2.5 py-0.5 font-mono text-[10px] font-semibold">
                        {count} tools
                      </span>
                    </div>
                    <div className="mt-5">
                      <div className="font-display text-base font-bold leading-tight">{cat.title}</div>
                      <div className="mt-0.5 text-[11px] text-white/85">{cat.subtitle}</div>
                    </div>
                  </button>
                  <div className="flex items-center justify-between px-3.5 py-2.5 text-[11px]">
                    <span className="text-ink-muted">Featured:</span>
                    <Link href={cat.featuredHref} className={`font-semibold hover:underline ${cat.accentText}`}>
                      {cat.featuredLabel}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {/* Clean White Trust Stats Bar (Real Numbers Only) */}
        {isDefaultView ? (
          <div className="grid grid-cols-2 gap-4 rounded-2xl border border-slate-100 bg-surface px-6 py-5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] sm:grid-cols-4 dark:border-hairline dark:shadow-none">
            {[
              { value: `${tools.length}+`, label: 'Live Online Tools' },
              { value: `${categories.length}`, label: 'Tool Categories' },
              { value: `${browserCount}`, label: '100% Private Browser Tools' },
              { value: 'Free', label: 'No Watermarks · Fast' },
            ].map((stat) => (
              <div key={stat.label} className="flex items-center justify-center gap-2.5 sm:border-r sm:border-hairline sm:last:border-none">
                <span className="font-display text-2xl font-extrabold text-[#2563EB] sm:text-3xl">{stat.value}</span>
                <span className="text-xs font-medium leading-tight text-ink-muted">{stat.label}</span>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Our Most Popular Tools + Clean Pill Filter Container */}
      <section className="space-y-6">
        <div className="space-y-2 text-center">
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink-primary sm:text-3xl">
            {isDefaultView ? 'Our Most Popular Tools' : `Filtered Tools (${filteredTools.length})`}
          </h2>
          <p className="text-sm text-ink-muted">
            Fast, clean, and ready to use right in your browser—no clutter.
          </p>
        </div>

        {/* Single rounded pill container for filter tabs */}
        <div className="no-scrollbar mx-auto flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-slate-200 bg-surface p-1.5 shadow-[0_2px_12px_rgba(15,23,42,0.04)] dark:border-hairline dark:shadow-none">
          <button
            type="button"
            onClick={() => setActiveCategory('all')}
            className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
              activeCategory === 'all'
                ? 'bg-[#2563EB] text-white shadow-xs'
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
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                activeCategory === cat.slug
                  ? 'bg-[#2563EB] text-white shadow-xs'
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
          No tools matched <code className="font-mono text-ink-primary">{query}</code>. Clear your search to browse all tools.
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
                      <Link href={`/category/${cat.slug}`} className="hover:text-[#2563EB]">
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
