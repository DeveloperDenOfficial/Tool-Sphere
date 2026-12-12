import { AdminApiKeysClient } from '@/components/AdminApiKeysClient';

export default function AdminApiKeysPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-primary">API Keys Vault</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Manage encrypted provider credentials (AI, Billing, Turnstile, R2 Storage, Email) directly from Admin.
        </p>
      </div>
      <AdminApiKeysClient />
    </div>
  );
}
