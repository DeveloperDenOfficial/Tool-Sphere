'use client';

import { Badge, Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

interface Principal {
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  readonly personalWorkspaceId: string;
}

interface SessionItem {
  readonly id: string;
  readonly ipAddress: string | null;
  readonly userAgent: string | null;
  readonly createdAt: string;
}

export function DashboardClient() {
  const [user, setUser] = useState<Principal | null>(null);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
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

      const sessRes = await fetch(`${API_URL}/auth/sessions`, { credentials: 'include' });
      if (sessRes.ok) {
        const sessData = (await sessRes.json()) as { sessions: SessionItem[] };
        setSessions(sessData.sessions);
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

  async function handleLogout(everywhere: boolean) {
    await fetch(`${API_URL}${everywhere ? '/auth/logout-everywhere' : '/auth/logout'}`, {
      method: 'POST',
      credentials: 'include',
    });
    setUser(null);
    setSessions([]);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Personal Workspace</h1>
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
          Sign in to sync saved items, execution history, and active sessions across devices.
        </Notice>
      ) : null}

      <div className="overflow-x-auto rounded-md border border-hairline bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
              <th className="px-4 py-2.5">Active Session</th>
              <th className="px-4 py-2.5">IP</th>
              <th className="px-4 py-2.5">Created (UTC)</th>
            </tr>
          </thead>
          <tbody>
            {sessions.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-4 py-4 text-ink-muted">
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
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
