import type { Metadata } from 'next';
import { AdminUsersClient } from '@/components/AdminUsersClient';

export const metadata: Metadata = { title: 'Users & RBAC Roles' };

export default function AdminUsersPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-hairline pb-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">Users &amp; Admin Roles</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Search user accounts, suspend or activate access, and assign database-backed RBAC admin roles.
        </p>
      </div>
      <AdminUsersClient />
    </div>
  );
}
