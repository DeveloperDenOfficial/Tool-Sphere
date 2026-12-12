'use client';

import { Button, Notice } from '@toolsphere/ui';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? '/api/v1'
    : 'http://localhost:4000/api/v1');

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('Master Admin');
  const [totpCode, setTotpCode] = useState('');
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkBootstrapStatus = React.useCallback(async () => {
    setCheckingStatus(true);
    setStatusError(null);
    try {
      const res = await fetch(`${API_URL}/auth/admin/bootstrap-status`, { credentials: 'include' });
      if (!res.ok) {
        throw new Error(`API returned ${res.status}. Deploy the latest API changes to enable Master Admin setup.`);
      }
      const data = (await res.json()) as { needsBootstrap?: boolean };
      setNeedsBootstrap(Boolean(data.needsBootstrap));
    } catch (err) {
      setNeedsBootstrap(false);
      setStatusError(err instanceof Error ? err.message : 'Unable to reach API to check admin setup status.');
    } finally {
      setCheckingStatus(false);
    }
  }, []);

  useEffect(() => {
    void checkBootstrapStatus();
  }, [checkBootstrapStatus]);

  async function handleBootstrap(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/auth/admin/bootstrap`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password, displayName }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(errBody.message ?? `Master admin setup failed (${res.status})`);
      }
      setNeedsBootstrap(false);
      router.push('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach API.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_URL}/auth/admin/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email,
          password,
          ...(totpCode.trim() ? { totpCode: totpCode.trim() } : {}),
          turnstileToken: 'dev-placeholder',
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(errBody.message ?? `Admin MFA sign-in failed (${res.status})`);
      }
      router.push('/');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach API.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-5">
      <div className="space-y-4 rounded-md border border-hairline bg-surface p-6">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            admin.toolsphere.app
          </div>
          <h1 className="font-display text-2xl font-bold">
            {needsBootstrap ? 'Create Master Admin' : 'Admin Sign In'}
          </h1>
          {needsBootstrap ? (
            <p className="mt-1 text-xs text-ink-muted">
              One-time setup: create the first Super Admin account. This screen will permanently lock once created.
            </p>
          ) : null}
        </div>

        {error ? <Notice tone="error" title="Error">{error}</Notice> : null}
        {statusError ? (
          <Notice
            tone="error"
            title="Bootstrap check failed"
            action={
              <Button size="sm" onClick={() => void checkBootstrapStatus()}>
                Retry
              </Button>
            }
          >
            {statusError}
          </Notice>
        ) : null}

        {checkingStatus ? (
          <div className="py-6 text-center font-mono text-xs text-ink-muted">
            Checking admin status...
          </div>
        ) : needsBootstrap ? (
          <form onSubmit={handleBootstrap} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="bootstrap-name">
                Display Name
              </label>
              <input
                id="bootstrap-name"
                type="text"
                required
                minLength={2}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-signal"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="bootstrap-email">
                Master Admin Email
              </label>
              <input
                id="bootstrap-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-signal"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="bootstrap-password">
                Password (min 10 characters)
              </label>
              <input
                id="bootstrap-password"
                type="password"
                required
                minLength={10}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-signal"
              />
            </div>

            <Button variant="primary" type="submit" disabled={loading} className="w-full">
              {loading ? 'Creating Master Admin...' : 'Create Master Admin & Sign In'}
            </Button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="admin-email">
              Admin Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-signal"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="admin-password">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-signal"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="admin-totp">
              6-Digit TOTP Code (Optional if MFA bypass is enabled)
            </label>
            <input
              id="admin-totp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value)}
              placeholder="000000 (leave blank if bypassed)"
              className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 font-mono text-sm text-ink-primary outline-none focus:border-signal"
            />
          </div>

          <Notice tone="info">
            Issues isolated <code className="font-mono">__Host-ts_admin_session</code> (SameSite=Strict).
          </Notice>

          <Button variant="primary" type="submit" disabled={loading} className="w-full">
            {loading ? 'Verifying MFA...' : 'Verify MFA & Sign In'}
          </Button>
          </form>
        )}
      </div>
    </div>
  );
}
