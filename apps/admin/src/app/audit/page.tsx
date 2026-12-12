import { Badge } from '@toolsphere/ui';
import type { Metadata } from 'next';
import { AdminAuditClient } from '@/components/AdminAuditClient';

export const metadata: Metadata = { title: 'Audit Log & Support' };

export default function AdminAuditPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Immutable Audit Log</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Append-only security, admin, and financial event stream backed by PostgreSQL.
          </p>
        </div>
        <Badge tone="teal">Append-Only</Badge>
      </div>

      <AdminAuditClient />
    </div>
  );
}
