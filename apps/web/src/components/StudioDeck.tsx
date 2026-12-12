'use client';

import type { CategorySeed } from '@toolsphere/tools';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_HOMEPAGE_HERO, type HomepageHeroConfig } from '@/lib/homepageHero';
import { StudioLiveSvg } from './LiveToolSvg';

interface StudioPalette {
  readonly color: string;
  readonly tint: string;
}

const DEFAULT_PALETTE: StudioPalette = {
  color: '#2563EB',
  tint: 'rgba(37,99,235,0.12)',
};

const PALETTES_BY_SLUG: Record<string, StudioPalette> = {
  'developer-programming': { color: '#2563EB', tint: 'rgba(37,99,235,0.12)' },
  'pdf-document': { color: '#DC2626', tint: 'rgba(220,38,38,0.12)' },
  'image-photography': { color: '#7C3AED', tint: 'rgba(124,58,237,0.12)' },
  'writing-text-publishing': { color: '#059669', tint: 'rgba(5,150,105,0.12)' },
  'math-science-engineering': { color: '#D97706', tint: 'rgba(217,119,6,0.12)' },
  'seo-search': { color: '#DB2777', tint: 'rgba(219,39,119,0.12)' },
  'personal-productivity': { color: '#0284C7', tint: 'rgba(2,132,199,0.12)' },
  'ai-ml-automation': { color: '#4F46E5', tint: 'rgba(79,70,229,0.12)' },
};

const FALLBACK_PALETTES: readonly StudioPalette[] = Object.values(PALETTES_BY_SLUG);

function getPalette(slug: string, index: number): StudioPalette {
  return PALETTES_BY_SLUG[slug] ?? FALLBACK_PALETTES[index % FALLBACK_PALETTES.length] ?? DEFAULT_PALETTE;
}

function getShortLabel(name: string): string {
  const first = name.split(/[&,]/)[0]?.trim() ?? name;
  return first.split(' ')[0] ?? first;
}

const AUTO_ADVANCE_MS = 3800;

interface StudioDeckProps {
  readonly categories: readonly CategorySeed[];
  readonly totalTools: number;
  readonly countByCategory: ReadonlyMap<string, number>;
  readonly onExploreCategory: (categorySlug: string) => void;
  readonly heroConfig?: HomepageHeroConfig;
}

export function StudioDeck({
  categories,
  countByCategory,
  onExploreCategory,
  heroConfig = DEFAULT_HOMEPAGE_HERO,
}: StudioDeckProps) {
  const deckItems = categories;
  const count = deckItems.length;

  const [activeIndex, setActiveIndex] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [touchPaused, setTouchPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [viewportWidth, setViewportWidth] = useState<number>(1280);
  const [osReducedMotion, setOsReducedMotion] = useState(false);

  const mobileTrackRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const chipRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const isProgrammaticScrollRef = useRef(false);
  const scrollSyncTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (count > 0 && activeIndex >= count) {
      setActiveIndex(0);
    }
  }, [count, activeIndex]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setOsReducedMotion(mq.matches);
    const onMq = (e: MediaQueryListEvent) => setOsReducedMotion(e.matches);
    mq.addEventListener('change', onMq);

    const onResize = () => setViewportWidth(window.innerWidth);
    onResize();
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      mq.removeEventListener('change', onMq);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // Silent auto-advance respecting hover, focus, touch, manual interaction, and prefers-reduced-motion
  useEffect(() => {
    if (hoverPaused || touchPaused || userPaused || osReducedMotion || count <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [hoverPaused, touchPaused, userPaused, osReducedMotion, count]);

  // Smoothly center active pill inside the single-row rail (horizontal scroll ONLY)
  useEffect(() => {
    const rail = railRef.current;
    const chip = chipRefs.current[activeIndex];
    if (!rail || !chip) return;
    const targetLeft = chip.offsetLeft - (rail.clientWidth - chip.clientWidth) / 2;
    rail.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: osReducedMotion ? 'auto' : 'smooth',
    });
  }, [activeIndex, osReducedMotion]);

  // Sync mobile scroll-snap track using horizontal scrollTo ONLY
  useEffect(() => {
    const track = mobileTrackRef.current;
    if (!track || typeof window === 'undefined' || window.innerWidth >= 768) return;
    const child = track.children[activeIndex] as HTMLElement | undefined;
    if (!child) return;
    const targetLeft = child.offsetLeft - (track.clientWidth - child.clientWidth) / 2;
    if (Math.abs(track.scrollLeft - targetLeft) < 4) return;

    isProgrammaticScrollRef.current = true;
    track.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: osReducedMotion ? 'auto' : 'smooth',
    });
    window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 360);
  }, [activeIndex, osReducedMotion]);

  const handleMobileScroll = useCallback(() => {
    if (isProgrammaticScrollRef.current) return;
    const track = mobileTrackRef.current;
    if (!track) return;
    if (scrollSyncTimerRef.current) window.clearTimeout(scrollSyncTimerRef.current);
    scrollSyncTimerRef.current = window.setTimeout(() => {
      const trackCenter = track.scrollLeft + track.clientWidth / 2;
      let closestIdx = activeIndex;
      let minDist = Number.POSITIVE_INFINITY;
      for (let i = 0; i < track.children.length; i++) {
        const el = track.children[i] as HTMLElement;
        const center = el.offsetLeft + el.clientWidth / 2;
        const dist = Math.abs(center - trackCenter);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = i;
        }
      }
      if (closestIdx !== activeIndex) {
        setUserPaused(true);
        setActiveIndex(closestIdx);
      }
    }, 80);
  }, [activeIndex]);

  if (count === 0 || !heroConfig.visible) return null;

  const activeCategory = deckItems[activeIndex] ?? deckItems[0]!;
  const activePalette = getPalette(activeCategory.slug, activeIndex);
  const alignLeft = heroConfig.textAlign === 'left' || heroConfig.layout === 'left';
  const spreadPx = viewportWidth < 900 ? 124 : viewportWidth < 1024 ? 156 : 192;

  const step = (delta: number) => {
    setUserPaused(true);
    setActiveIndex((prev) => (prev + delta + count) % count);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      step(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      step(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setUserPaused(true);
      setActiveIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setUserPaused(true);
      setActiveIndex(count - 1);
    }
  };

  return (
    <section
      aria-label="Featured tool studios"
      aria-roledescription="carousel"
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => setHoverPaused(false)}
      onFocus={() => setHoverPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setHoverPaused(false);
        }
      }}
      className="relative overflow-hidden rounded-[28px] border border-hairline bg-gradient-to-b from-surface to-canvas px-3 pb-6 pt-7 text-center shadow-[0_24px_64px_rgba(15,23,42,0.06)] sm:px-6 sm:pt-9 dark:shadow-none"
    >
      <div aria-hidden="true" className="ts-hero-grid-mask pointer-events-none absolute inset-0" />
      <div
        aria-hidden="true"
        style={{ backgroundColor: activePalette.color }}
        className="pointer-events-none absolute left-1/2 top-36 h-56 w-[min(520px,90vw)] -translate-x-1/2 rounded-full opacity-[0.18] blur-[80px] transition-colors duration-700 dark:opacity-[0.22]"
      />

      <div className={`relative ${alignLeft ? 'mx-auto max-w-5xl text-left' : 'mx-auto max-w-2xl text-center'} space-y-2.5`}>
        <h1 className="font-display text-3xl font-extrabold leading-[1.06] tracking-tight text-ink-primary sm:text-4xl lg:text-[44px]">
          {heroConfig.headline}
        </h1>
        <p className={`${alignLeft ? 'max-w-2xl' : 'mx-auto max-w-xl'} text-xs leading-relaxed text-ink-muted sm:text-sm`}>
          {heroConfig.subheading}
        </p>
      </div>

      {/* MOBILE FIRST (< md): Scroll-snap embossed cards */}
      {heroConfig.showCategoryCards ? (
        <div
          ref={mobileTrackRef}
          onScroll={handleMobileScroll}
          onTouchStart={() => setTouchPaused(true)}
          onTouchEnd={() => setTouchPaused(false)}
          className="no-scrollbar relative mt-6 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-3 pt-2 md:hidden"
          aria-label="Swipe through categories"
        >
          {deckItems.map((cat, index) => {
            const toolCount = countByCategory.get(cat.slug) ?? 0;
            const isActive = index === activeIndex;
            const palette = getPalette(cat.slug, index);
            return (
              <button
                key={cat.slug}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  setUserPaused(true);
                  if (isActive) {
                    onExploreCategory(cat.slug);
                  } else {
                    setActiveIndex(index);
                  }
                }}
                style={{
                  borderColor: isActive ? `${palette.color}99` : undefined,
                  boxShadow: isActive
                    ? `inset 0 2px 0 rgba(255,255,255,0.9), inset 0 -2px 0 rgba(15,23,42,0.08), 0 20px 44px ${palette.color}2e, 0 8px 20px rgba(15,23,42,0.12)`
                    : 'inset 0 1px 0 rgba(255,255,255,0.5), 0 8px 20px rgba(15,23,42,0.08)',
                }}
                className={`flex h-[284px] w-[76vw] max-w-[264px] shrink-0 snap-center flex-col overflow-hidden rounded-[22px] border border-hairline bg-surface text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                  isActive ? 'scale-100 opacity-100' : 'scale-[0.94] opacity-75'
                }`}
              >
                <div
                  className="flex flex-1 flex-col justify-between border-b border-hairline p-3.5"
                  style={{ background: `linear-gradient(155deg, ${palette.tint}, transparent 68%)` }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full border border-hairline bg-surface/90 px-2 py-0.5 font-mono text-[9.5px] font-bold text-ink-primary">
                      {toolCount} TOOLS
                    </span>
                    <span
                      className="inline-flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-wider"
                      style={{ color: palette.color }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full motion-safe:animate-pulse"
                        style={{ backgroundColor: palette.color }}
                      />
                      {isActive ? 'Featured' : 'Studio'}
                    </span>
                  </div>
                  <div className="grid h-[108px] place-items-center overflow-hidden rounded-xl border border-hairline bg-canvas p-1.5 shadow-[inset_0_2px_8px_rgba(15,23,42,0.06)]">
                    <StudioLiveSvg categorySlug={cat.slug} />
                  </div>
                </div>

                <div className="flex flex-col gap-1 bg-surface p-3.5">
                  <h2 className="font-display text-[15px] font-extrabold tracking-tight text-ink-primary">
                    {cat.name}
                  </h2>
                  <p className="line-clamp-1 text-[11px] text-ink-muted">{cat.description}</p>
                  {isActive ? (
                    <div
                      className="mt-2 flex items-center justify-between rounded-lg px-3 py-1.5 text-[11px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.35),0_6px_14px_rgba(15,23,42,0.2)]"
                      style={{ backgroundColor: palette.color }}
                    >
                      <span>Open {getShortLabel(cat.name)} Studio</span>
                      <span>→</span>
                    </div>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* TABLET & DESKTOP (>= md): Persistent-DOM 5-Card 3D Embossed Fan */}
      {heroConfig.showCategoryCards ? (
        <div
          className="relative mx-auto mt-6 hidden h-[326px] max-w-[1140px] items-center justify-center md:flex"
          style={{ perspective: '1200px' }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-1/2 h-6 w-80 -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(15,23,42,0.22)_0%,transparent_72%)] blur-[7px] dark:bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.65)_0%,transparent_72%)]"
          />

          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous category"
            className="absolute left-2 top-1/2 z-40 grid h-10 w-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-hairline bg-surface text-xl text-ink-primary shadow-[0_10px_24px_rgba(15,23,42,0.1)] transition-all hover:scale-105 hover:border-[#2563EB] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            ‹
          </button>

          <div className="relative h-[292px] w-[262px]">
            {deckItems.map((cat, index) => {
              let delta = index - activeIndex;
              if (count > 2) {
                if (delta > count / 2) delta -= count;
                if (delta < -count / 2) delta += count;
              }
              const abs = Math.abs(delta);
              const isActive = delta === 0;
              const isHidden = abs > 2;
              const toolCount = countByCategory.get(cat.slug) ?? 0;
              const palette = getPalette(cat.slug, index);

              const tx = delta * spreadPx;
              const ty = isActive ? -8 : abs * 10;
              const tz = isActive ? 88 : abs === 1 ? -40 : -160;
              const ry = delta * -16;
              const rz = delta * 2;
              const sc = isActive ? 1.06 : abs === 1 ? 0.86 : 0.72;

              return (
                <button
                  key={cat.slug}
                  type="button"
                  aria-pressed={isActive}
                  tabIndex={isHidden ? -1 : 0}
                  onClick={() => {
                    setUserPaused(true);
                    if (isActive) {
                      onExploreCategory(cat.slug);
                    } else {
                      setActiveIndex(index);
                    }
                  }}
                  style={{
                    transform: `translate3d(${tx}px, ${ty}px, ${tz}px) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${sc})`,
                    opacity: isHidden ? 0 : isActive ? 1 : abs === 1 ? 0.84 : 0.42,
                    zIndex: 30 - abs,
                    pointerEvents: isHidden ? 'none' : 'auto',
                    borderColor: isActive ? `${palette.color}99` : undefined,
                    boxShadow: isActive
                      ? `inset 0 2px 0 rgba(255,255,255,0.95), inset 0 -3px 0 rgba(15,23,42,0.08), 0 38px 80px ${palette.color}33, 0 18px 34px rgba(15,23,42,0.16), 0 2px 4px rgba(15,23,42,0.08)`
                      : 'inset 0 1px 0 rgba(255,255,255,0.55), 0 14px 28px rgba(15,23,42,0.09)',
                    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                    willChange: 'transform, opacity',
                  }}
                  className="absolute inset-0 flex cursor-pointer flex-col overflow-hidden rounded-[22px] border border-hairline bg-surface text-left transition-[transform,opacity,box-shadow,border-color] duration-[620ms] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2"
                >
                  <div
                    className="flex flex-1 flex-col justify-between border-b border-hairline p-3.5"
                    style={{ background: `linear-gradient(155deg, ${palette.tint}, transparent 68%)` }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full border border-hairline bg-surface/90 px-2 py-0.5 font-mono text-[9.5px] font-bold text-ink-primary">
                        {toolCount} TOOLS
                      </span>
                      <span
                        className="inline-flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-wider"
                        style={{ color: palette.color }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full motion-safe:animate-pulse"
                          style={{ backgroundColor: palette.color }}
                        />
                        {isActive ? 'Featured' : 'Studio'}
                      </span>
                    </div>

                    <div
                      className={`grid h-[112px] place-items-center overflow-hidden rounded-xl border border-hairline bg-canvas p-2 ${
                        isActive ? 'shadow-[inset_0_2px_8px_rgba(15,23,42,0.08),0_1px_0_rgba(255,255,255,0.75)]' : ''
                      }`}
                    >
                      <StudioLiveSvg categorySlug={cat.slug} />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 bg-surface p-4">
                    <h2 className="font-display text-[15.5px] font-extrabold leading-snug tracking-tight text-ink-primary">
                      {cat.name}
                    </h2>
                    <p className="line-clamp-1 text-[11.5px] text-ink-muted">{cat.description}</p>
                    <div
                      className="mt-2 flex items-center justify-between rounded-[10px] px-3 py-1.5 text-[11.5px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_6px_14px_rgba(15,23,42,0.22)] transition-opacity duration-300"
                      style={{
                        backgroundColor: palette.color,
                        opacity: isActive ? 1 : 0,
                      }}
                    >
                      <span>Open {getShortLabel(cat.name)} Studio</span>
                      <span>→</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Next category"
            className="absolute right-2 top-1/2 z-40 grid h-10 w-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-hairline bg-surface text-xl text-ink-primary shadow-[0_10px_24px_rgba(15,23,42,0.1)] transition-all hover:scale-105 hover:border-[#2563EB] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            ›
          </button>
        </div>
      ) : null}

      {/* Single-Row Horizontal Auto-Scrolling Category Pill Rail */}
      {heroConfig.showCategoryCards ? (
        <div className="relative mt-4 flex w-full justify-center">
          <div
            ref={railRef}
            role="group"
            aria-label="Select category studio"
            className="no-scrollbar inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-hairline bg-surface/90 px-2.5 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.6),0_8px_24px_rgba(15,23,42,0.06)] backdrop-blur-md"
          >
            {deckItems.map((cat, index) => {
              const isActive = index === activeIndex;
              const palette = getPalette(cat.slug, index);
              const toolCount = countByCategory.get(cat.slug) ?? 0;
              return (
                <button
                  key={cat.slug}
                  ref={(el) => {
                    chipRefs.current[index] = el;
                  }}
                  type="button"
                  aria-current={isActive ? 'true' : undefined}
                  onClick={() => {
                    setUserPaused(true);
                    setActiveIndex(index);
                  }}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[11.5px] font-semibold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                    isActive
                      ? 'bg-ink-primary text-canvas shadow-[0_4px_12px_rgba(15,23,42,0.18)]'
                      : 'text-ink-muted hover:bg-inset hover:text-ink-primary'
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: palette.color,
                      opacity: isActive ? 1 : 0.65,
                    }}
                  />
                  <span>{getShortLabel(cat.name)}</span>
                  <span className="font-mono text-[10px] opacity-65">{toolCount}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="sr-only" aria-live="polite">
        Showing category {activeIndex + 1} of {count}: {activeCategory.name}
      </div>
    </section>
  );
}
