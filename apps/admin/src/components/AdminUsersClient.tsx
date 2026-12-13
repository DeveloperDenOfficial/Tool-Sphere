'use client';

import { Badge, Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminConfirmModal } from './AdminConfirmModal';
import { pushAdminToast } from './AdminToastHost';

type DossierTab = 'IDENTITY' | 'SECURITY' | 'CREDITS' | 'EXECUTIONS' | 'ACTIVITY';
type RegWindow = '1h' | '24h' | '48h' | '7d' | '30d' | 'ALL';

interface UserRow {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
  readonly emailVerified?: boolean;
  readonly accountMode?: string;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly totpCredential?: { readonly verified: boolean } | null;
  readonly adminUser: { readonly id: string; readonly role: { readonly code: string; readonly name: string } } | null;
  readonly _count?: { readonly sessions: number; readonly ownedWorkspaces: number };
}

interface RoleRow {
  readonly id: string;
  readonly code: string;
  readonly name: string;
}

interface RegistrationStats {
  readonly last1h: number;
  readonly last24h: number;
  readonly last48h: number;
  readonly last7d: number;
  readonly last30d: number;
  readonly totalAll: number;
}

interface UserDossier {
  readonly user: UserRow & {
    readonly emailVerified: boolean;
    readonly accountMode: string;
    readonly totpCredential?: { readonly verified: boolean; readonly createdAt: string } | null;
    readonly ownedWorkspaces: ReadonlyArray<{ id: string; name: string; type: string; createdAt: string }>;
    readonly _count?: { readonly recoveryCodes: number; readonly passkeys: number; readonly oauthAccounts: number };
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
    mfaVerified?: boolean;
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

const REG_WINDOWS: ReadonlyArray<{ key: RegWindow; label: string; accent: string }> = [
  { key: '1h', label: 'Last 1 Hr', accent: 'text-emerald-600 dark:text-emerald-400' },
  { key: '24h', label: 'Last 24 Hrs', accent: 'text-emerald-600 dark:text-emerald-400' },
  { key: '48h', label: 'Last 48 Hrs', accent: 'text-[#0071e7]' },
  { key: '7d', label: 'Last 7 Days', accent: 'text-[#0071e7]' },
  { key: '30d', label: 'Last 30 Days', accent: 'text-[#0071e7]' },
  { key: 'ALL', label: 'All Registered', accent: 'text-[var(--fg)]' },
];

export function AdminUsersClient() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED' | 'ADMINS'>('ALL');
  const [registeredWithin, setRegisteredWithin] = useState<RegWindow>('ALL');
  const [regStats, setRegStats] = useState<RegistrationStats>({
    last1h: 0,
    last24h: 0,
    last48h: 0,
    last7d: 0,
    last30d: 0,
    totalAll: 0,
  });
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);

  const [confirmUser, setConfirmUser] = useState<UserRow | null>(null);
  const [confirmReset2fa, setConfirmReset2fa] = useState<UserRow | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [dossier, setDossier] = useState<UserDossier | null>(null);
  const [dossierTab, setDossierTab] = useState<DossierTab>('IDENTITY');
  const [dossierLoading, setDossierLoading] = useState(false);

  // Identity edit form
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editAccountMode, setEditAccountMode] = useState<'PERSONAL' | 'BUSINESS'>('PERSONAL');
  const [editEmailVerified, setEditEmailVerified] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);

  // Notes & actions
  const [noteInput, setNoteInput] = useState('');
  const [noteBusy, setNoteBusy] = useState(false);

  // Credit adjustment
  const [creditDelta, setCreditDelta] = useState('');
  const [creditReason, setCreditReason] = useState('');
  const [creditBusy, setCreditBusy] = useState(false);

  const load = useCallback(
    async (
      searchTerm = query,
      targetPage = page,
      targetFilter = filter,
      targetSize = pageSize,
      targetWindow = registeredWithin,
    ) => {
      setLoading(true);
      setError(null);
      setUnauth(false);
      try {
        const qs = new URLSearchParams({
          page: String(targetPage),
          pageSize: String(targetSize),
          filter: targetFilter,
          ...(targetWindow !== 'ALL' ? { registeredWithin: targetWindow } : {}),
          ...(searchTerm.trim() ? { q: searchTerm.trim() } : {}),
        });
        const [uRes, rRes] = await Promise.all([
          adminFetch<{
            users: UserRow[];
            total?: number;
            registrationStats?: RegistrationStats;
          }>(`/admin/users?${qs.toString()}`),
          adminFetch<{ roles: RoleRow[] }>('/admin/roles'),
        ]);
        setUsers(uRes.users);
        setTotalUsers(uRes.total ?? uRes.users.length);
        if (uRes.registrationStats) setRegStats(uRes.registrationStats);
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
    },
    [query, page, filter, pageSize, registeredWithin],
  );

  useEffect(() => {
    void load(query, page, filter, pageSize, registeredWithin);
  }, [page, filter, pageSize, registeredWithin]);

  const hydrateForm = (data: UserDossier) => {
    setEditDisplayName(data.user.displayName);
    setEditEmail(data.user.email);
    setEditAccountMode(data.user.accountMode === 'BUSINESS' ? 'BUSINESS' : 'PERSONAL');
    setEditEmailVerified(Boolean(data.user.emailVerified));
  };

  async function openDossier(userId: string, preserveTab?: DossierTab) {
    setDossierLoading(true);
    if (!preserveTab) setDossierTab('IDENTITY');
    try {
      const data = await adminFetch<UserDossier>(`/admin/users/${userId}/dossier`);
      setDossier(data);
      hydrateForm(data);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to load user dossier.');
    } finally {
      setDossierLoading(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!dossier) return;
    setProfileSaving(true);
    try {
      await adminFetch(`/admin/users/${dossier.user.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: editDisplayName.trim(),
          email: editEmail.trim(),
          accountMode: editAccountMode,
          emailVerified: editEmailVerified,
        }),
      });
      pushAdminToast('success', 'User identity updated.');
      await Promise.all([
        openDossier(dossier.user.id, 'IDENTITY'),
        load(query, page, filter, pageSize, registeredWithin),
      ]);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to update user.');
    } finally {
      setProfileSaving(false);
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
      await openDossier(dossier.user.id, 'IDENTITY');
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
      await openDossier(userId, 'SECURITY');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to revoke sessions.');
    } finally {
      setNoteBusy(false);
    }
  }

  async function handleReset2fa(userId: string) {
    setConfirmBusy(true);
    try {
      await adminFetch(`/admin/users/${userId}/reset-2fa`, { method: 'POST' });
      pushAdminToast('success', '2FA credential and recovery codes reset.');
      await Promise.all([
        openDossier(userId, 'SECURITY'),
        load(query, page, filter, pageSize, registeredWithin),
      ]);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to reset 2FA.');
    } finally {
      setConfirmBusy(false);
      setConfirmReset2fa(null);
    }
  }

  async function handleAdjustCredits(e: React.FormEvent) {
    e.preventDefault();
    if (!dossier) return;
    const delta = Number.parseInt(creditDelta, 10);
    if (!Number.isFinite(delta) || delta === 0) {
      pushAdminToast('error', 'Enter a non-zero integer credit adjustment (e.g. 100 or -50).');
      return;
    }
    if (creditReason.trim().length < 3) {
      pushAdminToast('error', 'Provide a reason for the credit adjustment.');
      return;
    }
    setCreditBusy(true);
    try {
      const res = await adminFetch<{ availableBalance: number }>(
        `/admin/users/${dossier.user.id}/credits/adjust`,
        {
          method: 'POST',
          body: JSON.stringify({ deltaCredits: delta, reason: creditReason.trim() }),
        },
      );
      setCreditDelta('');
      setCreditReason('');
      pushAdminToast('success', `Credits updated. New balance: ${res.availableBalance}.`);
      await openDossier(dossier.user.id, 'CREDITS');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Credit adjustment failed.');
    } finally {
      setCreditBusy(false);
    }
  }

  async function toggleStatus(u: UserRow) {
    try {
      await adminFetch(`/admin/users/${u.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      pushAdminToast('success', `${u.email} ${u.isActive ? 'suspended' : 'activated'}.`);
      await load(query, page, filter, pageSize, registeredWithin);
      if (dossier?.user.id === u.id) {
        await openDossier(u.id, dossierTab);
      }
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
      await load(query, page, filter, pageSize, registeredWithin);
      if (dossier?.user.id === userId) {
        await openDossier(userId, dossierTab);
      }
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to update role.');
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalUsers / pageSize));
  const statCount = (key: RegWindow): number => {
    switch (key) {
      case '1h': return regStats.last1h;
      case '24h': return regStats.last24h;
      case '48h': return regStats.last48h;
      case '7d': return regStats.last7d;
      case '30d': return regStats.last30d;
      default: return regStats.totalAll;
    }
  };

  if (unauth) {
    return (
      <Notice
        tone="info"
        title="Sign in required"
        action={
          <Link href="/login">
            <Button size="sm" variant="primary">Sign In</Button>
          </Link>
        }
      >
        Sign in with an admin account to manage users and RBAC roles.
      </Notice>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Header Card (GCS Pearl Card) */}
      <div className="pearl-card p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#0071e7]/12 text-[#0071e7] text-[10px] font-bold uppercase tracking-wider">
            User CRM &amp; Compliance
          </span>
          <h1 className="text-xl font-semibold text-[var(--fg)] tracking-tight mt-1">
            Users &amp; 360° User Dossier
          </h1>
          <p className="text-xs text-[var(--fg-muted)] mt-0.5">
            Search, filter by signup window, edit profiles, manage 2FA/sessions, and adjust AI credits with audit logging.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void load(query, 1, filter, pageSize, registeredWithin);
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <select
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value as 'ALL' | 'ACTIVE' | 'SUSPENDED' | 'ADMINS');
              setPage(1);
            }}
            className="h-9 px-3 rounded-lg glass-inset-panel text-xs font-semibold text-[var(--fg)]"
          >
            <option value="ALL">All Accounts</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="SUSPENDED">SUSPENDED</option>
            <option value="ADMINS">ADMINS ONLY</option>
          </select>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Email or display name..."
            className="h-9 w-56 px-3 rounded-lg glass-inset-panel text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
          />
          <button
            type="submit"
            className="h-9 px-4 btn-sovereign text-xs font-semibold text-white"
          >
            Search
          </button>
        </form>
      </div>

      {/* Registration Time-Window KPI Strip (6 clickable cards) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {REG_WINDOWS.map((card) => {
          const active = registeredWithin === card.key;
          const count = statCount(card.key);
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => {
                setRegisteredWithin(card.key);
                setPage(1);
              }}
              className={`pearl-card p-3.5 text-left transition-all cursor-pointer ${
                active
                  ? 'ring-2 ring-[#0071e7] bg-[#0071e7]/8'
                  : 'hover:ring-1 hover:ring-[#0071e7]/40'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[11px] font-semibold text-[var(--fg-muted)]">
                  {card.label}
                </span>
                {active ? <span className="w-2 h-2 rounded-full bg-[#0071e7]" /> : null}
              </div>
              <div className={`text-xl font-bold font-mono tabular-nums mt-1 ${card.accent}`}>
                {card.key === 'ALL' ? count.toLocaleString() : `+${count.toLocaleString()}`}
              </div>
            </button>
          );
        })}
      </div>

      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      {/* Sapphire Liquid Glass Table */}
      <div className="pearl-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="glass-table w-full text-left border-collapse text-xs">
            <thead>
              <tr className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)] border-b border-[var(--border)]">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-3">Mode / Workspaces</th>
                <th className="py-3 px-3">2FA / Sessions</th>
                <th className="py-3 px-3">Admin Role</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[var(--fg-muted)] font-mono">
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[var(--fg-muted)]">
                    No users match the selected filters.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#0071e7]/5 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-[var(--fg)]">{u.displayName}</div>
                      <div className="text-[11px] font-mono text-[var(--fg-muted)] flex items-center gap-1.5">
                        <span>{u.email}</span>
                        {u.emailVerified ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">✓</span>
                        ) : null}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-[var(--fg-muted)]">
                      <div>{u.accountMode ?? 'PERSONAL'}</div>
                      <div>{u._count?.ownedWorkspaces ?? 0} workspace(s)</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          u.totpCredential?.verified
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'glass-inset-panel text-[var(--fg-muted)]'
                        }`}
                      >
                        2FA: {u.totpCredential?.verified ? 'ON' : 'OFF'}
                      </span>
                      <span className="ml-2 text-[var(--fg-muted)]">
                        {u._count?.sessions ?? 0} sess
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={u.adminUser?.role.code ?? 'NONE'}
                        onChange={(e) => void setRole(u.id, e.target.value)}
                        className="rounded-lg glass-inset-panel px-2 py-1 font-mono text-[11px] text-[var(--fg)]"
                      >
                        <option value="NONE">User (No Admin)</option>
                        {roles.map((r) => (
                          <option key={r.id} value={r.code}>
                            {r.code}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          u.isActive
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {u.isActive ? 'ACTIVE' : 'SUSPENDED'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => void openDossier(u.id)}
                        disabled={dossierLoading}
                        className="rounded-full bg-[#0071e7] px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 cursor-pointer"
                      >
                        360° Dossier
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmUser(u)}
                        className={`rounded-full px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
                          u.isActive
                            ? 'bg-rose-500/12 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20'
                            : 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20'
                        }`}
                      >
                        {u.isActive ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Footer (GCS style with page size selector) */}
      <div className="pearl-card px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-3 text-[var(--fg-muted)]">
          <span>
            Showing{' '}
            <strong className="text-[var(--fg)] font-mono">
              {totalUsers === 0 ? 0 : (page - 1) * pageSize + 1}–
              {Math.min(page * pageSize, totalUsers)}
            </strong>{' '}
            of <strong className="text-[var(--fg)] font-mono">{totalUsers.toLocaleString()}</strong> users
          </span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="h-8 px-2 rounded-lg glass-inset-panel text-xs font-semibold text-[var(--fg)]"
          >
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-3 py-1.5 rounded-full glass-inset-panel font-semibold disabled:opacity-40 cursor-pointer"
          >
            ← Prev
          </button>
          <span className="px-2.5 py-1 font-mono font-semibold text-[var(--fg)]">
            Page {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="px-3 py-1.5 rounded-full glass-inset-panel font-semibold disabled:opacity-40 cursor-pointer"
          >
            Next →
          </button>
        </div>
      </div>

      {/* Complete 360° User Dossier Modal (5 tabs matching GCS) */}
      {dossier ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`User dossier for ${dossier.user.email}`}
          className="fixed inset-0 z-[110] grid place-items-center bg-slate-950/60 backdrop-blur-sm overflow-y-auto p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDossier(null);
          }}
        >
          <div className="w-full max-w-4xl max-h-[90vh] flex flex-col pearl-card overflow-hidden shadow-2xl">
            {/* Modal Header */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] px-6 py-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#0071e7]">
                  Complete 360° User Dossier &amp; Parameter Editor
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <h2 className="text-lg font-bold text-[var(--fg)]">{dossier.user.displayName}</h2>
                  <Badge tone={dossier.user.isActive ? 'teal' : 'signal'}>
                    {dossier.user.isActive ? 'ACTIVE' : 'SUSPENDED'}
                  </Badge>
                </div>
                <div className="font-mono text-xs text-[var(--fg-muted)]">{dossier.user.email}</div>
              </div>
              <button
                type="button"
                onClick={() => setDossier(null)}
                aria-label="Close dossier"
                className="grid h-8 w-8 cursor-pointer place-items-center rounded-full glass-inset-panel text-[var(--fg-muted)] hover:text-[var(--fg)]"
              >
                ✕
              </button>
            </div>

            {/* 5 GCS Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-[var(--border)] px-6 py-3">
              {([
                ['IDENTITY', 'Identity & Notes'],
                ['SECURITY', `Security (${dossier.activeSessions.length})`],
                ['CREDITS', `Credits (${dossier.creditBalance})`],
                ['EXECUTIONS', `Executions (${dossier.executions.length})`],
                ['ACTIVITY', `Audit Logs (${dossier.auditLogs.length})`],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setDossierTab(key)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    dossierTab === key
                      ? 'bg-[#0071e7] text-white'
                      : 'glass-inset-panel text-[var(--fg-muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-xs">
              {dossierTab === 'IDENTITY' ? (
                <>
                  <form onSubmit={(e) => void handleSaveProfile(e)} className="glass-inset-panel p-4 space-y-3">
                    <div className="font-bold text-[var(--fg)]">Account Parameters</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--fg-muted)]">Display Name</span>
                        <input
                          required
                          value={editDisplayName}
                          onChange={(e) => setEditDisplayName(e.target.value)}
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--fg)]"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--fg-muted)]">Email Address</span>
                        <input
                          required
                          type="email"
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--fg)] font-mono"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-[11px] text-[var(--fg-muted)]">Account Mode</span>
                        <select
                          value={editAccountMode}
                          onChange={(e) => setEditAccountMode(e.target.value as 'PERSONAL' | 'BUSINESS')}
                          className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--fg)]"
                        >
                          <option value="PERSONAL">PERSONAL</option>
                          <option value="BUSINESS">BUSINESS</option>
                        </select>
                      </label>
                      <label className="flex items-center gap-2 pt-5">
                        <input
                          type="checkbox"
                          checked={editEmailVerified}
                          onChange={(e) => setEditEmailVerified(e.target.checked)}
                          className="accent-[#0071e7]"
                        />
                        <span className="text-[var(--fg)] font-semibold">Email Verified</span>
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="font-mono text-[11px] text-[var(--fg-muted)]">
                        Joined {new Date(dossier.user.createdAt).toLocaleString()} · Role:{' '}
                        {dossier.user.adminUser?.role.code ?? 'Standard User'}
                      </span>
                      <button
                        type="submit"
                        disabled={profileSaving}
                        className="btn-sovereign px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        {profileSaving ? 'Saving...' : 'Save Changes'}
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2">
                    <div className="font-bold text-[var(--fg)]">Owned Workspaces ({dossier.user.ownedWorkspaces.length})</div>
                    {dossier.user.ownedWorkspaces.length === 0 ? (
                      <p className="text-[var(--fg-muted)]">No workspaces owned.</p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {dossier.user.ownedWorkspaces.map((w) => (
                          <div key={w.id} className="glass-inset-panel px-3 py-2 flex items-center justify-between">
                            <span className="font-semibold text-[var(--fg)]">{w.name}</span>
                            <span className="font-mono text-[10px] text-[var(--fg-muted)]">{w.type}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <form onSubmit={(e) => void handleAddNote(e)} className="space-y-2">
                    <label className="block font-bold text-[var(--fg)]" htmlFor="dossier-note">
                      Internal Administrative Note
                    </label>
                    <textarea
                      id="dossier-note"
                      rows={2}
                      required
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Compliance, billing, or support context..."
                      className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
                    />
                    <Button size="sm" variant="primary" type="submit" disabled={noteBusy}>
                      {noteBusy ? 'Saving...' : 'Save Note'}
                    </Button>
                  </form>

                  <div className="space-y-2">
                    <div className="font-bold text-[var(--fg)]">Notes ({dossier.notes.length})</div>
                    {dossier.notes.length === 0 ? (
                      <p className="text-[var(--fg-muted)]">No administrative notes recorded.</p>
                    ) : (
                      dossier.notes.map((n) => (
                        <div key={n.id} className="glass-inset-panel p-3">
                          <div className="text-[var(--fg)]">{n.note}</div>
                          <div className="mt-1 font-mono text-[10px] text-[var(--fg-muted)]">
                            {n.author.email} · {new Date(n.createdAt).toLocaleString()}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : dossierTab === 'SECURITY' ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="glass-inset-panel p-3.5">
                      <div className="text-[var(--fg-muted)]">2FA / TOTP</div>
                      <div className="text-base font-bold font-mono text-[var(--fg)] mt-0.5">
                        {dossier.user.totpCredential?.verified ? 'ENABLED' : 'NOT SET'}
                      </div>
                    </div>
                    <div className="glass-inset-panel p-3.5">
                      <div className="text-[var(--fg-muted)]">Passkeys / Recovery</div>
                      <div className="text-base font-bold font-mono text-[var(--fg)] mt-0.5">
                        {dossier.user._count?.passkeys ?? 0} / {dossier.user._count?.recoveryCodes ?? 0}
                      </div>
                    </div>
                    <div className="glass-inset-panel p-3.5">
                      <div className="text-[var(--fg-muted)]">OAuth Links</div>
                      <div className="text-base font-bold font-mono text-[var(--fg)] mt-0.5">
                        {dossier.user._count?.oauthAccounts ?? 0}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void handleRevokeSessions(dossier.user.id)}
                      disabled={noteBusy}
                      className="rounded-full bg-amber-500/15 px-4 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                    >
                      Revoke All Active Sessions
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset2fa(dossier.user)}
                      className="rounded-full bg-rose-500/15 px-4 py-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/25 cursor-pointer"
                    >
                      Reset 2FA &amp; Recovery Codes
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="font-bold text-[var(--fg)]">Active Sessions ({dossier.activeSessions.length})</div>
                    {dossier.activeSessions.length === 0 ? (
                      <p className="text-[var(--fg-muted)]">No active sessions.</p>
                    ) : (
                      dossier.activeSessions.map((s) => (
                        <div key={s.id} className="glass-inset-panel px-3 py-2.5 font-mono">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--fg)]">{s.ipAddress ?? 'Unknown IP'}</span>
                            <span className="text-[10px] text-[var(--fg-muted)]">
                              Expires {new Date(s.expiresAt).toLocaleString()}
                            </span>
                          </div>
                          <div className="truncate text-[10px] text-[var(--fg-muted)] mt-0.5">
                            {s.userAgent ?? 'Unknown User-Agent'}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : dossierTab === 'CREDITS' ? (
                <div className="space-y-4">
                  <div className="glass-inset-panel p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[var(--fg-muted)]">Total AI Credit Balance</div>
                      <div className="font-display text-2xl font-bold font-mono text-[var(--fg)]">
                        {dossier.creditBalance.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  <form onSubmit={(e) => void handleAdjustCredits(e)} className="glass-inset-panel p-4 space-y-3">
                    <div className="font-bold text-[var(--fg)]">Manual Credit Adjustment (Ledger-Recorded)</div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        required
                        type="number"
                        step="1"
                        value={creditDelta}
                        onChange={(e) => setCreditDelta(e.target.value)}
                        placeholder="+100 or -50"
                        className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-mono text-[var(--fg)]"
                      />
                      <input
                        required
                        value={creditReason}
                        onChange={(e) => setCreditReason(e.target.value)}
                        placeholder="Mandatory reason (e.g. Support refund)"
                        className="sm:col-span-2 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--fg)]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={creditBusy}
                      className="btn-sovereign px-4 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      {creditBusy ? 'Applying...' : 'Apply Adjustment'}
                    </button>
                  </form>

                  <div className="space-y-1.5">
                    <div className="font-bold text-[var(--fg)]">Subscriptions</div>
                    {dossier.subscriptions.length === 0 ? (
                      <p className="text-[var(--fg-muted)]">Free tier (no paid subscriptions).</p>
                    ) : (
                      dossier.subscriptions.map((s) => (
                        <div key={s.id} className="glass-inset-panel flex items-center justify-between px-3 py-2">
                          <span className="font-semibold text-[var(--fg)]">
                            {s.plan.name} ({s.plan.tier})
                          </span>
                          <Badge tone={s.status === 'ACTIVE' ? 'teal' : 'neutral'}>{s.status}</Badge>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <div className="font-bold text-[var(--fg)]">Recent Credit Ledger</div>
                    {dossier.ledgerEntries.length === 0 ? (
                      <p className="text-[var(--fg-muted)]">No ledger entries yet.</p>
                    ) : (
                      dossier.ledgerEntries.map((l) => (
                        <div key={l.id} className="glass-inset-panel flex items-center justify-between px-3 py-2 font-mono">
                          <span>
                            {l.reason}
                            {l.toolSlug ? ` (${l.toolSlug})` : ''}
                          </span>
                          <span className={l.deltaCredits >= 0 ? 'text-emerald-600 dark:text-emerald-400 font-bold' : 'text-rose-500 font-bold'}>
                            {l.deltaCredits >= 0 ? `+${l.deltaCredits}` : l.deltaCredits}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : dossierTab === 'EXECUTIONS' ? (
                <div className="space-y-1.5">
                  {dossier.executions.length === 0 ? (
                    <p className="text-[var(--fg-muted)]">No recorded tool executions.</p>
                  ) : (
                    dossier.executions.map((ex) => (
                      <div key={ex.id} className="glass-inset-panel flex items-center justify-between px-3 py-2">
                        <div>
                          <div className="font-semibold text-[var(--fg)]">{ex.tool.name}</div>
                          <div className="font-mono text-[10px] text-[var(--fg-muted)]">
                            {new Date(ex.createdAt).toLocaleString()}
                            {ex.durationMs !== null ? ` · ${ex.durationMs}ms` : ''}
                          </div>
                        </div>
                        <Badge tone={ex.status === 'COMPLETE' ? 'teal' : 'signal'}>{ex.status}</Badge>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {dossier.auditLogs.length === 0 ? (
                    <p className="text-[var(--fg-muted)]">No audit events recorded for this user.</p>
                  ) : (
                    dossier.auditLogs.map((a) => (
                      <div key={a.id} className="glass-inset-panel flex items-center justify-between px-3 py-2 font-mono">
                        <div>
                          <div className="font-semibold text-[var(--fg)]">{a.action}</div>
                          <div className="text-[10px] text-[var(--fg-muted)]">
                            {a.entityType} · {a.ipAddress ?? '—'}
                          </div>
                        </div>
                        <span className="text-[10px] text-[var(--fg-muted)]">
                          {new Date(a.createdAt).toLocaleString()}
                        </span>
                      </div>
                    ))
                  )}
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

      <AdminConfirmModal
        open={Boolean(confirmReset2fa)}
        title={`Reset 2FA for ${confirmReset2fa?.email ?? 'user'}?`}
        description="This permanently deletes their TOTP credential and recovery codes so they can re-enroll."
        confirmLabel="Reset 2FA"
        busy={confirmBusy}
        onCancel={() => setConfirmReset2fa(null)}
        onConfirm={() => {
          if (!confirmReset2fa) return;
          void handleReset2fa(confirmReset2fa.id);
        }}
      />
    </div>
  );
}
