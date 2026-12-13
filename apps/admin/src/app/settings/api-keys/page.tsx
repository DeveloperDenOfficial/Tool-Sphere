import { AdminApiKeysClient } from '@/components/AdminApiKeysClient';
import { AdminHubTabs, VAULT_HUB_TABS } from '@/components/AdminHubTabs';

export default function AdminApiKeysPage() {
  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={VAULT_HUB_TABS} ariaLabel="Vault & System Settings sections" />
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
