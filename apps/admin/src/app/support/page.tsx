import type { Metadata } from 'next';
import { AdminSupportClient } from '@/components/AdminSupportClient';

export const metadata: Metadata = { title: 'Support Tickets' };

export default function AdminSupportPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-hairline pb-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">Support Tickets</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Review and triage user support requests directly from PostgreSQL.
        </p>
      </div>
      <AdminSupportClient />
    </div>
  );
}
