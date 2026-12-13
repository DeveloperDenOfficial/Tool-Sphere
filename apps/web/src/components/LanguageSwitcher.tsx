'use client';

import React, { useEffect, useRef, useState } from 'react';

export interface ActiveLanguageOption {
  readonly code: string;
  readonly name: string;
  readonly nativeName: string;
  readonly direction: 'ltr' | 'rtl';
}

export const LOCALE_TO_COUNTRY: Record<string, string> = {
  en: 'us',
  hi: 'in',
  es: 'es',
  ar: 'sa',
  zh: 'cn',
  fr: 'fr',
  de: 'de',
  pt: 'br',
  ru: 'ru',
  tr: 'tr',
  vi: 'vn',
  ko: 'kr',
  ja: 'jp',
  id: 'id',
  th: 'th',
  ur: 'pk',
  bn: 'bd',
  ta: 'in',
  te: 'in',
  mr: 'in',
  gu: 'in',
  pa: 'in',
  it: 'it',
  nl: 'nl',
  pl: 'pl',
  uk: 'ua',
  ms: 'my',
  tl: 'ph',
  fa: 'ir',
  he: 'il',
  sw: 'ke',
  kn: 'in',
  ml: 'in',
  or: 'in',
  as: 'in',
  ne: 'np',
  si: 'lk',
  sv: 'se',
  no: 'no',
  da: 'dk',
  fi: 'fi',
  cs: 'cz',
  ro: 'ro',
  hu: 'hu',
  el: 'gr',
  bg: 'bg',
  hr: 'hr',
  sk: 'sk',
  sr: 'rs',
  ca: 'es',
  eu: 'es',
  gl: 'es',
  lt: 'lt',
  lv: 'lv',
  et: 'ee',
  sl: 'si',
  kk: 'kz',
  uz: 'uz',
  az: 'az',
  ka: 'ge',
  hy: 'am',
  my: 'mm',
  km: 'kh',
  am: 'et',
  yo: 'ng',
  ha: 'ng',
  ig: 'ng',
  af: 'za',
};

const FALLBACK_META: Record<string, { name: string; nativeName: string; dir: 'ltr' | 'rtl' }> = {
  en: { name: 'English', nativeName: 'English', dir: 'ltr' },
  hi: { name: 'Hindi', nativeName: 'हिन्दी', dir: 'ltr' },
  es: { name: 'Spanish', nativeName: 'Español', dir: 'ltr' },
  ar: { name: 'Arabic', nativeName: 'العربية', dir: 'rtl' },
  zh: { name: 'Chinese', nativeName: '中文', dir: 'ltr' },
  fr: { name: 'French', nativeName: 'Français', dir: 'ltr' },
  de: { name: 'German', nativeName: 'Deutsch', dir: 'ltr' },
  pt: { name: 'Portuguese', nativeName: 'Português', dir: 'ltr' },
  ru: { name: 'Russian', nativeName: 'Русский', dir: 'ltr' },
  ja: { name: 'Japanese', nativeName: '日本語', dir: 'ltr' },
  ko: { name: 'Korean', nativeName: '한국어', dir: 'ltr' },
};

export function getCountryForLocale(code: string): string {
  const lower = code.toLowerCase();
  const base = lower.split('-')[0] ?? lower;
  const sub = lower.split('-')[1];
  if (sub && sub.length === 2) return sub;
  return LOCALE_TO_COUNTRY[lower] ?? LOCALE_TO_COUNTRY[base] ?? 'un';
}

export function resolveOptionMeta(code: string): ActiveLanguageOption {
  const base = code.toLowerCase().split('-')[0] ?? code.toLowerCase();
  const hit = FALLBACK_META[code.toLowerCase()] ?? FALLBACK_META[base];
  return {
    code: code.toLowerCase(),
    name: hit?.name ?? code.toUpperCase(),
    nativeName: hit?.nativeName ?? code.toUpperCase(),
    direction: hit?.dir ?? 'ltr',
  };
}

function CountryFlag({ code }: { readonly code: string }) {
  const [failed, setFailed] = useState(false);
  const cc = getCountryForLocale(code);
  if (failed || cc === 'un') {
    return (
      <span
        aria-hidden="true"
        className="inline-grid h-3.5 w-5 shrink-0 place-items-center rounded-[2px] bg-inset font-mono text-[8px] font-bold uppercase text-ink-muted"
      >
        {code.slice(0, 2)}
      </span>
    );
  }
  return (
    <img
      src={`https://flagcdn.com/w40/${cc}.png`}
      alt=""
      width={20}
      height={14}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-3.5 w-5 shrink-0 rounded-[2px] object-cover ring-1 ring-black/10 dark:ring-white/15"
    />
  );
}

export function LanguageSwitcher({
  locale,
  options,
  onSelect,
}: {
  readonly locale: string;
  readonly options: readonly ActiveLanguageOption[];
  readonly onSelect: (code: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = options.find((o) => o.code === locale.toLowerCase()) ?? options[0] ?? resolveOptionMeta(locale);

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select language"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-hairline bg-inset px-2.5 text-xs font-semibold text-ink-primary transition-colors hover:border-[#0071e7]/50"
      >
        <CountryFlag code={current.code} />
        <span className="font-mono text-[11px] uppercase">{current.code.split('-')[0]}</span>
        <svg
          width="11"
          height="11"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          aria-hidden="true"
          className={`opacity-70 transition-transform ${open ? 'rotate-180' : ''}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open ? (
        <div
          role="listbox"
          aria-label="Available languages"
          className="absolute right-0 top-10 z-50 max-h-72 w-56 overflow-y-auto rounded-2xl border border-hairline bg-surface p-1.5 shadow-xl backdrop-blur-md"
        >
          {options.map((opt) => {
            const active = opt.code === current.code;
            return (
              <button
                key={opt.code}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setOpen(false);
                  onSelect(opt.code);
                }}
                className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors ${
                  active
                    ? 'bg-[#0071e7]/12 font-semibold text-[#0071e7]'
                    : 'text-ink-primary hover:bg-inset'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <CountryFlag code={opt.code} />
                  <span className="min-w-0">
                    <span className="block truncate">{opt.nativeName}</span>
                    {opt.nativeName !== opt.name ? (
                      <span className="block truncate text-[10px] font-normal text-ink-muted">
                        {opt.name}
                      </span>
                    ) : null}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1.5">
                  {opt.direction === 'rtl' ? (
                    <span className="rounded bg-inset px-1 py-0.5 font-mono text-[9px] text-ink-muted">RTL</span>
                  ) : null}
                  {active ? (
                    <span aria-hidden="true" className="text-xs font-bold text-[#0071e7]">✓</span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
