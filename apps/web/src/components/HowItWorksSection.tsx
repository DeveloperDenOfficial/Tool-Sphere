'use client';

import React, { useState } from 'react';

interface HowItWorksProps {
  readonly totalTools: number;
  readonly browserCount: number;
  readonly categoriesCount: number;
}

export function HowItWorksSection({ totalTools, browserCount, categoriesCount }: HowItWorksProps) {
  const [active, setActive] = useState(0);

  const steps = [
    {
      num: '1',
      label: 'Pick any tool',
      short: 'Choose from PDFs, images, writing, or calculators — no sign-up required.',
      stat: `${totalTools}+ LIVE TOOLS`,
      title: 'Start in one click',
      desc: `Open any of the ${totalTools} tools straight from your browser — on phone, tablet, or laptop.`,
      gradient: 'from-[#4F46E5] to-[#2563EB]',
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

  const current = steps[active] ?? steps[0];

  return (
    <section aria-label="How Tool Sphere works" className="space-y-4">
      <div className="grid grid-cols-1 items-center gap-6 rounded-3xl border border-hairline bg-surface p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-7 lg:grid-cols-2 dark:shadow-none">
        <div className="space-y-1.5">
          <div className="mb-3 font-mono text-[11px] font-bold uppercase tracking-widest text-[#4F46E5] dark:text-[#818CF8]">
            How Tool Sphere works
          </div>

          {steps.map((step, i) => {
            const isActive = i === active;
            return (
              <button
                key={step.num}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActive(i)}
                className={`flex w-full cursor-pointer items-start gap-3.5 rounded-2xl border p-4 text-left transition-colors ${
                  isActive
                    ? 'border-hairline bg-inset'
                    : 'border-transparent hover:bg-inset/60'
                }`}
              >
                <span
                  className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs font-extrabold transition-colors ${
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
          className={`flex min-h-[240px] flex-col items-center justify-center rounded-2xl bg-gradient-to-br p-8 text-center text-white transition-all duration-300 ${current.gradient}`}
        >
          <span className="mb-3 rounded-full bg-white/20 px-3 py-1 font-mono text-[11px] font-bold tracking-wider backdrop-blur-xs">
            {current.stat}
          </span>
          <h3 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{current.title}</h3>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/90">{current.desc}</p>
        </div>
      </div>

      {/* Clean monochrome 4-stat ledger row (real live counts only) */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-hairline bg-hairline sm:grid-cols-4">
        <div className="bg-surface px-5 py-4 text-center">
          <b className="block font-mono text-2xl font-bold tabular-nums text-ink-primary">{totalTools}+</b>
          <span className="text-xs text-ink-muted">Online Tools</span>
        </div>
        <div className="bg-surface px-5 py-4 text-center">
          <b className="block font-mono text-2xl font-bold tabular-nums text-ink-primary">{browserCount}</b>
          <span className="text-xs text-ink-muted">On-Device Private</span>
        </div>
        <div className="bg-surface px-5 py-4 text-center">
          <b className="block font-mono text-2xl font-bold tabular-nums text-ink-primary">{categoriesCount}</b>
          <span className="text-xs text-ink-muted">Tool Studios</span>
        </div>
        <div className="bg-surface px-5 py-4 text-center">
          <b className="block font-mono text-2xl font-bold text-ink-primary">Free</b>
          <span className="text-xs text-ink-muted">Clean Exports</span>
        </div>
      </div>
    </section>
  );
}
