'use client';

import type { CategorySeed } from '@toolsphere/tools';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_HOMEPAGE_HERO, type HomepageHeroConfig } from '@/lib/homepageHero';
import { StudioLiveSvg } from './LiveToolSvg';
import { useI18n } from './SiteShell';

interface StudioPalette {
  readonly color: string;
  readonly gradient: string;
}

const DEFAULT_PALETTE: StudioPalette = {
  color: '#E11D48',
  gradient: 'linear-gradient(135deg, #DC2626, #E11D48, #EA580C)',
};

const PALETTES_BY_SLUG: Record<string, StudioPalette> = {
  'developer-programming': {
    color: '#E11D48',
    gradient: 'linear-gradient(135deg, #DC2626, #E11D48, #EA580C)',
  },
  'pdf-document': {
    color: '#7C3AED',
    gradient: 'linear-gradient(135deg, #4F46E5, #6D28D9, #9333EA)',
  },
  'image-photography': {
    color: '#1D4ED8',
    gradient: 'linear-gradient(135deg, #0F172A, #1E3A8A, #2563EB)',
  },
  'writing-text-publishing': {
    color: '#0D9488',
    gradient: 'linear-gradient(135deg, #059669, #0D9488, #0F766E)',
  },
  'math-science-engineering': {
    color: '#EA580C',
    gradient: 'linear-gradient(135deg, #D97706, #EA580C, #DC2626)',
  },
  'seo-search': {
    color: '#DB2777',
    gradient: 'linear-gradient(135deg, #DB2777, #9333EA, #6D28D9)',
  },
  'personal-productivity': {
    color: '#0284C7',
    gradient: 'linear-gradient(135deg, #0284C7, #0369A1, #0F766E)',
  },
  'ai-ml-automation': {
    color: '#475569',
    gradient: 'linear-gradient(135deg, #334155, #1E293B, #0F172A)',
  },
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

  const { locale, t } = useI18n();

  if (count === 0 || !heroConfig.visible) return null;

  const activeCategory = deckItems[activeIndex] ?? deckItems[0]!;
  const displayHeadline = locale === 'en' ? heroConfig.headline : t('hero.headline', heroConfig.headline);
  const displaySubheading = locale === 'en' ? heroConfig.subheading : t('hero.subheading', heroConfig.subheading);
  const translateCategoryName = (slug: string, fallback: string) => {
    const keyMap: Record<string, string> = {
      'developer-programming': 'category.developer',
      'pdf-document': 'category.pdf',
      'image-photography': 'category.image',
      'writing-text-publishing': 'category.writing',
      'math-science-engineering': 'category.math',
      'seo-search': 'category.seo',
      'personal-productivity': 'category.productivity',
      'ai-writing-assistants': 'category.ai',
    };
    const key = keyMap[slug];
    return key ? t(key, fallback) : fallback;
  };
  const activePalette = getPalette(activeCategory.slug, activeIndex);
  const alignLeft = heroConfig.textAlign === 'left' || heroConfig.layout === 'left';
  const spreadPx = viewportWidth < 900 ? 108 : viewportWidth < 1024 ? 152 : 204;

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
        className="pointer-events-none absolute left-1/2 top-36 h-56 w-[min(540px,90vw)] -translate-x-1/2 rounded-full opacity-[0.22] blur-[80px] transition-colors duration-700"
      />

      <div className={`relative ${alignLeft ? 'mx-auto max-w-5xl text-left' : 'mx-auto max-w-3xl text-center'} space-y-4`}>
        <h1 className="font-display text-balance text-3xl font-extrabold leading-[1.08] tracking-tight text-ink-primary sm:text-4xl lg:text-[44px]">
          {displayHeadline}
        </h1>
        <p className={`${alignLeft ? 'max-w-2xl' : 'mx-auto max-w-xl'} text-xs leading-relaxed text-ink-muted sm:text-sm`}>
          {displaySubheading}
        </p>
      </div>

      {/* MOBILE FIRST (< md): Scroll-snap rich gradient cards with live Micro-App UI SVG */}
      {heroConfig.showCategoryCards ? (
        <div
          ref={mobileTrackRef}
          onScroll={handleMobileScroll}
          onTouchStart={() => setTouchPaused(true)}
          onTouchEnd={() => setTouchPaused(false)}
          className="no-scrollbar relative mt-7 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-3 pt-2 sm:mt-8 md:hidden"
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
                  background: palette.gradient,
                  boxShadow: isActive
                    ? `inset 0 2px 0 rgba(255,255,255,0.72), inset 0 -3px 0 rgba(0,0,0,0.24), 0 0 0 1px rgba(255,255,255,0.22), 0 24px 52px ${palette.color}40, 0 10px 24px rgba(15,23,42,0.26)`
                    : 'inset 0 1px 0 rgba(255,255,255,0.34), 0 10px 22px rgba(15,23,42,0.16)',
                }}
                className={`relative flex h-[296px] w-[76vw] max-w-[264px] shrink-0 snap-center flex-col overflow-hidden rounded-[24px] border text-left text-white transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                  isActive
                    ? 'scale-100 border-white/70 opacity-100'
                    : 'scale-[0.94] border-white/25 opacity-75 saturate-75'
                }`}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/25 via-transparent to-black/15"
                />
                <div className="relative flex flex-1 flex-col justify-between p-3.5 pb-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-black/28 px-2 py-0.5 font-mono text-[9.5px] font-bold tracking-wider backdrop-blur-xs">
                      {toolCount} TOOLS
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/22 px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider backdrop-blur-xs">
                      {isActive ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 motion-safe:animate-pulse" />
                      ) : null}
                      {isActive ? 'Featured' : 'Studio'}
                    </span>
                  </div>
                  <div className="grid h-[110px] place-items-center overflow-hidden rounded-xl border border-white/20 bg-slate-950/25 p-1.5 shadow-[inset_0_2px_10px_rgba(0,0,0,0.18)]">
                    <StudioLiveSvg categorySlug={cat.slug} />
                  </div>
                </div>

                <div className="relative border-t border-white/25 bg-slate-950/40 p-3.5 backdrop-blur-md">
                  <h2 className="font-display text-[16px] font-extrabold leading-tight tracking-tight">
                    {translateCategoryName(cat.slug, cat.name)}
                  </h2>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-white/85">{cat.description}</p>
                  {isActive ? (
                    <div className="mt-2.5 flex items-center justify-between rounded-[11px] bg-white/18 px-3 py-1.5 text-[11px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_6px_14px_rgba(0,0,0,0.18)]">
                      <span>Open {getShortLabel(cat.name)} Studio</span>
                      <span className="grid h-5 w-5 place-items-center rounded-full bg-white text-[11px] font-extrabold text-slate-900">
                        →
                      </span>
                    </div>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* TABLET & DESKTOP (>= md): Rich Gradient 5-Card 3D Embossed Fan */}
      {heroConfig.showCategoryCards ? (
        <div
          className="relative mx-auto mt-7 hidden h-[344px] w-full max-w-[1140px] items-center justify-center overflow-hidden rounded-3xl sm:mt-8 md:flex"
          style={{ perspective: '1200px' }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-2 left-1/2 h-7 w-80 -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(15,23,42,0.24)_0%,transparent_72%)] blur-[8px] dark:bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.68)_0%,transparent_72%)]"
          />

          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous category"
            className="absolute left-2 top-1/2 z-40 grid h-10 w-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-hairline bg-surface text-xl text-ink-primary shadow-[0_10px_24px_rgba(15,23,42,0.1)] transition-all hover:scale-105 hover:border-[#2563EB] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            ‹
          </button>

          <div className="relative h-[306px] w-[266px]">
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
              const ty = isActive ? -10 : abs === 1 ? 8 : 22;
              const tz = isActive ? 92 : abs === 1 ? -38 : -165;
              const ry = delta * -18;
              const rz = delta * 1.8;
              const sc = isActive ? 1.07 : abs === 1 ? 0.87 : 0.72;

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
                    background: palette.gradient,
                    transform: `translate3d(${tx}px, ${ty}px, ${tz}px) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${sc})`,
                    opacity: isHidden ? 0 : isActive ? 1 : abs === 1 ? 0.86 : 0.42,
                    filter: isActive ? 'none' : abs === 1 ? 'saturate(0.86)' : 'saturate(0.55)',
                    zIndex: 30 - abs,
                    pointerEvents: isHidden ? 'none' : 'auto',
                    boxShadow: isActive
                      ? `inset 0 2px 0 rgba(255,255,255,0.72), inset 0 -3px 0 rgba(0,0,0,0.24), 0 0 0 1px rgba(255,255,255,0.22), 0 40px 84px ${palette.color}44, 0 20px 38px rgba(15,23,42,0.28)`
                      : 'inset 0 1px 0 rgba(255,255,255,0.34), 0 16px 32px rgba(15,23,42,0.16)',
                    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                    willChange: 'transform, opacity',
                  }}
                  className={`group absolute inset-0 flex cursor-pointer flex-col overflow-hidden rounded-[24px] border text-left text-white transition-[transform,opacity,box-shadow,filter] duration-[620ms] motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 ${
                    isActive ? 'border-white/75' : 'border-white/28'
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/25 via-transparent to-black/15"
                  />
                  <div className="relative flex flex-1 flex-col justify-between p-4 pb-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-black/28 px-2.5 py-0.5 font-mono text-[9.5px] font-bold tracking-wider backdrop-blur-xs">
                        {toolCount} TOOLS
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/22 px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider backdrop-blur-xs">
                        {isActive ? (
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 motion-safe:animate-pulse" />
                        ) : null}
                        {isActive ? 'Featured' : 'Studio'}
                      </span>
                    </div>

                    <div className="grid h-[112px] place-items-center overflow-hidden rounded-[14px] border border-white/20 bg-slate-950/24 p-2 shadow-[inset_0_2px_10px_rgba(0,0,0,0.18)] backdrop-blur-xs">
                      <StudioLiveSvg categorySlug={cat.slug} />
                    </div>
                  </div>

                  <div className="relative border-t border-white/25 bg-slate-950/40 p-4 backdrop-blur-md">
                    <h2 className="font-display text-[16.5px] font-extrabold leading-tight tracking-tight">
                      {translateCategoryName(cat.slug, cat.name)}
                    </h2>
                    <p className="mt-0.5 line-clamp-1 text-[11.5px] text-white/85">
                      {cat.description}
                    </p>
                    <div
                      className="mt-2.5 flex items-center justify-between rounded-[11px] bg-white/18 px-3 py-1.5 text-[11.5px] font-bold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_6px_14px_rgba(0,0,0,0.18)] transition-opacity duration-300"
                      style={{ opacity: isActive ? 1 : 0 }}
                    >
                      <span>Open {getShortLabel(cat.name)} Studio</span>
                      <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-white text-[12px] font-extrabold text-slate-900 transition-transform duration-200 group-hover:translate-x-0.5">
                        →
                      </span>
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

      {/* Single-Row Horizontal Auto-Scrolling Category Pill Rail with Edge Fade */}
      {heroConfig.showCategoryCards ? (
        <div className="relative mt-4 flex w-full justify-center">
          <div
            ref={railRef}
            role="group"
            aria-label="Select category studio"
            style={{
              WebkitMaskImage:
                'linear-gradient(to right, transparent 0, #000 12px, #000 calc(100% - 12px), transparent 100%)',
              maskImage:
                'linear-gradient(to right, transparent 0, #000 12px, #000 calc(100% - 12px), transparent 100%)',
            }}
            className="no-scrollbar inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-hairline bg-surface/92 px-3 py-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_10px_28px_rgba(15,23,42,0.06)] backdrop-blur-md"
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
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                    isActive
                      ? 'bg-ink-primary text-canvas shadow-[0_4px_12px_rgba(15,23,42,0.2)]'
                      : 'text-ink-muted hover:bg-inset hover:text-ink-primary'
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: palette.color,
                      opacity: isActive ? 1 : 0.7,
                    }}
                  />
                  <span>{getShortLabel(translateCategoryName(cat.slug, cat.name))}</span>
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
