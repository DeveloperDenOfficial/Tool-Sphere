'use client';

import type { CategorySeed } from '@toolsphere/tools';
import React, { useEffect, useMemo, useRef, useState } from 'react';

const DECK_GRADIENTS = [
  'from-[#DC2626] to-[#EA580C]',
  'from-[#4F46E5] to-[#9333EA]',
  'from-[#0F172A] to-[#1D4ED8]',
  'from-[#059669] to-[#0D9488]',
  'from-[#D97706] to-[#EA580C]',
  'from-[#DB2777] to-[#7C3AED]',
  'from-[#0284C7] to-[#0F766E]',
  'from-[#475569] to-[#1E293B]',
] as const;

const AUTO_ADVANCE_MS = 3500;

function renderCategoryPreview(slug: string): React.ReactNode {
  if (slug.includes('pdf')) {
    return (
      <div className="flex h-28 flex-col justify-center gap-2 rounded-2xl border border-white/25 bg-white/15 p-3.5">
        <div className="h-2 w-full rounded-full bg-white/85" />
        <div className="h-2 w-2/3 rounded-full bg-white/70" />
        <div className="h-2 w-5/12 rounded-full bg-white/50" />
      </div>
    );
  }
  if (slug.includes('image')) {
    return (
      <div className="flex h-28 items-center gap-3 rounded-2xl border border-white/25 bg-white/15 p-3.5">
        <div className="h-12 w-12 shrink-0 rounded-xl bg-white/90 shadow-xs" />
        <div className="flex flex-1 flex-col gap-2">
          <div className="h-2 w-full rounded-full bg-white/85" />
          <div className="h-2 w-2/3 rounded-full bg-white/65" />
        </div>
      </div>
    );
  }
  if (slug.includes('developer') || slug.includes('seo')) {
    return (
      <div className="flex h-28 flex-col justify-center rounded-2xl border border-white/25 bg-white/15 p-3.5 font-mono text-[11px] leading-relaxed text-white/95">
        <span>{'{ "upload": false,'}</span>
        <span className="pl-2">{'"speed": "instant",'}</span>
        <span className="pl-2">{'"privacy": "local" }'}</span>
      </div>
    );
  }
  if (slug.includes('math') || slug.includes('productivity')) {
    return (
      <div className="grid h-28 grid-cols-2 gap-2 rounded-2xl border border-white/25 bg-white/15 p-3.5">
        <div className="rounded-lg bg-white/30" />
        <div className="rounded-lg bg-white/30" />
        <div className="col-span-2 rounded-lg bg-white/25" />
      </div>
    );
  }
  return (
    <div className="flex h-28 flex-col justify-center gap-2 rounded-2xl border border-white/25 bg-white/15 p-3.5">
      <div className="h-2 w-full rounded-full bg-white/85" />
      <div className="h-2 w-11/12 rounded-full bg-white/75" />
      <div className="h-2 w-3/5 rounded-full bg-white/55" />
    </div>
  );
}

interface StudioDeckProps {
  readonly categories: readonly CategorySeed[];
  readonly totalTools: number;
  readonly countByCategory: ReadonlyMap<string, number>;
  readonly onExploreCategory: (categorySlug: string) => void;
}

export function StudioDeck({ categories, totalTools, countByCategory, onExploreCategory }: StudioDeckProps) {
  const deckItems = useMemo(() => {
    const active = categories.filter((c) => (countByCategory.get(c.slug) ?? 0) > 0);
    return active.length > 0 ? active : categories;
  }, [categories, countByCategory]);

  const count = deckItems.length;
  const [activeIndex, setActiveIndex] = useState(() => (count > 2 ? 2 : 0));
  const [paused, setPaused] = useState(false);
  const mobileTrackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (count > 0 && activeIndex >= count) {
      setActiveIndex(0);
    }
  }, [count, activeIndex]);

  // Silent auto-advance respecting hover/focus and prefers-reduced-motion
  useEffect(() => {
    if (paused || count <= 1) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [paused, count]);

  // Sync mobile scroll-snap track when activeIndex updates
  useEffect(() => {
    const track = mobileTrackRef.current;
    if (!track || typeof window === 'undefined' || window.innerWidth >= 768) return;
    const child = track.children[activeIndex] as HTMLElement | undefined;
    if (child) {
      child.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeIndex]);

  if (count === 0) return null;

  const activeCategory = deckItems[activeIndex] ?? deckItems[0]!;
  const step = (delta: number) => setActiveIndex((prev) => (prev + delta + count) % count);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      step(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      step(-1);
    }
  };

  return (
    <section
      aria-label="Featured tool studios"
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="relative overflow-hidden rounded-3xl border border-hairline bg-surface px-4 pb-8 pt-8 text-center shadow-[0_12px_40px_rgba(15,23,42,0.05)] sm:px-6 sm:pt-12 md:pb-10 dark:shadow-none"
    >
      {/* Global-Coin-Swap radial-masked fine square grid */}
      <div aria-hidden="true" className="ts-hero-grid-mask pointer-events-none absolute inset-0" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(640px_280px_at_50%_0%,rgba(79,70,229,0.12),transparent_72%)] dark:bg-[radial-gradient(640px_280px_at_50%_0%,rgba(99,102,241,0.2),transparent_72%)]"
      />

      <div className="relative mx-auto max-w-2xl space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#4F46E5]/25 bg-[#4F46E5]/10 px-3.5 py-1 text-xs font-bold text-[#4F46E5] dark:border-[#818CF8]/30 dark:bg-[#818CF8]/15 dark:text-[#A5B4FC]">
          <span>{count} Tool Categories</span>
          <span aria-hidden="true">·</span>
          <span>{totalTools} Live Tools</span>
        </div>

        <h1 className="font-display text-3xl font-extrabold leading-[1.05] tracking-tight text-ink-primary sm:text-5xl lg:text-6xl">
          Everything you need
          <br className="hidden sm:block" /> to finish the tab.
        </h1>

        <p className="mx-auto max-w-xl text-sm leading-relaxed text-ink-muted sm:text-base">
          No clutter, no ads, no upload wall. Pick a studio from the deck below to explore its tools.
        </p>
      </div>

      {/* MOBILE FIRST (< md): Native touch horizontal snap-scroll carousel */}
      <div
        ref={mobileTrackRef}
        className="no-scrollbar relative mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 md:hidden"
        aria-label="Swipe through categories"
      >
        {deckItems.map((cat, index) => {
          const toolCount = countByCategory.get(cat.slug) ?? 0;
          const isActive = index === activeIndex;
          const grad = DECK_GRADIENTS[index % DECK_GRADIENTS.length]!;
          return (
            <button
              key={cat.slug}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                setActiveIndex(index);
                onExploreCategory(cat.slug);
              }}
              className={`flex h-[320px] w-[82vw] max-w-[300px] shrink-0 snap-center flex-col justify-between rounded-[26px] bg-gradient-to-br p-5 text-left text-white shadow-[0_20px_44px_rgba(15,23,42,0.18)] ring-1 ring-inset ring-white/25 transition-transform duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${grad}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold tracking-wider backdrop-blur-xs">
                  {toolCount} TOOLS
                </span>
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold tracking-wider backdrop-blur-xs">
                  LIVE
                </span>
              </div>

              {renderCategoryPreview(cat.slug)}

              <div>
                <h2 className="font-display text-2xl font-extrabold tracking-tight">{cat.name}</h2>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-white/90">{cat.description}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* TABLET & DESKTOP (>= md): Auto-animating 3D fanned circular deck */}
      <div
        className="relative mx-auto mt-8 hidden h-[372px] max-w-[1120px] items-center justify-center md:flex"
        style={{ perspective: '1500px' }}
      >
        {deckItems.map((cat, index) => {
          let delta = index - activeIndex;
          if (count > 2) {
            if (delta > count / 2) delta -= count;
            if (delta < -count / 2) delta += count;
          }
          const abs = Math.abs(delta);
          const isActive = delta === 0;
          const toolCount = countByCategory.get(cat.slug) ?? 0;
          const grad = DECK_GRADIENTS[index % DECK_GRADIENTS.length]!;

          const translateX = delta * 158;
          const translateZ = -abs * 68;
          const rotateY = delta * -3;
          const rotateZ = delta * 6.5;
          const scale = isActive ? 1.05 : Math.max(0.82, 1 - abs * 0.085);
          const isHidden = abs > 2;

          return (
            <button
              key={cat.slug}
              type="button"
              aria-pressed={isActive}
              tabIndex={isHidden ? -1 : 0}
              onClick={() => {
                if (isActive) {
                  onExploreCategory(cat.slug);
                } else {
                  setActiveIndex(index);
                }
              }}
              style={{
                transform: `translate3d(${translateX}px, 0, ${translateZ}px) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg) scale(${scale})`,
                zIndex: 20 - abs,
                opacity: isHidden ? 0 : 1,
                pointerEvents: isHidden ? 'none' : 'auto',
              }}
              className={`absolute flex h-[340px] w-[262px] cursor-pointer flex-col justify-between rounded-[26px] bg-gradient-to-br p-6 text-left text-white shadow-[0_28px_60px_rgba(15,23,42,0.22)] ring-1 ring-inset ring-white/25 transition-[transform,opacity,box-shadow] duration-500 ease-out motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2 ${grad}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold tracking-wider backdrop-blur-xs">
                  {toolCount} TOOLS
                </span>
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold tracking-wider backdrop-blur-xs">
                  LIVE
                </span>
              </div>

              {renderCategoryPreview(cat.slug)}

              <div>
                <h2 className="font-display text-2xl font-extrabold tracking-tight">{cat.name}</h2>
                <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-white/90">{cat.description}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Controls: Prev / Dots / Next (no progress bar, no auto text clutter) */}
      <div className="relative mt-5 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label="Previous category"
          className="grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-hairline bg-canvas text-base text-ink-primary transition-colors hover:border-[#4F46E5] hover:text-[#4F46E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
        >
          ‹
        </button>

        <div className="flex items-center gap-1.5" role="group" aria-label="Select category card">
          {deckItems.map((cat, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={cat.slug}
                type="button"
                aria-label={`Show ${cat.name}`}
                aria-current={isActive ? 'true' : undefined}
                onClick={() => setActiveIndex(index)}
                className={`h-2 cursor-pointer rounded-full transition-all duration-200 ${
                  isActive ? 'w-6 bg-[#4F46E5] dark:bg-[#818CF8]' : 'w-2 bg-hairline hover:bg-ink-muted'
                }`}
              />
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => step(1)}
          aria-label="Next category"
          className="grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-hairline bg-canvas text-base text-ink-primary transition-colors hover:border-[#4F46E5] hover:text-[#4F46E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
        >
          ›
        </button>
      </div>

      {/* Active Category CTA */}
      <div className="relative mt-4">
        <button
          type="button"
          onClick={() => onExploreCategory(activeCategory.slug)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#4F46E5] px-6 py-2.5 font-display text-sm font-bold text-white shadow-[0_10px_26px_rgba(79,70,229,0.28)] transition-all hover:bg-[#4338CA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2"
        >
          <span>Explore {activeCategory.name}</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}
