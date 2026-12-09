import { Badge } from '@toolsphere/ui';
import type { Metadata } from 'next';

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

      <div className="rounded-md border border-hairline bg-surface p-5 text-sm text-ink-muted">
        Connect to <code className="font-mono text-ink-primary">api.toolsphere.app/api/v1</code> with an active{' '}
        <code className="font-mono text-ink-primary">__Host-ts_admin_session</code> MFA session to stream live audit records.
      </div>
    </div>
  );
}
