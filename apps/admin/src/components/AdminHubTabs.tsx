'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React from 'react';

export interface HubTabItem {
  readonly label: string;
  readonly href: string;
}

export const SEO_HUB_TABS: readonly HubTabItem[] = [
  { label: 'Overview', href: '/seo' },
  { label: 'Route Meta', href: '/seo/pages' },
  { label: 'Keywords', href: '/seo/keywords' },
  { label: 'Technical & Sitemaps', href: '/seo/technical' },
  { label: 'Structured Data', href: '/seo/structured-data' },
  { label: 'AI Search', href: '/seo/ai-search' },
  { label: 'Audits', href: '/seo/audits' },
  { label: 'Content Gaps', href: '/seo/content' },
  { label: 'Social Cards', href: '/seo/social' },
  { label: 'Integrations', href: '/seo/integrations' },
  { label: 'Settings', href: '/seo/settings' },
];

export const CMS_HUB_TABS: readonly HubTabItem[] = [
  { label: 'Branding & Storefront', href: '/cms-appearance/branding' },
  { label: 'Legal & Info Pages', href: '/cms-appearance/pages' },
  { label: 'Site Announcements', href: '/cms-appearance/announcements' },
  { label: 'Homepage Hero', href: '/homepage' },
];

export const VAULT_HUB_TABS: readonly HubTabItem[] = [
  { label: 'API Keys & Storage', href: '/settings/api-keys' },
  { label: 'Email & SMTP', href: '/settings/email' },
  { label: 'Variables & 2FA', href: '/settings/variables' },
];

export function AdminHubTabs({
  tabs,
  ariaLabel,
}: {
  tabs: readonly HubTabItem[];
  ariaLabel: string;
}) {
  const pathname = usePathname();
  return (
    <nav
      aria-label={ariaLabel}
      className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1.5"
    >
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? 'page' : undefined}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              active
                ? 'bg-[var(--bg-surface)] text-[var(--primary)] shadow-sm border border-[var(--border)]'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
