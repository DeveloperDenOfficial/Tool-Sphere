'use client';

import React, { useEffect, useRef, useState } from 'react';

export interface StudioItem {
  readonly id: string;
  readonly categorySlug: string;
  readonly title: string;
  readonly description: string;
  readonly badge: string;
  readonly modeBadge: string;
  readonly gradientClass: string;
  readonly ctaLabel: string;
  readonly preview: React.ReactNode;
}

export const DEFAULT_STUDIOS: readonly StudioItem[] = [
  {
    id: 'pdf',
    categorySlug: 'pdf-document',
    title: 'PDF Studio',
    description: 'Merge, split, reorder, compress, watermark, and inspect metadata locally.',
    badge: 'LOCAL',
    modeBadge: 'WASM',
    gradientClass: 'from-[#DC2626] to-[#EA580C]',
    ctaLabel: 'Explore PDF Studio',
    preview: (
      <div className="flex h-28 flex-col justify-center gap-2 rounded-2xl border border-white/25 bg-white/15 p-3.5">
        <div className="h-2 w-full rounded-full bg-white/85" />
        <div className="h-2 w-2/3 rounded-full bg-white/70" />
        <div className="h-2 w-5/12 rounded-full bg-white/50" />
      </div>
    ),
  },
  {
    id: 'image',
    categorySlug: 'image-photography',
    title: 'Image & BG AI',
    description: 'Studio background removal, smart resize, crop, blur, and WebP conversion.',
    badge: 'AI STUDIO',
    modeBadge: 'WEBGPU',
    gradientClass: 'from-[#4F46E5] to-[#9333EA]',
    ctaLabel: 'Explore Image & BG AI',
    preview: (
      <div className="flex h-28 items-center gap-3 rounded-2xl border border-white/25 bg-white/15 p-3.5">
        <div className="h-12 w-12 shrink-0 rounded-xl bg-white/90 shadow-xs" />
        <div className="flex flex-1 flex-col gap-2">
          <div className="h-2 w-full rounded-full bg-white/85" />
          <div className="h-2 w-2/3 rounded-full bg-white/65" />
        </div>
      </div>
    ),
  },
  {
    id: 'dev',
    categorySlug: 'developer-programming',
    title: 'Dev Bench',
    description: 'JSON, SQL, XML, YAML, Regex, JWT decoder, UUID, and side-by-side diffs.',
    badge: 'DEV',
    modeBadge: 'PRIVATE',
    gradientClass: 'from-[#0F172A] to-[#1D4ED8]',
    ctaLabel: 'Explore Dev Bench',
    preview: (
      <div className="flex h-28 flex-col justify-center rounded-2xl border border-white/25 bg-white/15 p-3.5 font-mono text-[11px] leading-relaxed text-white/95">
        <span>{'{ "upload": false,'}</span>
        <span className="pl-2">{'"speed": "instant",'}</span>
        <span className="pl-2">{'"privacy": "local" }'}</span>
      </div>
    ),
  },
  {
    id: 'ai',
    categorySlug: 'ai-ml-automation',
    title: 'Write & Edit',
    description: 'Smart summaries, rewrites, grammar polish, and clean markdown helpers.',
    badge: 'AI WRITE',
    modeBadge: 'FAST',
    gradientClass: 'from-[#059669] to-[#0D9488]',
    ctaLabel: 'Explore Write & Edit',
    preview: (
      <div className="flex h-28 flex-col justify-center gap-2 rounded-2xl border border-white/25 bg-white/15 p-3.5">
        <div className="h-2 w-full rounded-full bg-white/85" />
        <div className="h-2 w-11/12 rounded-full bg-white/75" />
        <div className="h-2 w-3/5 rounded-full bg-white/55" />
      </div>
    ),
  },
  {
    id: 'math',
    categorySlug: 'personal-productivity',
    title: 'Calculators & QR',
    description: 'Live vector QR studio, EMI & finance calculators, units, and daily helpers.',
    badge: 'EVERYDAY',
    modeBadge: 'FREE',
    gradientClass: 'from-[#D97706] to-[#EA580C]',
    ctaLabel: 'Explore Everyday Tools',
    preview: (
      <div className="grid h-28 grid-cols-2 gap-2 rounded-2xl border border-white/25 bg-white/15 p-3.5">
        <div className="rounded-lg bg-white/30" />
        <div className="rounded-lg bg-white/30" />
        <div className="col-span-2 rounded-lg bg-white/25" />
      </div>
    ),
  },
];

interface StudioDeckProps {
  readonly totalTools: number;
  readonly countByCategory: ReadonlyMap<string, number>;
  readonly onExploreCategory: (categorySlug: string) => void;
}

export function StudioDeck({ totalTools, countByCategory, onExploreCategory }: StudioDeckProps) {
  const [activeIndex, setActiveIndex] = useState(2); // Center on Dev Bench
  const mobileTrackRef = useRef<HTMLDivElement>(null);
  const count = DEFAULT_STUDIOS.length;
  const activeStudio = DEFAULT_STUDIOS[activeIndex] ?? DEFAULT_STUDIOS[0]!;

  const step = (delta: number) => {
    setActiveIndex((prev) => (prev + delta + count) % count);
  };

  // Sync mobile scroll-snap track when user taps dots/arrows
  useEffect(() => {
    const track = mobileTrackRef.current;
    if (!track || window.innerWidth >= 768) return;
    const child = track.children[activeIndex] as HTMLElement | undefined;
    if (child) {
      child.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeIndex]);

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
      className="relative overflow-hidden rounded-3xl border border-hairline bg-surface px-4 pb-8 pt-8 text-center shadow-[0_12px_40px_rgba(15,23,42,0.05)] sm:px-6 sm:pt-12 md:pb-10 dark:shadow-none"
    >
      {/* Subtle radial spotlight accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(640px_280px_at_50%_0%,rgba(79,70,229,0.14),transparent_72%)] dark:bg-[radial-gradient(640px_280px_at_50%_0%,rgba(99,102,241,0.22),transparent_72%)]"
      />

      <div className="relative mx-auto max-w-2xl space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#4F46E5]/25 bg-[#4F46E5]/10 px-3.5 py-1 text-xs font-bold text-[#4F46E5] dark:border-[#818CF8]/30 dark:bg-[#818CF8]/15 dark:text-[#A5B4FC]">
          <span>{count} Crafted Studios</span>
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
        aria-label="Swipe through studios"
      >
        {DEFAULT_STUDIOS.map((studio, index) => {
          const toolCount = countByCategory.get(studio.categorySlug) ?? 0;
          const isActive = index === activeIndex;
          return (
            <button
              key={studio.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                setActiveIndex(index);
                onExploreCategory(studio.categorySlug);
              }}
              className={`flex h-[320px] w-[82vw] max-w-[300px] shrink-0 snap-center flex-col justify-between rounded-[26px] bg-gradient-to-br p-5 text-left text-white shadow-[0_20px_44px_rgba(15,23,42,0.18)] ring-1 ring-inset ring-white/25 transition-transform duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${studio.gradientClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold tracking-wider backdrop-blur-xs">
                  {toolCount > 0 ? `${toolCount} TOOLS` : studio.badge}
                </span>
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold tracking-wider backdrop-blur-xs">
                  {studio.modeBadge}
                </span>
              </div>

              {studio.preview}

              <div>
                <h2 className="font-display text-2xl font-extrabold tracking-tight">{studio.title}</h2>
                <p className="mt-1 text-xs leading-relaxed text-white/90">{studio.description}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* TABLET & DESKTOP (>= md): Interactive 3D fanned card deck */}
      <div
        className="relative mx-auto mt-8 hidden h-[372px] max-w-[1120px] items-center justify-center md:flex"
        style={{ perspective: '1500px' }}
      >
        {DEFAULT_STUDIOS.map((studio, index) => {
          const delta = index - activeIndex;
          const abs = Math.abs(delta);
          const isActive = delta === 0;
          const toolCount = countByCategory.get(studio.categorySlug) ?? 0;

          const translateX = delta * 158;
          const translateZ = -abs * 68;
          const rotateY = delta * -3;
          const rotateZ = delta * 6.5;
          const scale = isActive ? 1.05 : Math.max(0.82, 1 - abs * 0.085);

          return (
            <button
              key={studio.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                if (isActive) {
                  onExploreCategory(studio.categorySlug);
                } else {
                  setActiveIndex(index);
                }
              }}
              style={{
                transform: `translate3d(${translateX}px, 0, ${translateZ}px) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg) scale(${scale})`,
                zIndex: 20 - abs,
                opacity: abs > 2 ? 0.45 : 1,
              }}
              className={`absolute flex h-[340px] w-[262px] cursor-pointer flex-col justify-between rounded-[26px] bg-gradient-to-br p-6 text-left text-white shadow-[0_28px_60px_rgba(15,23,42,0.22)] ring-1 ring-inset ring-white/25 transition-[transform,opacity,box-shadow] duration-300 ease-out motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2 ${studio.gradientClass}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold tracking-wider backdrop-blur-xs">
                  {toolCount > 0 ? `${toolCount} TOOLS` : studio.badge}
                </span>
                <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-bold tracking-wider backdrop-blur-xs">
                  {studio.modeBadge}
                </span>
              </div>

              {studio.preview}

              <div>
                <h2 className="font-display text-2xl font-extrabold tracking-tight">{studio.title}</h2>
                <p className="mt-1.5 text-[13px] leading-relaxed text-white/90">{studio.description}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Controls: Prev / Dots / Next */}
      <div className="relative mt-5 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label="Previous studio"
          className="grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-hairline bg-canvas text-base text-ink-primary transition-colors hover:border-[#4F46E5] hover:text-[#4F46E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
        >
          ‹
        </button>

        <div className="flex items-center gap-1.5" role="group" aria-label="Select studio card">
          {DEFAULT_STUDIOS.map((studio, index) => {
            const isActive = index === activeIndex;
            return (
              <button
                key={studio.id}
                type="button"
                aria-label={`Show ${studio.title}`}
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
          aria-label="Next studio"
          className="grid h-9 w-9 cursor-pointer place-items-center rounded-full border border-hairline bg-canvas text-base text-ink-primary transition-colors hover:border-[#4F46E5] hover:text-[#4F46E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
        >
          ›
        </button>
      </div>

      {/* Active Studio CTA */}
      <div className="relative mt-4">
        <button
          type="button"
          onClick={() => onExploreCategory(activeStudio.categorySlug)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#4F46E5] px-6 py-2.5 font-display text-sm font-bold text-white shadow-[0_10px_26px_rgba(79,70,229,0.28)] transition-all hover:bg-[#4338CA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2"
        >
          <span>{activeStudio.ctaLabel}</span>
          <span aria-hidden="true">→</span>
        </button>
      </div>
    </section>
  );
}
