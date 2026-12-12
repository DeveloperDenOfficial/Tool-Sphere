import { AdminHomepageHeroClient } from '@/components/AdminHomepageHeroClient';

export default function AdminHomepageHeroPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-primary">
          Homepage Hero Section
        </h1>
        <p className="mt-1 text-sm text-ink-muted">
          Edit, preview, publish, and revert the live homepage hero copy and layout without touching source code.
        </p>
      </div>
      <AdminHomepageHeroClient />
    </div>
  );
}
