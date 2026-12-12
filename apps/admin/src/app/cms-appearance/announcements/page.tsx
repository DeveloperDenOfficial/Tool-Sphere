import { AdminAnnouncementsClient } from '@/components/AdminAnnouncementsClient';
import { AdminHubTabs, CMS_HUB_TABS } from '@/components/AdminHubTabs';

export default function CmsAppearanceAnnouncementsPage() {
  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={CMS_HUB_TABS} ariaLabel="CMS & Branding sections" />
      <AdminAnnouncementsClient />
    </div>
  );
}
