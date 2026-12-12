import { AdminAnnouncementsClient } from '@/components/AdminAnnouncementsClient';

export default function AdminAnnouncementsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-primary">Announcements</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Create, prioritize, toggle, and delete site-wide announcement banners rendered on Tool Sphere.
        </p>
      </div>
      <AdminAnnouncementsClient />
    </div>
  );
}
