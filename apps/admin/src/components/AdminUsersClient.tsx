'use client';

import { ADMIN_MAX_PAGE_SIZE, Badge, Button, Notice, PaginationBar, usePagination } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';

interface UserRow {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly adminUser: { readonly id: string; readonly role: { readonly code: string; readonly name: string } } | null;
}

interface RoleRow {
  readonly id: string;
  readonly code: string;
  readonly name: string;
}

export function AdminUsersClient() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);
  const pagination = usePagination(users, ADMIN_MAX_PAGE_SIZE);

  const load = useCallback(async (searchTerm = '') => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const qs = searchTerm.trim() ? `?q=${encodeURIComponent(searchTerm.trim())}` : '';
      const [uRes, rRes] = await Promise.all([
        adminFetch<{ users: UserRow[] }>(`/admin/users${qs}`),
        adminFetch<{ roles: RoleRow[] }>('/admin/roles'),
      ]);
      setUsers(uRes.users);
      setRoles(rRes.roles);
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load users.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleStatus(u: UserRow) {
    try {
      await adminFetch(`/admin/users/${u.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      await load(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user status.');
    }
  }

  async function setRole(userId: string, roleCode: string) {
    try {
      await adminFetch(`/admin/users/${userId}/role`, {
        method: 'POST',
        body: JSON.stringify({ roleCode: roleCode === 'NONE' ? null : roleCode }),
      });
      await load(query);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role.');
    }
  }

  if (unauth) {
    return (
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in with an admin account to manage users and RBAC roles.
      </Notice>
    );
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load(query);
        }}
        className="flex flex-wrap gap-2"
      >
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search email or name..."
          className="w-full max-w-sm rounded-md border border-hairline bg-surface px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]"
        />
        <Button size="sm" type="submit">
          Search
        </Button>
      </form>

      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
              <th className="px-4 py-2.5">User</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Admin Role</th>
              <th className="px-4 py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center font-mono text-xs text-ink-muted">
                  Loading users...
                </td>
              </tr>
            ) : users.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-xs text-ink-muted">
                  No users found.
                </td>
              </tr>
            ) : (
              pagination.pageItems.map((u) => (
                <tr key={u.id} className="border-b border-hairline last:border-none">
                  <td className="px-4 py-2.5">
                    <div className="font-semibold">{u.displayName}</div>
                    <div className="font-mono text-xs text-ink-muted">{u.email}</div>
                  </td>
                  <td className="px-4 py-2.5">
                    <Badge tone={u.isActive ? 'teal' : 'signal'}>{u.isActive ? 'ACTIVE' : 'SUSPENDED'}</Badge>
                  </td>
                  <td className="px-4 py-2.5">
                    <select
                      value={u.adminUser?.role.code ?? 'NONE'}
                      onChange={(e) => void setRole(u.id, e.target.value)}
                      className="rounded border border-hairline bg-inset px-2 py-1 font-mono text-xs"
                    >
                      <option value="NONE">User (No Admin Role)</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.code}>
                          {r.code}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-2.5">
                    <Button size="sm" onClick={() => void toggleStatus(u)}>
                      {u.isActive ? 'Suspend' : 'Activate'}
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <PaginationBar
          page={pagination.page}
          pageSize={pagination.pageSize}
          totalCount={pagination.totalCount}
          loading={loading}
          onPageChange={pagination.setPage}
        />
      </div>
    </div>
  );
}
