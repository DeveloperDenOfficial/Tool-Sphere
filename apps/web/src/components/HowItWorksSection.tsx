'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from './SiteShell';

interface HowItWorksProps {
  readonly totalTools: number;
  readonly browserCount: number;
  readonly categoriesCount: number;
}

const AUTO_STEP_MS = 3800;

export function HowItWorksSection({ totalTools, browserCount, categoriesCount }: HowItWorksProps) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [openStat, setOpenStat] = useState<string | null>(null);
  const statsRef = useRef<HTMLDivElement>(null);

  const steps = [
    {
      num: '1',
      label: 'Pick any tool',
      short: 'Choose from PDFs, images, writing, or calculators — no sign-up required.',
      stat: `${totalTools}+ LIVE TOOLS`,
      title: 'Start in one click',
      desc: `Open any of the ${totalTools} tools straight from your browser — on phone, tablet, or laptop.`,
      gradient: 'from-[#4F46E5] to-[#0071e7]',
    },
    {
      num: '2',
      label: 'Finish right on your device',
      short: 'Most tools never upload your files, so everything stays private and instant.',
      stat: `${browserCount} ON-DEVICE TOOLS`,
      title: 'Your files stay yours',
      desc: 'Core tools process everything privately right inside your browser without uploading.',
      gradient: 'from-[#059669] to-[#0D9488]',
    },
    {
      num: '3',
      label: 'Download clean & free',
      short: 'No watermarks, no popup ads, no surprise paywalls for normal downloads.',
      stat: 'ZERO WATERMARKS',
      title: 'Clean, ready downloads',
      desc: 'Save crisp results with no countdown timers and no distracting popups.',
      gradient: 'from-[#D97706] to-[#EA580C]',
    },
  ] as const;

  const statItems = [
    {
      id: 'tools',
      value: `${totalTools}+`,
      label: 'Online Tools',
      title: 'Ready-to-use utilities',
      info: `Tool Sphere includes ${totalTools} live tools across PDFs, images, writing, developer helpers, SEO checks, and calculators.`,
    },
    {
      id: 'private',
      value: `${browserCount}`,
      label: 'On-Device Private',
      title: 'Runs directly in your browser',
      info: `${browserCount} of our ${totalTools} tools process your files locally on your phone or computer — nothing is uploaded to our servers.`,
    },
    {
      id: 'studios',
      value: `${categoriesCount}`,
      label: 'Tool Studios',
      title: 'Organized by purpose',
      info: `All tools are grouped into ${categoriesCount} clean studios so you can find the exact helper you need without digging through clutter.`,
    },
    {
      id: 'free',
      value: 'Free',
      label: 'Clean Exports',
      title: 'No watermarks or tricks',
      info: 'Download normal results directly with zero watermarks, zero countdown timers, and no forced sign-up wall.',
    },
  ] as const;

  // Auto-animate steps silently (pauses on hover/focus and honors reduced motion)
  useEffect(() => {
    if (paused) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % steps.length);
    }, AUTO_STEP_MS);
    return () => window.clearInterval(timer);
  }, [paused, steps.length]);

  useEffect(() => {
    if (!openStat) return;
    const onDoc = (e: MouseEvent) => {
      if (statsRef.current && !statsRef.current.contains(e.target as Node)) setOpenStat(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenStat(null);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [openStat]);

  const current = steps[active] ?? steps[0];
  const { t } = useI18n();

  return (
    <section aria-label="How Tool Sphere works" className="space-y-4">
      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        className="grid grid-cols-1 items-center gap-6 rounded-3xl border border-hairline bg-surface p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-7 lg:grid-cols-2 dark:shadow-none"
      >
        <div className="space-y-1.5">
          <div className="mb-3 font-mono text-[11px] font-bold uppercase tracking-widest text-[#4F46E5] dark:text-[#818CF8]">
            {t('home.howItWorks.title', 'How Tool Sphere works')}
          </div>

          {steps.map((step, i) => {
            const isActive = i === active;
            return (
              <button
                key={step.num}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActive(i)}
                className={`flex w-full cursor-pointer items-start gap-3.5 rounded-2xl border p-4 text-left transition-all duration-300 ${
                  isActive ? 'border-hairline bg-inset shadow-xs' : 'border-transparent hover:bg-inset/60'
                }`}
              >
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs font-extrabold transition-colors duration-300 ${
                    isActive
                      ? 'border-[#4F46E5] bg-[#4F46E5] text-white'
                      : 'border-hairline bg-surface text-ink-primary'
                  }`}
                >
                  {step.num}
                </span>
                <div>
                  <div className="font-display text-[15px] font-bold text-ink-primary">{step.label}</div>
                  <p className="mt-0.5 text-[13px] leading-relaxed text-ink-muted">{step.short}</p>
                </div>
              </button>
            );
          })}
        </div>

        <div
          key={current.num}
          className={`flex min-h-[240px] flex-col items-center justify-center rounded-2xl bg-gradient-to-br p-8 text-center text-white transition-all duration-500 ${current.gradient}`}
        >
          <span className="mb-3 rounded-full bg-white/20 px-3 py-1 font-mono text-[11px] font-bold tracking-wider backdrop-blur-xs">
            {current.stat}
          </span>
          <h3 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{current.title}</h3>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/90">{current.desc}</p>
        </div>
      </div>

      {/* Clean monochrome 4-stat ledger row with plain-language hover/tap tooltips */}
      <div
        ref={statsRef}
        className="grid grid-cols-2 gap-px rounded-2xl border border-hairline bg-hairline sm:grid-cols-4"
      >
        {statItems.map((item) => {
          const isOpen = openStat === item.id;
          return (
            <div
              key={item.id}
              onMouseEnter={() => setOpenStat(item.id)}
              onMouseLeave={() => setOpenStat(null)}
              className="relative bg-surface px-5 py-4 text-center first:rounded-tl-2xl last:rounded-br-2xl sm:first:rounded-l-2xl sm:last:rounded-r-2xl"
            >
              <button
                type="button"
                aria-label={`About ${item.label}`}
                aria-expanded={isOpen}
                onClick={() => setOpenStat(isOpen ? null : item.id)}
                className="inline-flex cursor-pointer flex-col items-center gap-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
              >
                <span className="flex items-center gap-1.5">
                  <b className="font-mono text-2xl font-bold tabular-nums text-ink-primary">{item.value}</b>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    aria-hidden="true"
                    className="text-[#4F46E5] opacity-75 transition-opacity hover:opacity-100 dark:text-[#818CF8]"
                  >
                    <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 4.75a1.25 1.25 0 1 1-1.25 1.25A1.25 1.25 0 0 1 12 6.75ZM13.5 17h-3a.75.75 0 0 1 0-1.5h.75v-4h-.5a.75.75 0 0 1 0-1.5h1.25a.75.75 0 0 1 .75.75v4.75h.75a.75.75 0 0 1 0 1.5Z" />
                  </svg>
                </span>
                <span className="text-xs text-ink-muted">{item.label}</span>
              </button>

              {isOpen ? (
                <div
                  role="tooltip"
                  className="absolute bottom-full left-1/2 z-30 mb-2 w-60 -translate-x-1/2 rounded-xl border border-hairline bg-surface p-3 text-left shadow-xl"
                >
                  <div className="font-display text-xs font-bold text-ink-primary">{item.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.info}</p>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
