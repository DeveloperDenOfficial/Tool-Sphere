import { AdminAiSlotsPanel } from '@/components/AdminAiSlotsPanel';
import { AdminAiSupportClient } from '@/components/AdminAiSupportClient';

export default function AdminAiSupportPage() {
  return (
    <div className="space-y-6">
      <AdminAiSlotsPanel />
      <AdminAiSupportClient />
    </div>
  );
}
