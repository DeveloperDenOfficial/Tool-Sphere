import { AdminProfileClient } from '@/components/AdminProfileClient';

export default function AdminProfilePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-primary">Profile &amp; Security</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Manage your active administrator session, TOTP MFA enrollment, and single-use recovery codes.
        </p>
      </div>
      <AdminProfileClient />
    </div>
  );
}
