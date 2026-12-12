import { AdminMonitoringClient } from '@/components/AdminMonitoringClient';

export default function AdminMonitoringPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-primary">Monitoring &amp; Health</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Live API readiness probes, database connectivity, R2 storage metrics, and security alerts.
        </p>
      </div>
      <AdminMonitoringClient />
    </div>
  );
}
