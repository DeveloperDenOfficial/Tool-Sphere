'use client';

import type { CategorySeed, ToolMetadata } from '@toolsphere/tools';
import { Badge } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useEffect, useMemo, useRef, useState } from 'react';

interface SearchIndexProps {
  readonly categories: readonly CategorySeed[];
  readonly tools: readonly ToolMetadata[];
}

export function SearchIndex({ categories, tools }: SearchIndexProps) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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

  return (
    <div className="space-y-10">
      <div className="mx-auto max-w-3xl text-center space-y-4">
        <Badge tone="teal" className="font-mono">
          {tools.length} LIVE BROWSER-FIRST TOOLS
        </Badge>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
          Fast, private utilities for{' '}
          <span className="text-signal-text">everyday work</span>
        </h1>
        <p className="text-lg text-ink-muted">
          PDFs, images, developer tools, calculators, and SEO checks—running directly in your browser with zero redirects.
        </p>

        <div className="mx-auto mt-6 flex max-w-2xl items-center gap-3 rounded-full border border-hairline bg-surface px-5 py-3 shadow-sm focus-within:border-signal">
          <span className="text-sm font-medium text-ink-muted">Search</span>
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tools, formats, or tasks (e.g. json, compress pdf, jwt)..."
            aria-label="Search tools"
            className="w-full bg-transparent text-base text-ink-primary outline-none placeholder:text-ink-muted"
          />
          <kbd className="rounded-md border border-hairline bg-inset px-2 py-0.5 font-mono text-xs text-ink-muted">
            /
          </kbd>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
            activeCategory === 'all'
              ? 'border-signal-btn bg-signal-btn text-signal-btn-ink'
              : 'border-hairline bg-surface text-ink-muted hover:text-ink-primary'
          }`}
        >
          All Categories ({tools.length})
        </button>
        {categories.map((cat) => (
          <button
            key={cat.slug}
            type="button"
            onClick={() => setActiveCategory(cat.slug)}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
              activeCategory === cat.slug
                ? 'border-signal-btn bg-signal-btn text-signal-btn-ink'
                : 'border-hairline bg-surface text-ink-muted hover:text-ink-primary'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {filteredTools.length === 0 ? (
        <div className="rounded-lg border border-hairline bg-surface p-8 text-center text-sm text-ink-muted">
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
                  <h2 id={`cat-${cat.slug}`} className="text-xl font-bold tracking-tight">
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
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((tool) => (
                    <Link
                      key={tool.canonicalId}
                      href={`/tools/${tool.slug}`}
                      className="flex flex-col justify-between gap-3 rounded-lg border border-hairline bg-surface p-5 shadow-sm transition-all duration-fast hover:-translate-y-0.5 hover:border-signal/50 hover:shadow-md"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-semibold text-ink-primary">{tool.name}</h3>
                          <Badge tone={tool.executionMethod === 'SERVER' ? 'signal' : 'teal'}>
                            {tool.executionMethod === 'SERVER' ? 'Server' : 'Browser'}
                          </Badge>
                        </div>
                        <p className="text-sm text-ink-muted">{tool.shortDescription}</p>
                      </div>
                      <div className="flex items-center justify-between pt-2 text-xs font-medium text-signal-text">
                        <span>Open tool</span>
                        <span aria-hidden="true">&rarr;</span>
                      </div>
                    </Link>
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
