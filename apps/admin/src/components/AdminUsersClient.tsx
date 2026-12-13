'use client';

import { ADMIN_MAX_PAGE_SIZE, Badge, Button, Notice, PaginationBar } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminConfirmModal } from './AdminConfirmModal';
import { pushAdminToast } from './AdminToastHost';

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

interface UserDossier {
  readonly user: UserRow & {
    readonly emailVerified: boolean;
    readonly accountMode: string;
    readonly ownedWorkspaces: ReadonlyArray<{ id: string; name: string; type: string; createdAt: string }>;
  };
  readonly creditBalance: number;
  readonly ledgerEntries: ReadonlyArray<{
    id: string;
    deltaCredits: number;
    reason: string;
    toolSlug: string | null;
    createdAt: string;
  }>;
  readonly subscriptions: ReadonlyArray<{
    id: string;
    status: string;
    currentPeriodEnd: string | null;
    plan: { code: string; name: string; tier: string };
  }>;
  readonly executions: ReadonlyArray<{
    id: string;
    status: string;
    durationMs: number | null;
    createdAt: string;
    tool: { slug: string; name: string };
  }>;
  readonly activeSessions: ReadonlyArray<{
    id: string;
    ipAddress: string | null;
    userAgent: string | null;
    createdAt: string;
    expiresAt: string;
  }>;
  readonly auditLogs: ReadonlyArray<{
    id: string;
    action: string;
    entityType: string;
    ipAddress: string | null;
    createdAt: string;
  }>;
  readonly notes: ReadonlyArray<{
    id: string;
    note: string;
    createdAt: string;
    author: { email: string; displayName: string };
  }>;
}

export function AdminUsersClient() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED' | 'ADMINS'>('ALL');
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);
  const [confirmUser, setConfirmUser] = useState<UserRow | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [dossier, setDossier] = useState<UserDossier | null>(null);
  const [dossierTab, setDossierTab] = useState<'summary' | 'credits' | 'executions' | 'sessions'>('summary');
  const [dossierLoading, setDossierLoading] = useState(false);
  const [noteInput, setNoteInput] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);

  const load = useCallback(async (searchTerm = query, targetPage = page, targetFilter = filter) => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const qs = new URLSearchParams({
        page: String(targetPage),
        pageSize: String(ADMIN_MAX_PAGE_SIZE),
        filter: targetFilter,
        ...(searchTerm.trim() ? { q: searchTerm.trim() } : {}),
      });
      const [uRes, rRes] = await Promise.all([
        adminFetch<{ users: UserRow[]; total?: number }>(`/admin/users?${qs.toString()}`),
        adminFetch<{ roles: RoleRow[] }>('/admin/roles'),
      ]);
      setUsers(uRes.users);
      setTotalUsers(uRes.total ?? uRes.users.length);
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
  }, [query, page, filter]);

  useEffect(() => {
    void load(query, page, filter);
  }, [load, page, filter]);

  async function openDossier(userId: string) {
    setDossierLoading(true);
    setDossierTab('summary');
    try {
      const data = await adminFetch<UserDossier>(`/admin/users/${userId}/dossier`);
      setDossier(data);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to load user dossier.');
    } finally {
      setDossierLoading(false);
    }
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!dossier || !noteInput.trim()) return;
    setNoteBusy(true);
    try {
      await adminFetch(`/admin/users/${dossier.user.id}/notes`, {
        method: 'POST',
        body: JSON.stringify({ note: noteInput.trim() }),
      });
      setNoteInput('');
      pushAdminToast('success', 'Admin note saved.');
      await openDossier(dossier.user.id);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save note.');
    } finally {
      setNoteBusy(false);
    }
  }

  async function handleRevokeSessions(userId: string) {
    setNoteBusy(true);
    try {
      const res = await adminFetch<{ revokedCount: number }>(`/admin/users/${userId}/revoke-sessions`, {
        method: 'POST',
      });
      pushAdminToast('success', `Revoked ${res.revokedCount} active session(s).`);
      await openDossier(userId);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to revoke sessions.');
    } finally {
      setNoteBusy(false);
    }
  }

  async function toggleStatus(u: UserRow) {
    try {
      await adminFetch(`/admin/users/${u.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      pushAdminToast('success', `${u.email} ${u.isActive ? 'suspended' : 'activated'}.`);
      await load(query);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to update user status.');
    }
  }

  async function setRole(userId: string, roleCode: string) {
    try {
      await adminFetch(`/admin/users/${userId}/role`, {
        method: 'POST',
        body: JSON.stringify({ roleCode: roleCode === 'NONE' ? null : roleCode }),
      });
      pushAdminToast('success', `Role updated to ${roleCode === 'NONE' ? 'Standard User' : roleCode}.`);
      await load(query);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to update role.');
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'ACTIVE', 'SUSPENDED', 'ADMINS'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                setPage(1);
                setFilter(f);
              }}
              className={`cursor-pointer rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                filter === f
                  ? 'bg-[#2563EB] text-white'
                  : 'border border-hairline bg-surface text-ink-muted hover:text-ink-primary'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void load(query, 1, filter);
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
      </div>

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
              users.map((u) => (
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
                    <div className="flex flex-wrap gap-1.5">
                      <Button size="sm" variant="secondary" onClick={() => void openDossier(u.id)} disabled={dossierLoading}>
                        Dossier
                      </Button>
                      <Button size="sm" onClick={() => setConfirmUser(u)}>
                        {u.isActive ? 'Suspend' : 'Activate'}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <PaginationBar
          page={page}
          pageSize={ADMIN_MAX_PAGE_SIZE}
          totalCount={totalUsers}
          loading={loading}
          onPageChange={setPage}
        />
      </div>

      {dossier ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="User dossier"
          className="fixed inset-0 z-[110] flex justify-end bg-black/50 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDossier(null);
          }}
        >
          <div className="flex h-full w-full max-w-xl flex-col border-l border-hairline bg-surface p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-hairline pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-ink-primary">{dossier.user.displayName}</h2>
                  <Badge tone={dossier.user.isActive ? 'teal' : 'signal'}>
                    {dossier.user.isActive ? 'ACTIVE' : 'SUSPENDED'}
                  </Badge>
                </div>
                <div className="font-mono text-xs text-ink-muted">{dossier.user.email}</div>
              </div>
              <button
                type="button"
                onClick={() => setDossier(null)}
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-ink-muted hover:bg-inset"
              >
                âœ•
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5 border-b border-hairline pb-3">
              {([
                ['summary', 'Summary & Notes'],
                ['credits', `Credits (${dossier.creditBalance})`],
                ['executions', `Executions (${dossier.executions.length})`],
                ['sessions', `Sessions (${dossier.activeSessions.length})`],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDossierTab(key)}
                  className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold ${
                    dossierTab === key ? 'bg-[#2563EB] text-white' : 'bg-inset text-ink-muted hover:text-ink-primary'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto py-4 text-xs">
              {dossierTab === 'summary' ? (
                <>
                  <div className="grid grid-cols-2 gap-3 rounded-xl border border-hairline bg-inset p-3">
                    <div>
                      <span className="text-ink-muted">Joined</span>
                      <div className="font-mono font-semibold text-ink-primary">
                        {new Date(dossier.user.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div>
                      <span className="text-ink-muted">Admin Role</span>
                      <div className="font-mono font-semibold text-ink-primary">
                        {dossier.user.adminUser?.role.code ?? 'Standard User'}
                      </div>
                    </div>
                  </div>
                  <form onSubmit={handleAddNote} className="space-y-2">
                    <label className="block font-semibold text-ink-muted" htmlFor="dossier-note">
                      Add Administrative Note
                    </label>
                    <textarea
                      id="dossier-note"
                      rows={2}
                      required
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Internal compliance or support note..."
                      className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-xs outline-none focus:border-[#2563EB]"
                    />
                    <Button size="sm" variant="primary" type="submit" disabled={noteBusy}>
                      {noteBusy ? 'Saving...' : 'Save Note'}
                    </Button>
                  </form>
                  <div className="space-y-2">
                    <div className="font-semibold text-ink-muted">Notes ({dossier.notes.length})</div>
                    {dossier.notes.length === 0 ? (
                      <p className="text-ink-muted">No administrative notes recorded.</p>
                    ) : (
                      dossier.notes.map((n) => (
                        <div key={n.id} className="rounded-lg border border-hairline bg-inset p-2.5">
                          <div className="text-ink-primary">{n.note}</div>
                          <div className="mt-1 font-mono text-[10px] text-ink-muted">
                            {n.author.email} Â· {new Date(n.createdAt).toLocaleString()}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : dossierTab === 'credits' ? (
                <>
                  <div className="rounded-xl border border-hairline bg-inset p-3">
                    <div className="text-ink-muted">Current AI Credit Balance</div>
                    <div className="font-display text-xl font-bold text-ink-primary">{dossier.creditBalance}</div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-semibold text-ink-muted">Subscriptions</div>
                    {dossier.subscriptions.length === 0 ? (
                      <p className="text-ink-muted">Free tier (no paid subscriptions).</p>
                    ) : (
                      dossier.subscriptions.map((s) => (
                        <div key={s.id} className="flex items-center justify-between rounded-lg border border-hairline bg-inset px-3 py-2">
                          <span className="font-semibold">{s.plan.name} ({s.plan.tier})</span>
                          <Badge tone={s.status === 'ACTIVE' ? 'teal' : 'neutral'}>{s.status}</Badge>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <div className="font-semibold text-ink-muted">Recent Credit Ledger</div>
                    {dossier.ledgerEntries.map((l) => (
                      <div key={l.id} className="flex items-center justify-between rounded-lg border border-hairline bg-inset px-3 py-2 font-mono">
                        <span>{l.reason}{l.toolSlug ? ` (${l.toolSlug})` : ''}</span>
                        <span className={l.deltaCredits >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-500'}>
                          {l.deltaCredits >= 0 ? `+${l.deltaCredits}` : l.deltaCredits}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : dossierTab === 'executions' ? (
                <div className="space-y-1.5">
                  {dossier.executions.length === 0 ? (
                    <p className="text-ink-muted">No recorded tool executions.</p>
                  ) : (
                    dossier.executions.map((ex) => (
                      <div key={ex.id} className="flex items-center justify-between rounded-lg border border-hairline bg-inset px-3 py-2">
                        <div>
                          <div className="font-semibold text-ink-primary">{ex.tool.name}</div>
                          <div className="font-mono text-[10px] text-ink-muted">{new Date(ex.createdAt).toLocaleString()}</div>
                        </div>
                        <Badge tone={ex.status === 'COMPLETE' ? 'teal' : 'signal'}>{ex.status}</Badge>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-ink-muted">Active Sessions ({dossier.activeSessions.length})</span>
                    <Button size="sm" onClick={() => void handleRevokeSessions(dossier.user.id)} disabled={noteBusy}>
                      Revoke All Sessions
                    </Button>
                  </div>
                  {dossier.activeSessions.map((s) => (
                    <div key={s.id} className="rounded-lg border border-hairline bg-inset px-3 py-2 font-mono">
                      <div>{s.ipAddress ?? 'Unknown IP'}</div>
                      <div className="truncate text-[10px] text-ink-muted">{s.userAgent ?? 'Unknown UA'}</div>
                    </div>
                  ))}
                  <div className="font-semibold text-ink-muted">Recent Audit Events</div>
                  {dossier.auditLogs.map((a) => (
                    <div key={a.id} className="flex items-center justify-between rounded-lg border border-hairline bg-inset px-3 py-2 font-mono">
                      <span>{a.action}</span>
                      <span className="text-[10px] text-ink-muted">{new Date(a.createdAt).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      <AdminConfirmModal
        open={Boolean(confirmUser)}
        title={confirmUser?.isActive ? `Suspend ${confirmUser.email}?` : `Activate ${confirmUser?.email ?? 'user'}?`}
        description={
          confirmUser?.isActive
            ? 'Suspended users cannot sign in or execute authenticated API requests.'
            : 'This restores access for the selected account.'
        }
        confirmLabel={confirmUser?.isActive ? 'Suspend Account' : 'Activate Account'}
        busy={confirmBusy}
        onCancel={() => setConfirmUser(null)}
        onConfirm={() => {
          if (!confirmUser) return;
          setConfirmBusy(true);
          void toggleStatus(confirmUser).finally(() => {
            setConfirmBusy(false);
            setConfirmUser(null);
          });
        }}
      />
    </div>
  );
}
