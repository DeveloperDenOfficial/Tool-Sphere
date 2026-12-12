'use client';

import React from 'react';

/**
 * Premium live animated vector scenes rendered inside StudioDeck cards.
 */
export function StudioLiveSvg({ categorySlug }: { readonly categorySlug: string }) {
  const s = categorySlug.toLowerCase();

  if (s.includes('pdf')) {
    return (
      <div className="flex h-32 items-center justify-center rounded-2xl border border-white/25 bg-white/12 p-3 backdrop-blur-xs">
        <svg viewBox="0 0 220 110" className="h-full w-full" aria-hidden="true">
          {/* Back stacked page */}
          <g className="ts-anim-float-slow">
            <rect x="42" y="18" width="66" height="80" rx="8" fill="rgba(255,255,255,0.28)" transform="rotate(-8 75 58)" />
          </g>
          {/* Front primary PDF page */}
          <g className="ts-anim-float">
            <rect x="82" y="10" width="68" height="86" rx="9" fill="rgba(255,255,255,0.92)" />
            <path d="M132 10v16a4 4 0 0 0 4 4h14" fill="rgba(220,38,38,0.22)" />
            <rect x="93" y="24" width="28" height="10" rx="4" fill="#DC2626" />
            <text x="107" y="31.5" textAnchor="middle" fontSize="6.5" fontWeight="800" fill="#fff" fontFamily="sans-serif">PDF</text>
            <rect x="93" y="42" width="46" height="4.5" rx="2.2" fill="#CBD5E1" />
            <rect x="93" y="52" width="38" height="4.5" rx="2.2" fill="#CBD5E1" />
            <rect x="93" y="62" width="42" height="4.5" rx="2.2" fill="#E2E8F0" />
            <rect x="93" y="75" width="26" height="9" rx="4.5" fill="rgba(220,38,38,0.16)" />
          </g>
          {/* Merge spark badge */}
          <g transform="translate(158 58)" className="ts-anim-float-slow">
            <circle cx="14" cy="14" r="14" fill="rgba(255,255,255,0.95)" />
            <path d="M9 14h10M14 9v10" stroke="#DC2626" strokeWidth="2.4" strokeLinecap="round" />
          </g>
        </svg>
      </div>
    );
  }

  if (s.includes('image')) {
    return (
      <div className="flex h-32 items-center justify-center rounded-2xl border border-white/25 bg-white/12 p-3 backdrop-blur-xs">
        <svg viewBox="0 0 220 110" className="h-full w-full" aria-hidden="true">
          <defs>
            <pattern id="tsChecker" width="10" height="10" patternUnits="userSpaceOnUse">
              <rect width="5" height="5" fill="rgba(255,255,255,0.22)" />
              <rect x="5" y="5" width="5" height="5" fill="rgba(255,255,255,0.22)" />
            </pattern>
            <clipPath id="tsCardClip">
              <rect x="36" y="10" width="148" height="90" rx="12" />
            </clipPath>
          </defs>
          <g clipPath="url(#tsCardClip)">
            {/* Checker transparent side */}
            <rect x="36" y="10" width="148" height="90" fill="url(#tsChecker)" />
            {/* Solid backdrop side */}
            <rect x="36" y="10" width="76" height="90" fill="rgba(255,255,255,0.2)" />
            {/* Subject silhouette */}
            <circle cx="110" cy="40" r="16" fill="rgba(255,255,255,0.96)" className="ts-anim-float" />
            <path d="M80 94c0-17 13-28 30-28s30 11 30 28" fill="rgba(255,255,255,0.96)" className="ts-anim-float" />
            {/* Animated AI cutout scan line */}
            <g className="ts-anim-scan">
              <rect x="108" y="10" width="3" height="90" fill="#A5F3FC" />
              <rect x="92" y="10" width="16" height="90" fill="rgba(165,243,252,0.25)" />
            </g>
          </g>
          <rect x="36" y="10" width="148" height="90" rx="12" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.5" />
          {/* Sparkle */}
          <path d="M168 20l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="#FDE68A" className="ts-anim-float" />
        </svg>
      </div>
    );
  }

  if (s.includes('developer')) {
    return (
      <div className="flex h-32 items-center justify-center rounded-2xl border border-white/25 bg-white/12 p-3 backdrop-blur-xs">
        <svg viewBox="0 0 220 110" className="h-full w-full" aria-hidden="true">
          <rect x="24" y="10" width="172" height="90" rx="11" fill="rgba(15,23,42,0.68)" stroke="rgba(255,255,255,0.28)" />
          <circle cx="38" cy="24" r="3" fill="#EF4444" />
          <circle cx="49" cy="24" r="3" fill="#F59E0B" />
          <circle cx="60" cy="24" r="3" fill="#22C55E" />
          <text x="38" y="46" fontSize="10" fill="#7DD3FC" fontFamily="monospace">{'{ "status": "ok",'}</text>
          <text x="48" y="62" fontSize="10" fill="#86EFAC" fontFamily="monospace">{'"local": true,'}</text>
          <text x="48" y="78" fontSize="10" fill="#FCD34D" fontFamily="monospace">{'"speed": "0ms" }'}</text>
          <rect x="148" y="69" width="6" height="11" rx="1" fill="#fff" className="ts-anim-blink" />
        </svg>
      </div>
    );
  }

  if (s.includes('ai') || s.includes('writing')) {
    return (
      <div className="flex h-32 items-center justify-center rounded-2xl border border-white/25 bg-white/12 p-3 backdrop-blur-xs">
        <svg viewBox="0 0 220 110" className="h-full w-full" aria-hidden="true">
          <rect x="28" y="14" width="164" height="82" rx="12" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.32)" />
          <rect x="44" y="32" width="110" height="7" rx="3.5" fill="rgba(255,255,255,0.9)" />
          <rect x="44" y="48" width="132" height="7" rx="3.5" fill="rgba(255,255,255,0.72)" />
          <rect x="44" y="64" width="84" height="7" rx="3.5" fill="rgba(255,255,255,0.55)" />
          <g transform="translate(154 20)" className="ts-anim-float">
            <path d="M12 0l2.8 7.6L22 10.4l-7.2 2.8L12 21l-2.8-7.8L2 10.4l7.2-2.8z" fill="#FEF08A" />
          </g>
          <g transform="translate(142 60)" className="ts-anim-float-slow">
            <circle cx="10" cy="10" r="10" fill="rgba(255,255,255,0.95)" />
            <path d="M6 10l3 3 5-6" stroke="#059669" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      </div>
    );
  }

  if (s.includes('seo')) {
    return (
      <div className="flex h-32 items-center justify-center rounded-2xl border border-white/25 bg-white/12 p-3 backdrop-blur-xs">
        <svg viewBox="0 0 220 110" className="h-full w-full" aria-hidden="true">
          <rect x="28" y="14" width="164" height="82" rx="12" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.28)" />
          <rect x="50" y="60" width="18" height="24" rx="4" fill="rgba(255,255,255,0.45)" className="ts-anim-wave" />
          <rect x="78" y="48" width="18" height="36" rx="4" fill="rgba(255,255,255,0.65)" className="ts-anim-wave" />
          <rect x="106" y="38" width="18" height="46" rx="4" fill="rgba(255,255,255,0.82)" className="ts-anim-wave" />
          <rect x="134" y="26" width="18" height="58" rx="4" fill="#fff" className="ts-anim-wave" />
          <path d="M46 60l32-16 28-6 36-16" stroke="#FDE68A" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <circle cx="142" cy="22" r="4.5" fill="#FDE68A" className="ts-anim-float" />
        </svg>
      </div>
    );
  }

  // Default: Math, Calculators, QR & Productivity
  return (
    <div className="flex h-32 items-center justify-center rounded-2xl border border-white/25 bg-white/12 p-3 backdrop-blur-xs">
      <svg viewBox="0 0 220 110" className="h-full w-full" aria-hidden="true">
        <g className="ts-anim-float-slow">
          <rect x="34" y="18" width="66" height="74" rx="11" fill="rgba(255,255,255,0.92)" />
          <rect x="44" y="28" width="46" height="16" rx="4" fill="rgba(217,119,6,0.18)" />
          <circle cx="52" cy="58" r="5" fill="#D97706" />
          <circle cx="67" cy="58" r="5" fill="#CBD5E1" />
          <circle cx="82" cy="58" r="5" fill="#CBD5E1" />
          <circle cx="52" cy="74" r="5" fill="#CBD5E1" />
          <rect x="62" y="69" width="25" height="10" rx="5" fill="#EA580C" />
        </g>
        <g className="ts-anim-float" transform="translate(118 22)">
          <rect width="66" height="66" rx="11" fill="rgba(255,255,255,0.92)" />
          <path d="M12 12h16v16H12zm4 4v8h8v-8zm22-4h16v16H38zm4 4v8h8v-8zM12 38h16v16H12zm4 4v8h8v-8zm22-4h6v6h-6zm10 0h6v10h-6zm-10 10h10v6H38zm10 6h6v-6" fill="#0F172A" />
        </g>
      </svg>
    </div>
  );
}

/**
 * Unique, hover-reactive vector icon rendered inside every ToolCard.
 */
const CAT_BADGE_STYLE: Record<string, string> = {
  'pdf-document': 'bg-[#F5F3FF] text-[#6D28D9] dark:bg-[#4C1D95]/35 dark:text-[#C4B5FD]',
  'image-photography': 'bg-[#FFF7ED] text-[#EA580C] dark:bg-[#7C2D12]/35 dark:text-[#FDBA74]',
  'developer-programming': 'bg-[#F0FDFA] text-[#0D9488] dark:bg-[#134E4A]/35 dark:text-[#5EEAD4]',
  'writing-text-publishing': 'bg-[#EFF6FF] text-[#2563EB] dark:bg-[#1E3A8A]/35 dark:text-[#93C5FD]',
  'math-science-engineering': 'bg-[#ECFDF5] text-[#059669] dark:bg-[#064E3B]/35 dark:text-[#6EE7B7]',
  'seo-search': 'bg-[#FFFBEB] text-[#D97706] dark:bg-[#78350F]/35 dark:text-[#FCD34D]',
  'personal-productivity': 'bg-[#FFF1F2] text-[#E11D48] dark:bg-[#881337]/35 dark:text-[#FDA4AF]',
  'ai-ml-automation': 'bg-[#EEF2FF] text-[#4F46E5] dark:bg-[#312E81]/35 dark:text-[#A5B4FC]',
};

function renderGlyph(slug: string, categorySlug: string): React.ReactNode {
  const s = slug.toLowerCase();

  if (s.includes('merge')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 3H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h3" className="transition-transform duration-300 group-hover:translate-x-0.5" />
        <path d="M16 3h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-3" className="transition-transform duration-300 group-hover:-translate-x-0.5" />
        <rect x="8" y="6" width="8" height="14" rx="2" fill="currentColor" fillOpacity="0.16" />
        <path d="M12 10v6m-3-3h6" />
      </svg>
    );
  }
  if (s.includes('split')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <rect x="3" y="4" width="7" height="16" rx="1.5" className="transition-transform duration-300 group-hover:-translate-x-0.5" />
        <rect x="14" y="4" width="7" height="16" rx="1.5" className="transition-transform duration-300 group-hover:translate-x-0.5" />
        <line x1="12" y1="2" x2="12" y2="22" strokeDasharray="2 3" />
      </svg>
    );
  }
  if (s.includes('compress')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m7 4 5 5 5-5" className="transition-transform duration-300 group-hover:translate-y-0.5" />
        <path d="m7 20 5-5 5 5" className="transition-transform duration-300 group-hover:-translate-y-0.5" />
        <line x1="4" y1="12" x2="20" y2="12" />
      </svg>
    );
  }
  if (s.includes('remove-background') || s.includes('bg')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="4" />
        <circle cx="12" cy="10" r="3" fill="currentColor" fillOpacity="0.22" className="transition-transform duration-300 group-hover:scale-110" />
        <path d="M7 19c0-2.8 2.2-4.5 5-4.5s5 1.7 5 4.5" />
        <path d="M18 3l.8 2.2L21 6l-2.2.8L18 9l-.8-2.2L15 6l2.2-.8z" fill="currentColor" stroke="none" className="transition-transform duration-300 group-hover:rotate-45" />
      </svg>
    );
  }
  if (s.includes('crop') || s.includes('resize')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 2v14a2 2 0 0 0 2 2h14" />
        <path d="M18 22V8a2 2 0 0 0-2-2H2" className="transition-opacity duration-300 group-hover:opacity-60" />
      </svg>
    );
  }
  if (s.includes('qr')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <path d="M14 14h3v3h-3zm4 4h3v3h-3zm0-4h3" className="transition-opacity duration-300 group-hover:opacity-50" />
      </svg>
    );
  }
  if (s.includes('watermark')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="4" y="3" width="16" height="18" rx="2" fill="currentColor" fillOpacity="0.1" />
        <path d="m7 16 10-8" strokeOpacity="0.7" className="transition-opacity duration-300 group-hover:opacity-100" />
        <path d="m9 18 7-5.6" strokeOpacity="0.45" />
      </svg>
    );
  }
  if (s.includes('rotate') || s.includes('reorder')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="transition-transform duration-500 group-hover:rotate-90">
        <path d="M21 12a9 9 0 1 1-3-6.7L21 8" />
        <path d="M21 3v5h-5" />
      </svg>
    );
  }
  if (s.includes('page-number') || s.includes('numbering')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="currentColor" fillOpacity="0.1" />
        <text x="12" y="16" textAnchor="middle" fontSize="8" fontWeight="800" fill="currentColor" stroke="none" fontFamily="monospace">12</text>
      </svg>
    );
  }
  if (s.includes('metadata') || s.includes('exif') || s.includes('strip')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" fill="currentColor" fillOpacity="0.12" />
        <path d="M9 9l6 6m0-6-6 6" className="transition-transform duration-300 group-hover:scale-110" />
      </svg>
    );
  }
  if (s.includes('blur') || s.includes('redact')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="8" cy="8" r="2.2" fill="currentColor" fillOpacity="0.35" />
        <circle cx="16" cy="8" r="2.2" fill="currentColor" fillOpacity="0.7" />
        <circle cx="8" cy="16" r="2.2" fill="currentColor" fillOpacity="0.7" />
        <circle cx="16" cy="16" r="2.2" fill="currentColor" fillOpacity="0.25" className="transition-opacity duration-300 group-hover:opacity-100" />
      </svg>
    );
  }
  if (s.includes('collage')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="8" height="10" rx="2" fill="currentColor" fillOpacity="0.16" />
        <rect x="13" y="3" width="8" height="7" rx="2" fill="currentColor" fillOpacity="0.1" />
        <rect x="3" y="15" width="8" height="6" rx="2" />
        <rect x="13" y="12" width="8" height="9" rx="2" fill="currentColor" fillOpacity="0.18" className="transition-transform duration-300 group-hover:scale-105" />
      </svg>
    );
  }
  if (s.includes('base64') || s.includes('encode') || s.includes('decode')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 7h10l-3-3" className="transition-transform duration-300 group-hover:translate-x-0.5" />
        <path d="M17 17H7l3 3" className="transition-transform duration-300 group-hover:-translate-x-0.5" />
        <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      </svg>
    );
  }
  if (s.includes('url')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" className="transition-transform duration-300 group-hover:-translate-x-0.5" />
      </svg>
    );
  }
  if (s.includes('regex')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M17 3v10" />
        <path d="m12.67 5.5 8.66 5" className="transition-transform duration-300 group-hover:scale-105" />
        <path d="m12.67 10.5 8.66-5" />
        <circle cx="6" cy="17" r="3" fill="currentColor" fillOpacity="0.2" />
      </svg>
    );
  }
  if (s.includes('timestamp') || s.includes('cron') || s.includes('time') || s.includes('date')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.1" />
        <path d="M12 7v5l3 2" className="transition-transform duration-500 origin-center group-hover:rotate-45" />
      </svg>
    );
  }
  if (s.includes('csv') || s.includes('table')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <rect x="3" y="4" width="18" height="16" rx="2" fill="currentColor" fillOpacity="0.08" />
        <line x1="3" y1="10" x2="21" y2="10" />
        <line x1="10" y1="4" x2="10" y2="20" />
      </svg>
    );
  }
  if (s.includes('markdown') || s.includes('html') || s.includes('word-count') || s.includes('case')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 7V5h16v2" />
        <path d="M12 5v14" />
        <path d="M9 19h6" className="transition-transform duration-300 group-hover:scale-x-110" />
      </svg>
    );
  }
  if (s.includes('chmod') || s.includes('unix')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="16" rx="2" fill="currentColor" fillOpacity="0.1" />
        <path d="m7 9 3 3-3 3" />
        <line x1="13" y1="15" x2="17" y2="15" />
      </svg>
    );
  }
  if (s.includes('color') || s.includes('palette') || s.includes('contrast')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="9" />
        <circle cx="9" cy="10" r="1.4" fill="currentColor" />
        <circle cx="14.5" cy="9" r="1.4" fill="currentColor" />
        <circle cx="15" cy="14.5" r="1.4" fill="currentColor" />
      </svg>
    );
  }
  if (s.includes('convert') || s.includes('images-to-pdf')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="8" height="8" rx="2" fill="currentColor" fillOpacity="0.14" />
        <rect x="13" y="13" width="8" height="8" rx="2" fill="currentColor" fillOpacity="0.14" />
        <path d="M14 4h4a2 2 0 0 1 2 2v4" className="transition-transform duration-300 group-hover:translate-x-0.5" />
        <path d="M10 20H6a2 2 0 0 1-2-2v-4" className="transition-transform duration-300 group-hover:-translate-x-0.5" />
      </svg>
    );
  }
  if (s.includes('emi') || s.includes('loan') || s.includes('gst') || s.includes('tax') || s.includes('percent') || s.includes('currency')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity="0.1" />
        <path d="M15 9a3 3 0 0 0-3-2H9v10h3a3 3 0 0 0 0-6H9" />
      </svg>
    );
  }
  if (s.includes('robots') || s.includes('sitemap') || s.includes('schema')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="12" cy="5" r="2.2" fill="currentColor" fillOpacity="0.2" />
        <circle cx="6" cy="18" r="2.2" />
        <circle cx="18" cy="18" r="2.2" />
        <path d="M12 7v5m0 0-6 4m6-4 6 4" />
      </svg>
    );
  }
  if (s.includes('json') || s.includes('yaml') || s.includes('xml') || s.includes('sql')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1" className="transition-transform duration-300 group-hover:-translate-x-0.5" />
        <path d="M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1" className="transition-transform duration-300 group-hover:translate-x-0.5" />
        <circle cx="12" cy="12" r="1.5" fill="currentColor" />
      </svg>
    );
  }
  if (s.includes('jwt') || s.includes('hash') || s.includes('password') || s.includes('uuid')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="4" y="11" width="16" height="10" rx="2" fill="currentColor" fillOpacity="0.14" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" className="transition-transform duration-300 group-hover:-translate-y-0.5" />
        <circle cx="12" cy="16" r="1.4" fill="currentColor" />
      </svg>
    );
  }
  if (s.includes('diff')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M12 3v18" />
        <path d="M5 9h4M7 7v4" className="transition-transform duration-300 group-hover:scale-110" />
        <path d="M15 15h4" />
      </svg>
    );
  }
  if (s.includes('ai') || s.includes('summar') || s.includes('rewrite') || categorySlug === 'ai-ml-automation') {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" fill="currentColor" fillOpacity="0.2" className="transition-transform duration-300 group-hover:rotate-12" />
        <circle cx="19" cy="18" r="1.5" fill="currentColor" />
      </svg>
    );
  }
  if (categorySlug === 'seo-search' || s.includes('serp') || s.includes('seo')) {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" className="transition-transform duration-300 group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
        <path d="M8 12l2-2 2 2 2-3" />
      </svg>
    );
  }
  if (categorySlug === 'pdf-document') {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="currentColor" fillOpacity="0.12" />
        <path d="M14 2v6h6M8 13h8M8 17h5" />
      </svg>
    );
  }
  if (categorySlug === 'image-photography') {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor" fillOpacity="0.1" />
        <circle cx="9" cy="9" r="1.8" fill="currentColor" />
        <path d="m21 16-5-5-9 9" />
      </svg>
    );
  }
  if (categorySlug === 'math-science-engineering') {
    return (
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="4" y="3" width="16" height="18" rx="3" fill="currentColor" fillOpacity="0.1" />
        <path d="M8 7h8M8 12h2m4 0h2M8 16h2m4 0h2" />
      </svg>
    );
  }
  return (
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 18 22 12 16 6" className="transition-transform duration-300 group-hover:translate-x-0.5" />
      <polyline points="8 6 2 12 8 18" className="transition-transform duration-300 group-hover:-translate-x-0.5" />
    </svg>
  );
}

export function ToolLiveIcon({ slug, categorySlug }: { readonly slug: string; readonly categorySlug: string }) {
  const tone = CAT_BADGE_STYLE[categorySlug] ?? 'bg-inset text-ink-primary';
  return (
    <span
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${tone}`}
      aria-hidden="true"
    >
      {renderGlyph(slug, categorySlug)}
    </span>
  );
}
