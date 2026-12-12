'use client';

import type { CategorySeed } from '@toolsphere/tools';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_HOMEPAGE_HERO, type HomepageHeroConfig } from '@/lib/homepageHero';
import { StudioLiveSvg } from './LiveToolSvg';

const DECK_GRADIENTS = [
  'from-[#DC2626] via-[#E11D48] to-[#EA580C]',
  'from-[#4F46E5] via-[#6D28D9] to-[#9333EA]',
  'from-[#0F172A] via-[#1E3A8A] to-[#1D4ED8]',
  'from-[#059669] via-[#0D9488] to-[#0F766E]',
  'from-[#D97706] via-[#EA580C] to-[#DC2626]',
  'from-[#DB2777] via-[#9333EA] to-[#6D28D9]',
  'from-[#0284C7] via-[#0369A1] to-[#0F766E]',
  'from-[#334155] via-[#1E293B] to-[#0F172A]',
] as const;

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
  const [activeIndex, setActiveIndex] = useState(() => (count > 2 ? 2 : 0));
  const [hoverPaused, setHoverPaused] = useState(false);
  const [touchPaused, setTouchPaused] = useState(false);
  const [userPaused, setUserPaused] = useState(false);
  const [viewportWidth, setViewportWidth] = useState<number>(1280);
  const [osReducedMotion, setOsReducedMotion] = useState(false);
  const [pointerTilt, setPointerTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const mobileTrackRef = useRef<HTMLDivElement>(null);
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

  // Sync mobile scroll-snap track using horizontal scrollTo ONLY (never interferes with vertical page scroll)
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

    if (scrollSyncTimerRef.current) {
      window.clearTimeout(scrollSyncTimerRef.current);
    }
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

  const step = (delta: number) => {
    setUserPaused(true);
    setActiveIndex((prev) => (prev + delta + count) % count);
  };

  const alignLeft = heroConfig.textAlign === 'left' || heroConfig.layout === 'left';
  const spreadPx =
    count > 6
      ? viewportWidth < 900
        ? 78
        : viewportWidth < 1024
          ? 96
          : 118
      : viewportWidth < 900
        ? 116
        : viewportWidth < 1024
          ? 140
          : 178;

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

  const handleActivePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (osReducedMotion || e.pointerType === 'touch') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setPointerTilt({ rx: Number((-ny * 5).toFixed(2)), ry: Number((nx * 6).toFixed(2)) });
  };

  return (
    <section
      aria-label="Featured tool studios"
      aria-roledescription="carousel"
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setHoverPaused(true)}
      onMouseLeave={() => {
        setHoverPaused(false);
        setPointerTilt({ rx: 0, ry: 0 });
      }}
      onFocus={() => setHoverPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setHoverPaused(false);
        }
      }}
      className="relative overflow-hidden rounded-3xl border border-hairline bg-gradient-to-b from-surface via-surface to-inset/50 px-4 pb-8 pt-8 text-center shadow-[0_18px_50px_rgba(15,23,42,0.07)] sm:px-6 sm:pt-12 md:pb-10 dark:shadow-none"
    >
      <div aria-hidden="true" className="ts-hero-grid-mask pointer-events-none absolute inset-0" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(680px_300px_at_50%_15%,rgba(37,99,235,0.14),transparent_72%)] dark:bg-[radial-gradient(680px_300px_at_50%_15%,rgba(99,102,241,0.22),transparent_72%)]"
      />

      <div className={`relative ${alignLeft ? 'mx-auto max-w-5xl text-left' : 'mx-auto max-w-2xl text-center'} space-y-3`}>
        <h1 className="font-display text-3xl font-extrabold leading-[1.06] tracking-tight text-ink-primary sm:text-5xl lg:text-6xl">
          {heroConfig.headline}
        </h1>

        <p className={`${alignLeft ? 'max-w-2xl' : 'mx-auto max-w-xl'} text-sm leading-relaxed text-ink-muted sm:text-base`}>
          {heroConfig.subheading}
        </p>
      </div>

      {/* MOBILE FIRST (< md): Split-Surface Studio Cards with bi-directional swipe sync */}
      {heroConfig.showCategoryCards ? (
        <div
          ref={mobileTrackRef}
          onScroll={handleMobileScroll}
          onTouchStart={() => setTouchPaused(true)}
          onTouchEnd={() => setTouchPaused(false)}
          className="no-scrollbar relative mt-7 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 pt-1 md:hidden"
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
                  setUserPaused(true);
                  if (isActive) {
                    onExploreCategory(cat.slug);
                  } else {
                    setActiveIndex(index);
                  }
                }}
                className={`flex h-[348px] w-[82vw] max-w-[310px] shrink-0 snap-center flex-col overflow-hidden rounded-[28px] bg-gradient-to-br text-left text-white transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${grad} ${
                  isActive
                    ? 'scale-100 opacity-100 shadow-[0_24px_56px_rgba(15,23,42,0.32)] ring-2 ring-white/60'
                    : 'scale-[0.93] opacity-75 saturate-75 shadow-[0_10px_24px_rgba(15,23,42,0.16)] ring-1 ring-inset ring-white/20'
                }`}
              >
                <div className="flex flex-1 flex-col justify-between p-4 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-black/25 px-2.5 py-1 font-mono text-[10px] font-bold tracking-wider backdrop-blur-xs">
                      {toolCount} TOOLS
                    </span>
                    <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold tracking-wider backdrop-blur-xs">
                      {isActive ? 'FEATURED' : 'STUDIO'}
                    </span>
                  </div>
                  <StudioLiveSvg categorySlug={cat.slug} />
                </div>

                <div className="border-t border-white/20 bg-slate-950/35 p-4 backdrop-blur-md">
                  <h2 className="font-display text-xl font-extrabold tracking-tight">{cat.name}</h2>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-white/85">{cat.description}</p>
                  {isActive ? (
                    <div className="mt-3 flex items-center justify-between rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-white">
                      <span>Open Studio</span>
                      <span className="grid h-5 w-5 place-items-center rounded-full bg-white text-slate-900">→</span>
                    </div>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      ) : null}

      {/* TABLET & DESKTOP (>= md): Split-Surface 308x372 Flagship Card + Deep 3D Fanned Stack */}
      {heroConfig.showCategoryCards ? (
        <div
          className="relative mx-auto mt-8 hidden h-[416px] max-w-[1140px] items-center justify-center md:flex"
          style={{ perspective: '1400px' }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-64 w-80 rounded-full bg-[#2563EB]/20 blur-3xl dark:bg-[#4F46E5]/25"
          />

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

            const translateX = delta * spreadPx;
            const translateZ = isActive ? 48 : -abs * 88;
            const baseRotateY = delta * -8;
            const rotateY = isActive ? baseRotateY + pointerTilt.ry : baseRotateY;
            const rotateX = isActive ? pointerTilt.rx : 0;
            const rotateZ = delta * 3.5;
            const scale = isActive ? 1.04 : abs === 1 ? 0.86 : abs === 2 ? 0.72 : abs === 3 ? 0.58 : 0.48;
            const isHidden = false;
            const cardOpacity = isActive ? 1 : abs === 1 ? 0.86 : abs === 2 ? 0.68 : abs === 3 ? 0.48 : 0.34;

            return (
              <button
                key={cat.slug}
                type="button"
                aria-pressed={isActive}
                tabIndex={isHidden ? -1 : 0}
                onPointerMove={isActive ? handleActivePointerMove : undefined}
                onPointerLeave={isActive ? () => setPointerTilt({ rx: 0, ry: 0 }) : undefined}
                onClick={() => {
                  setUserPaused(true);
                  if (isActive) {
                    onExploreCategory(cat.slug);
                  } else {
                    setActiveIndex(index);
                  }
                }}
                style={{
                  transform: `translate3d(${translateX}px, ${isActive ? -6 : abs * 10}px, ${translateZ}px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg) scale(${scale})`,
                  zIndex: 20 - abs,
                  opacity: cardOpacity,
                  pointerEvents: isHidden ? 'none' : 'auto',
                  transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                  willChange: 'transform, opacity',
                }}
                className={`absolute flex h-[372px] w-[308px] cursor-pointer flex-col overflow-hidden rounded-[28px] bg-gradient-to-br text-left text-white transition-[transform,opacity,box-shadow,filter] duration-500 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2 ${grad} ${
                  isActive
                    ? 'shadow-[0_38px_86px_rgba(37,99,235,0.28),0_22px_48px_rgba(15,23,42,0.34)] ring-2 ring-white/65'
                    : abs === 1
                      ? 'saturate-75 shadow-[0_18px_36px_rgba(15,23,42,0.20)] ring-1 ring-inset ring-white/25 hover:saturate-100'
                      : 'saturate-50 shadow-[0_12px_24px_rgba(15,23,42,0.14)] ring-1 ring-inset ring-white/15'
                }`}
              >
                <div className="relative flex flex-1 flex-col justify-between p-5 pb-3.5">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/20 via-transparent to-black/10"
                  />
                  <div className="relative flex items-center justify-between gap-2">
                    <span className="rounded-full bg-black/25 px-2.5 py-1 font-mono text-[10px] font-bold tracking-wider backdrop-blur-xs">
                      {toolCount} TOOLS
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold tracking-wider backdrop-blur-xs">
                      {isActive ? <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> : null}
                      {isActive ? 'FEATURED' : 'STUDIO'}
                    </span>
                  </div>

                  <div className="relative">
                    <StudioLiveSvg categorySlug={cat.slug} />
                  </div>
                </div>

                <div className="relative border-t border-white/25 bg-slate-950/35 p-5 backdrop-blur-md">
                  <h2 className="font-display text-[22px] font-extrabold leading-tight tracking-tight">
                    {cat.name}
                  </h2>
                  <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-white/85">
                    {cat.description}
                  </p>
                  {isActive ? (
                    <div className="mt-3.5 flex items-center justify-between rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-white/25">
                      <span>Open {cat.name.split(' ')[0]} Studio</span>
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-white text-slate-900 shadow-xs">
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

      {/* Glass Control Dock */}
      {heroConfig.showCategoryCards ? (
        <div className="relative mt-5 flex justify-center">
          <div className="inline-flex items-center gap-2.5 rounded-full border border-hairline bg-canvas/90 px-2 py-1.5 shadow-sm backdrop-blur-xs">
            <button
              type="button"
              onClick={() => step(-1)}
              aria-label="Previous category"
              className="grid h-11 w-11 cursor-pointer place-items-center rounded-full border border-hairline bg-surface text-lg text-ink-primary transition-colors hover:border-[#2563EB] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              ‹
            </button>

            <div className="flex items-center gap-1.5 px-1" role="group" aria-label="Select category card">
              {deckItems.map((cat, index) => {
                const isActive = index === activeIndex;
                return (
                  <button
                    key={cat.slug}
                    type="button"
                    aria-label={`Show ${cat.name}`}
                    aria-current={isActive ? 'true' : undefined}
                    onClick={() => {
                      setUserPaused(true);
                      setActiveIndex(index);
                    }}
                    className={`h-2.5 cursor-pointer rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                      isActive ? 'w-7 bg-[#2563EB] dark:bg-[#60A5FA]' : 'w-2.5 bg-hairline hover:bg-ink-muted'
                    }`}
                  />
                );
              })}
            </div>

            <span className="hidden pr-1 font-mono text-[11px] font-semibold text-ink-muted sm:inline">
              {String(activeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
            </span>

            <button
              type="button"
              onClick={() => step(1)}
              aria-label="Next category"
              className="grid h-11 w-11 cursor-pointer place-items-center rounded-full border border-hairline bg-surface text-lg text-ink-primary transition-colors hover:border-[#2563EB] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              ›
            </button>
          </div>
        </div>
      ) : null}

      <div className="sr-only" aria-live="polite">
        Showing category {activeIndex + 1} of {count}: {deckItems[activeIndex]?.name}
      </div>
    </section>
  );
}
