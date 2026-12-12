import { AdminCmsClient } from '@/components/AdminCmsClient';
import { AdminHubTabs, CMS_HUB_TABS } from '@/components/AdminHubTabs';

export default function CmsAppearancePagesPage() {
  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={CMS_HUB_TABS} ariaLabel="CMS & Branding sections" />
      <AdminCmsClient />
    </div>
  );
}
