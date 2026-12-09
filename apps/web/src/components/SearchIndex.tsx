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
    if (!q) return tools;
    return tools.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.shortDescription.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.includes(q)) ||
        t.synonyms.some((syn) => syn.includes(q)),
    );
  }, [query, tools]);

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
    <div className="space-y-7">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">
            Precision utilities, directly in your browser.
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {tools.length} core tools. Zero redirects, private by default.
          </p>
        </div>
        <Badge tone="teal" className="font-mono">
          {filteredTools.length} SHOWN
        </Badge>
      </div>

      <div className="flex items-center gap-2.5 rounded-md border border-hairline bg-surface px-3.5 py-2.5 focus-within:border-signal">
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
        <kbd className="rounded-sm border border-hairline px-1.5 py-0.5 font-mono text-xs text-ink-muted">
          /
        </kbd>
      </div>

      {filteredTools.length === 0 ? (
        <div className="rounded-md border border-hairline bg-surface p-6 text-sm text-ink-muted">
          No tools matched <code className="font-mono text-ink-primary">{query}</code>. Clear the search filter to browse all categories.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {categories.map((cat) => {
            const items = toolsByCategory.get(cat.slug) ?? [];
            if (items.length === 0) return null;
            const isIndexable = items.length >= cat.minToolsToShow;
            return (
              <section key={cat.slug} aria-labelledby={`cat-${cat.slug}`}>
                <div className="mb-1 flex items-baseline justify-between border-b border-hairline pb-2">
                  <h2 id={`cat-${cat.slug}`} className="font-display text-base font-semibold">
                    {isIndexable ? (
                      <Link href={`/category/${cat.slug}`} className="hover:text-signal-text">
                        {cat.name}
                      </Link>
                    ) : (
                      cat.name
                    )}
                  </h2>
                  <span className="font-mono text-xs text-ink-muted">{items.length}</span>
                </div>
                <div>
                  {items.map((tool) => (
                    <Link
                      key={tool.canonicalId}
                      href={`/tools/${tool.slug}`}
                      className="flex items-baseline justify-between gap-3 border-b border-hairline px-1 py-2.5 transition-colors duration-fast hover:bg-surface"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-ink-primary">{tool.name}</div>
                        <div className="truncate text-xs text-ink-muted">{tool.shortDescription}</div>
                      </div>
                      <Badge tone={tool.executionMethod === 'SERVER' ? 'signal' : 'neutral'} className="shrink-0">
                        {tool.executionMethod === 'SERVER' ? 'Server' : 'Browser'}
                      </Badge>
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
