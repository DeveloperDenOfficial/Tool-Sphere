import { Badge } from '@toolsphere/ui';
import { AdminOverviewClient } from '@/components/AdminOverviewClient';

export default function AdminOverviewPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">System Overview</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Live platform health, registry metrics, security posture, and storage telemetry.
          </p>
        </div>
        <Badge tone="teal" className="font-mono">
          RBAC + AUDIT ACTIVE
        </Badge>
      </div>

      <AdminOverviewClient />
    </div>
  );
}
