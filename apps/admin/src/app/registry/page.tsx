import type { Metadata } from 'next';
import { AdminRegistryClient } from '@/components/AdminRegistryClient';

export const metadata: Metadata = { title: 'Tool Registry & Categories' };

export default function AdminRegistryPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-hairline pb-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">Central Tool Registry &amp; Categories</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Enable/disable tools, change Free vs. Pro tiers, and adjust category indexing rules live.
        </p>
      </div>
      <AdminRegistryClient />
    </div>
  );
}
