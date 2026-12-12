import { AdminEmailClient } from '@/components/AdminEmailClient';

export default function AdminEmailSettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-primary">Email &amp; SMTP</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Configure transactional email sender identity and run live delivery tests.
        </p>
      </div>
      <AdminEmailClient />
    </div>
  );
}
