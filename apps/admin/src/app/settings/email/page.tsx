import { AdminEmailClient } from '@/components/AdminEmailClient';
import { AdminEmailDeliveryLogsPanel } from '@/components/AdminEmailDeliveryLogsPanel';
import { AdminHubTabs, VAULT_HUB_TABS } from '@/components/AdminHubTabs';

export default function AdminEmailSettingsPage() {
  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={VAULT_HUB_TABS} ariaLabel="Vault & System Settings sections" />
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-primary">Email &amp; SMTP</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Configure transactional email sender identity, run live delivery tests, and review delivery logs.
        </p>
      </div>
      <AdminEmailClient />
      <AdminEmailDeliveryLogsPanel />
    </div>
  );
}
