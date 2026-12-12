import { AdminOverviewClient } from '@/components/AdminOverviewClient';

export default function AdminOverviewPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-primary">System Overview</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Live platform health, registry metrics, security posture, and recent audit activity.
        </p>
      </div>

      <AdminOverviewClient />
    </div>
  );
}
