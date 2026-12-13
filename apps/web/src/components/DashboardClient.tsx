'use client';

import { Badge, Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { useI18n } from './SiteShell';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? '/api/v1'
    : 'http://localhost:4000/api/v1');

interface Principal {
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  readonly personalWorkspaceId: string;
}

interface SessionItem {
  readonly id: string;
  readonly ipAddress: string | null;
  readonly createdAt: string;
}

interface ExecutionItem {
  readonly id: string;
  readonly status: string;
  readonly createdAt: string;
  readonly tool: { readonly slug: string; readonly name: string; readonly executionMethod: string };
}

interface SavedItemRow {
  readonly id: string;
  readonly title: string;
  readonly createdAt: string;
  readonly tool: { readonly slug: string; readonly name: string };
}

interface WorkspaceRow {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly role: string;
  readonly memberCount: number;
}

interface ApiKeyRow {
  readonly id: string;
  readonly name: string;
  readonly keyPrefix: string;
  readonly createdAt: string;
}

interface EntitlementSnapshot {
  readonly planTier: string;
  readonly pdfMaxBytes: number;
  readonly imageMaxBytes: number;
  readonly dailyServerRunsRemaining: number;
}

interface SupportTicketRow {
  readonly id: string;
  readonly subject: string;
  readonly status: string;
  readonly message: string;
  readonly createdAt: string;
  readonly messages?: ReadonlyArray<{ id: string; senderRole: string; body: string; createdAt: string }>;
}

export function DashboardClient() {
  const [user, setUser] = useState<Principal | null>(null);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [executions, setExecutions] = useState<ExecutionItem[]>([]);
  const [savedItems, setSavedItems] = useState<SavedItemRow[]>([]);
  const [workspaces, setWorkspaces] = useState<WorkspaceRow[]>([]);
  const { t } = useI18n();
  const [apiKeys, setApiKeys] = useState<ApiKeyRow[]>([]);
  const [entitlement, setEntitlement] = useState<EntitlementSnapshot | null>(null);
  const [tickets, setTickets] = useState<SupportTicketRow[]>([]);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [newTeamName, setNewTeamName] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadAccount() {
    setLoading(true);
    try {
      const meRes = await fetch(`${API_URL}/auth/me`, { credentials: 'include' });
      if (!meRes.ok) {
        setUser(null);
        return;
      }
      const meData = (await meRes.json()) as { user: Principal };
      setUser(meData.user);

      const [sessRes, execRes, savedRes, wsRes, keyRes, entRes, ticketRes] = await Promise.all([
        fetch(`${API_URL}/auth/sessions`, { credentials: 'include' }),
        fetch(`${API_URL}/workspace/executions`, { credentials: 'include' }),
        fetch(`${API_URL}/workspace/saved-items`, { credentials: 'include' }),
        fetch(`${API_URL}/workspace/list`, { credentials: 'include' }),
        fetch(`${API_URL}/developer/keys`, { credentials: 'include' }),
        fetch(`${API_URL}/workspace/entitlement`, { credentials: 'include' }).catch(() => null),
        fetch(`${API_URL}/workspace/support/tickets`, { credentials: 'include' }).catch(() => null),
      ]);

      if (sessRes.ok) setSessions(((await sessRes.json()) as { sessions: SessionItem[] }).sessions);
      if (execRes.ok) setExecutions(((await execRes.json()) as { executions: ExecutionItem[] }).executions);
      if (savedRes.ok) setSavedItems(((await savedRes.json()) as { items: SavedItemRow[] }).items);
      if (wsRes.ok) setWorkspaces(((await wsRes.json()) as { workspaces: WorkspaceRow[] }).workspaces);
      if (keyRes.ok) setApiKeys(((await keyRes.json()) as { keys: ApiKeyRow[] }).keys);
      if (entRes?.ok) {
        const data = (await entRes.json()) as { entitlement?: EntitlementSnapshot | null };
        setEntitlement(data.entitlement ?? null);
      }
      if (ticketRes?.ok) {
        setTickets(((await ticketRes.json()) as { tickets?: SupportTicketRow[] }).tickets ?? []);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAccount();
  }, []);

  async function handleCreateTeam(e: React.FormEvent) {
    e.preventDefault();
    if (!newTeamName.trim()) return;
    const res = await fetch(`${API_URL}/workspace/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ name: newTeamName }),
    });
    if (res.ok) {
      setNewTeamName('');
      await loadAccount();
    }
  }

  async function handleLogout(everywhere: boolean) {
    await fetch(`${API_URL}${everywhere ? '/auth/logout-everywhere' : '/auth/logout'}`, {
      method: 'POST',
      credentials: 'include',
    });
    setUser(null);
    setSessions([]);
    setExecutions([]);
    setSavedItems([]);
    setWorkspaces([]);
    setApiKeys([]);
    window.dispatchEvent(new Event('ts-auth-changed'));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">{t('dashboard.title', 'Workspace')}</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {user ? `${user.displayName} (${user.email})` : 'Free Plan · 25 MB PDF / 15 MB Image caps'}
          </p>
        </div>
        <div className="flex gap-2">
          {user ? (
            <>
              <Button size="sm" onClick={() => void handleLogout(false)}>
                Sign Out
              </Button>
              <Button size="sm" variant="secondary" onClick={() => void handleLogout(true)}>
                Log Out Everywhere
              </Button>
            </>
          ) : (
            <Link href="/auth">
              <Button variant="primary" size="sm">
                Sign In
              </Button>
            </Link>
          )}
        </div>
      </div>

      {!loading && !user ? (
        <Notice
          tone="info"
          action={
            <Link href="/auth">
              <Button size="sm" variant="primary">
                Sign In / Register
              </Button>
            </Link>
          }
        >
          Sign in to sync saved items, execution history, team workspaces, API keys, and support tickets.
        </Notice>
      ) : null}

      {user ? (
      <>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-lg border border-hairline bg-surface">
          <div className="flex items-center justify-between border-b border-hairline px-4 py-2.5">
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Workspaces</span>
            {user ? (
              <form onSubmit={handleCreateTeam} className="flex gap-2">
                <input
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="New team name"
                  className="rounded-sm border border-hairline bg-inset px-2.5 py-1 text-xs text-ink-primary outline-none"
                />
                <Button size="sm" type="submit" variant="primary">
                  Create
                </Button>
              </form>
            ) : null}
          </div>
          <table className="w-full border-collapse text-left text-sm">
            <tbody>
              {workspaces.length === 0 ? (
                <tr>
                  <td className="px-4 py-4 text-ink-muted">{loading ? 'Loading...' : 'Personal workspace active.'}</td>
                </tr>
              ) : (
                workspaces.map((ws) => (
                  <tr key={ws.id} className="border-b border-hairline last:border-none">
                    <td className="px-4 py-2.5 font-medium">{ws.name}</td>
                    <td className="px-4 py-2.5"><Badge tone="teal">{ws.type}</Badge></td>
                    <td className="px-4 py-2.5 font-mono text-xs text-ink-muted">{ws.role} · {ws.memberCount}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto rounded-lg border border-hairline bg-surface">
          <div className="border-b border-hairline px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Developer API Keys
          </div>
          <table className="w-full border-collapse text-left text-sm">
            <tbody>
              {apiKeys.length === 0 ? (
                <tr>
                  <td className="px-4 py-4 text-ink-muted">{loading ? 'Loading...' : 'No active API keys.'}</td>
                </tr>
              ) : (
                apiKeys.map((k) => (
                  <tr key={k.id} className="border-b border-hairline last:border-none">
                    <td className="px-4 py-2.5 font-medium">{k.name}</td>
                    <td className="px-4 py-2.5 font-mono text-xs">{k.keyPrefix}…</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-lg border border-hairline bg-surface">
          <div className="border-b border-hairline px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Recent Executions
          </div>
          <table className="w-full border-collapse text-left text-sm">
            <tbody>
              {executions.length === 0 ? (
                <tr>
                  <td className="px-4 py-4 text-ink-muted">
                    {loading ? 'Loading...' : 'No recorded runs yet.'}
                  </td>
                </tr>
              ) : (
                executions.map((ex) => (
                  <tr key={ex.id} className="border-b border-hairline last:border-none">
                    <td className="px-4 py-2.5 font-medium">
                      <Link href={`/tools/${ex.tool.slug}`} className="hover:text-signal-text">
                        {ex.tool.name}
                      </Link>
                    </td>
                    <td className="px-4 py-2.5">
                      <Badge tone="teal">{ex.status}</Badge>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs text-ink-muted">{ex.createdAt}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto rounded-lg border border-hairline bg-surface">
          <div className="border-b border-hairline px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-ink-muted">
            Saved Items
          </div>
          <table className="w-full border-collapse text-left text-sm">
            <tbody>
              {savedItems.length === 0 ? (
                <tr>
                  <td className="px-4 py-4 text-ink-muted">
                    {loading ? 'Loading...' : 'No saved items yet.'}
                  </td>
                </tr>
              ) : (
                savedItems.map((item) => (
                  <tr key={item.id} className="border-b border-hairline last:border-none">
                    <td className="px-4 py-2.5 font-medium">{item.title}</td>
                    <td className="px-4 py-2.5 text-xs text-ink-muted">
                      <Link href={`/tools/${item.tool.slug}`} className="hover:text-signal-text">
                        {item.tool.name}
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-hairline bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
              <th className="px-4 py-2.5">Active Session</th>
              <th className="px-4 py-2.5">IP</th>
              <th className="px-4 py-2.5">Created (UTC)</th>
              <th className="px-4 py-2.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {sessions.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-4 text-ink-muted">
                  {loading ? 'Checking session...' : 'No active authenticated sessions.'}
                </td>
              </tr>
            ) : (
              sessions.map((s) => (
                <tr key={s.id} className="border-b border-hairline last:border-none">
                  <td className="px-4 py-3 font-mono text-xs">{s.id}</td>
                  <td className="px-4 py-3 font-mono text-xs">
                    <Badge tone="teal">{s.ipAddress ?? 'unknown'}</Badge>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{s.createdAt}</td>
                  <td className="px-4 py-3 text-right">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={async () => {
                        await fetch(`${API_URL}/auth/sessions/${s.id}`, {
                          method: 'DELETE',
                          credentials: 'include',
                        });
                        setSessions((prev) => prev.filter((item) => item.id !== s.id));
                      }}
                    >
                      Revoke
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <section className="space-y-4 rounded-lg border border-hairline bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-sm font-bold text-ink-primary">Plan &amp; Runtime Limits</h2>
            {entitlement ? (
              <p className="mt-0.5 text-xs text-ink-muted">
                PDF limit: {Math.round(entitlement.pdfMaxBytes / (1024 * 1024))} MB · Image limit: {Math.round(entitlement.imageMaxBytes / (1024 * 1024))} MB · {entitlement.dailyServerRunsRemaining} daily server runs remaining
              </p>
            ) : (
              <p className="mt-0.5 text-xs text-ink-muted">Active workspace entitlement details.</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {entitlement ? <Badge tone={entitlement.planTier === 'PRO' ? 'teal' : 'neutral'}>{entitlement.planTier}</Badge> : null}
            <Link href="/pricing">
              <Button size="sm" variant="secondary">Manage Plan</Button>
            </Link>
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-lg border border-hairline bg-surface p-4">
        <h2 className="font-display text-sm font-bold text-ink-primary">Support Tickets ({tickets.length})</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!ticketSubject.trim() || !ticketMessage.trim()) return;
            const res = await fetch(`${API_URL}/workspace/support/tickets`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({ subject: ticketSubject.trim(), message: ticketMessage.trim() }),
            });
            if (res.ok) {
              setTicketSubject('');
              setTicketMessage('');
              await loadAccount();
            }
          }}
          className="space-y-2 text-xs"
        >
          <input
            type="text"
            required
            minLength={3}
            value={ticketSubject}
            onChange={(e) => setTicketSubject(e.target.value)}
            placeholder="Ticket subject..."
            className="w-full rounded-md border border-hairline bg-inset px-3 py-1.5 text-xs"
          />
          <textarea
            rows={2}
            required
            minLength={5}
            value={ticketMessage}
            onChange={(e) => setTicketMessage(e.target.value)}
            placeholder="Describe your issue or question..."
            className="w-full rounded-md border border-hairline bg-inset px-3 py-1.5 text-xs"
          />
          <Button size="sm" variant="primary" type="submit">Submit Support Ticket</Button>
        </form>

        {tickets.length > 0 ? (
          <div className="space-y-3 text-xs">
            {tickets.map((t) => (
              <div key={t.id} className="space-y-2 rounded-lg border border-hairline bg-inset p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink-primary">{t.subject}</span>
                  <Badge tone={t.status === 'OPEN' ? 'signal' : 'teal'}>{t.status}</Badge>
                </div>
                <div className="space-y-1.5">
                  {(t.messages ?? []).map((m) => (
                    <div
                      key={m.id}
                      className={`rounded-md border px-2.5 py-1.5 ${
                        m.senderRole === 'ADMIN' ? 'border-[#0071e7]/30 bg-[#0071e7]/5' : 'border-hairline bg-surface'
                      }`}
                    >
                      <span className="font-mono text-[10px] uppercase text-ink-muted">{m.senderRole}: </span>
                      <span>{m.body}</span>
                    </div>
                  ))}
                </div>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const reply = (replyDrafts[t.id] ?? '').trim();
                    if (!reply) return;
                    const res = await fetch(`${API_URL}/workspace/support/tickets/${t.id}/reply`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      credentials: 'include',
                      body: JSON.stringify({ body: reply }),
                    });
                    if (res.ok) {
                      setReplyDrafts((prev) => ({ ...prev, [t.id]: '' }));
                      await loadAccount();
                    }
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={replyDrafts[t.id] ?? ''}
                    onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                    placeholder="Reply to thread..."
                    className="min-w-0 flex-1 rounded-md border border-hairline bg-surface px-2.5 py-1 text-xs"
                  />
                  <Button size="sm" variant="secondary" type="submit">Reply</Button>
                </form>
              </div>
            ))}
          </div>
        ) : null}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-hairline bg-surface p-4">
        <div>
          <h2 className="font-display text-sm font-bold text-ink-primary">Privacy &amp; Account Controls</h2>
          <p className="text-xs text-ink-muted">
            Download a JSON copy of your account data or permanently delete your account.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              const res = await fetch(`${API_URL}/auth/export`, { credentials: 'include' });
              if (!res.ok) return;
              const data = await res.json();
              const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'toolsphere-account-export.json';
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            Export Data (JSON)
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              if (!window.confirm('Permanently delete your Tool Sphere account and saved items? This cannot be undone.')) {
                return;
              }
              const res = await fetch(`${API_URL}/auth/account`, {
                method: 'DELETE',
                credentials: 'include',
              });
              if (res.ok) {
                window.dispatchEvent(new Event('ts-auth-changed'));
                window.location.href = '/';
              }
            }}
          >
            Delete Account
          </Button>
        </div>
      </div>
      </>
      ) : null}
    </div>
  );
}
