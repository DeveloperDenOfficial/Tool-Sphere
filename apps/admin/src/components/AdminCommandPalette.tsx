'use client';

import { useRouter } from 'next/navigation';
import React, { useEffect, useMemo, useRef, useState } from 'react';

interface PaletteItem {
  readonly label: string;
  readonly group: string;
  readonly href: string;
  readonly keywords: string;
}

const ITEMS: readonly PaletteItem[] = [
  { label: 'System Overview', group: 'Platform', href: '/', keywords: 'home dashboard kpi health stats' },
  { label: 'Tool Registry & Categories', group: 'Platform', href: '/registry', keywords: 'tools categories live draft disable publish' },
  { label: 'Users & RBAC Roles', group: 'Platform', href: '/users', keywords: 'accounts roles super admin permissions' },
  { label: 'Branding & Storefront', group: 'Content & Billing', href: '/cms-appearance/branding', keywords: 'branding logo favicon theme pwa colors nav footer maintenance' },
  { label: 'Homepage Hero Section', group: 'Content & Billing', href: '/homepage', keywords: 'hero headline tagline cta preview publish draft' },
  { label: 'CMS & Redirects', group: 'Content & Billing', href: '/cms', keywords: 'pages markdown 301 302 redirects' },
  { label: 'Site Announcements', group: 'Content & Billing', href: '/announcements', keywords: 'banner promo notice announcement bar' },
  { label: 'Languages & Translations', group: 'Content & Billing', href: '/languages', keywords: 'i18n locale translation starter pack rtl' },
  { label: 'SEO Manager', group: 'Content & Billing', href: '/seo', keywords: 'seo meta og google bing verification robots sitemap' },
  { label: 'Plans & Billing', group: 'Content & Billing', href: '/plans', keywords: 'pricing paddle subscription limits' },
  { label: 'Support Queue', group: 'Operations', href: '/support', keywords: 'tickets help messages open' },
  { label: 'AI & Credits', group: 'Operations', href: '/ai-support', keywords: 'ai gemini credits grant usage model' },
  { label: 'Monitoring & Health', group: 'Operations', href: '/monitoring', keywords: 'health api db r2 latency probes alerts' },
  { label: 'Audit Logs', group: 'Operations', href: '/audit', keywords: 'security logs immutable events' },
  { label: 'API Keys Vault', group: 'System Settings', href: '/settings/api-keys', keywords: 'secrets env gemini paddle turnstile r2 resend vault' },
  { label: 'Email & SMTP', group: 'System Settings', href: '/settings/email', keywords: 'smtp resend email logs sender test' },
  { label: 'Variables & Feature Flags', group: 'System Settings', href: '/settings/variables', keywords: 'settings maintenance announcement limits flags' },
  { label: 'Profile & MFA', group: 'Account', href: '/profile', keywords: 'account mfa totp recovery codes security' },
  { label: 'Admin Sign In', group: 'Account', href: '/login', keywords: 'login auth mfa' },
];

export function AdminCommandPalette({ open, onClose }: { readonly open: boolean; readonly onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ITEMS;
    return ITEMS.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q) ||
        i.keywords.toLowerCase().includes(q),
    );
  }, [query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  if (!open) return null;

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Admin command palette"
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/55 px-4 pt-[12vh] backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-hairline bg-surface shadow-2xl">
        <div className="flex items-center gap-3 border-b border-hairline px-4 py-3">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-ink-muted">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex((p) => (filtered.length ? (p + 1) % filtered.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex((p) => (filtered.length ? (p - 1 + filtered.length) % filtered.length : 0));
              } else if (e.key === 'Enter' && filtered[selectedIndex]) {
                go(filtered[selectedIndex]!.href);
              } else if (e.key === 'Escape') {
                onClose();
              }
            }}
            placeholder="Jump to any admin module…"
            className="w-full bg-transparent text-sm text-ink-primary outline-none placeholder:text-ink-muted"
          />
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded border border-hairline bg-inset px-1.5 py-0.5 font-mono text-[10px] text-ink-muted"
          >
            ESC
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-sm text-ink-muted">No matching admin pages.</div>
          ) : (
            filtered.map((item, idx) => (
              <button
                key={item.href}
                type="button"
                onClick={() => go(item.href)}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors ${
                  idx === selectedIndex
                    ? 'bg-[#0071e7]/12 font-semibold text-[#0071e7] dark:bg-[#3B82F6]/20 dark:text-[#93C5FD]'
                    : 'text-ink-primary hover:bg-inset'
                }`}
              >
                <span>{item.label}</span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">{item.group}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
