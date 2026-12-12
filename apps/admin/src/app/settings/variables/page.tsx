import { AdminVariablesClient } from '@/components/AdminVariablesClient';

export default function AdminVariablesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-primary">
          Platform Variables &amp; Feature Flags
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Control global identity, upload limits, announcement banners, maintenance mode, and feature toggles live.
        </p>
      </div>
      <AdminVariablesClient />
    </div>
  );
}
