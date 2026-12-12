import type { Metadata } from 'next';
import { AdminPlansClient } from '@/components/AdminPlansClient';

export const metadata: Metadata = { title: 'Plans & Billing' };

export default function AdminPlansPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-hairline pb-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">Plans, Limits &amp; Billing</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Manage live subscription plans backed by Paddle MoR (prices stored in integer minor units).
        </p>
      </div>
      <AdminPlansClient />
    </div>
  );
}
