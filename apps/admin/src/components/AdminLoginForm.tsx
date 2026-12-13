'use client';

import { Button, Notice, TurnstileWidget } from '@toolsphere/ui';
import { useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useState } from 'react';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? '/api/v1'
    : 'http://localhost:4000/api/v1');

interface ApiErrorPayload {
  message?: string | string[];
  requestId?: string;
}

function formatApiError(payload: ApiErrorPayload, fallback: string): string {
  const msg = Array.isArray(payload.message) ? payload.message.join(', ') : payload.message;
  const base = msg || fallback;
  return payload.requestId ? `${base} (ref: ${payload.requestId.slice(0, 8)})` : base;
}

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('Master Admin');
  const [bootstrapSecret, setBootstrapSecret] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [adminMfaBypass, setAdminMfaBypass] = useState(false);
  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string | null>(
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || null,
  );
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileMisconfigured, setTurnstileMisconfigured] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const checkBootstrapStatus = useCallback(async () => {
    setCheckingStatus(true);
    setStatusError(null);
    try {
      const [statusRes, configRes] = await Promise.all([
        fetch(`${API_URL}/auth/admin/bootstrap-status`, { credentials: 'include' }),
        fetch(`${API_URL}/auth/config`, { credentials: 'include' }).catch(() => null),
      ]);
      if (!statusRes.ok) {
        const body = (await statusRes.json().catch(() => ({}))) as ApiErrorPayload;
        throw new Error(formatApiError(body, `API returned ${statusRes.status}.`));
      }
      const data = (await statusRes.json()) as { needsBootstrap?: boolean };
      setNeedsBootstrap(Boolean(data.needsBootstrap));
      if (configRes?.ok) {
        const cfg = (await configRes.json()) as {
          adminMfaBypass?: boolean;
          turnstileRequired?: boolean;
          turnstileEnabled?: boolean;
          turnstileSiteKey?: string | null;
        };
        setAdminMfaBypass(Boolean(cfg.adminMfaBypass));
        const resolvedSiteKey =
          cfg.turnstileSiteKey?.trim() ||
          process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ||
          null;
        if (cfg.turnstileRequired && resolvedSiteKey) {
          setTurnstileSiteKey(resolvedSiteKey);
          setTurnstileMisconfigured(false);
        } else if (cfg.turnstileRequired && !resolvedSiteKey) {
          setTurnstileSiteKey(null);
          setTurnstileMisconfigured(true);
        } else {
          setTurnstileMisconfigured(false);
        }
      }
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
        body: JSON.stringify({ email, password, displayName, bootstrapSecret }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as ApiErrorPayload;
        throw new Error(formatApiError(errBody, `Master admin setup failed (${res.status})`));
      }
      const data = (await res.json().catch(() => ({}))) as { mfaSetupRequired?: boolean };
      setNeedsBootstrap(false);
      router.push(data.mfaSetupRequired ? '/profile' : '/');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach API.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (turnstileSiteKey && !turnstileToken) {
      setError('Please complete the bot verification challenge.');
      return;
    }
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
          ...(!useRecovery && totpCode.trim() ? { totpCode: totpCode.trim() } : {}),
          ...(useRecovery && recoveryCode.trim() ? { recoveryCode: recoveryCode.trim() } : {}),
          ...(turnstileToken ? { turnstileToken } : {}),
        }),
      });
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as ApiErrorPayload;
        throw new Error(formatApiError(errBody, `Admin sign-in failed (${res.status})`));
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
            Tool Sphere Admin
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
                Password (min 12 characters)
              </label>
              <input
                id="bootstrap-password"
                type="password"
                required
                minLength={12}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-signal"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="bootstrap-secret">
                One-Time Bootstrap Secret
              </label>
              <input
                id="bootstrap-secret"
                type="password"
                required
                minLength={16}
                value={bootstrapSecret}
                onChange={(e) => setBootstrapSecret(e.target.value)}
                placeholder="ADMIN_BOOTSTRAP_SECRET from Render env"
                className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 font-mono text-sm text-ink-primary outline-none focus:border-signal"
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
            {!adminMfaBypass ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    className="block text-xs font-semibold text-ink-muted"
                    htmlFor={useRecovery ? 'admin-recovery' : 'admin-totp'}
                  >
                    {useRecovery ? 'Single-Use Recovery Code' : '6-Digit TOTP Code'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setUseRecovery((v) => !v)}
                    className="cursor-pointer text-[11px] font-semibold text-[#0071e7] hover:underline"
                  >
                    {useRecovery ? 'Use 6-digit TOTP' : 'Use recovery code'}
                  </button>
                </div>
                {useRecovery ? (
                  <input
                    id="admin-recovery"
                    type="text"
                    required
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value)}
                    placeholder="XXXX-XXXX"
                    className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 font-mono text-sm uppercase text-ink-primary outline-none focus:border-signal"
                  />
                ) : (
                  <input
                    id="admin-totp"
                    type="text"
                    inputMode="numeric"
                    pattern="\d{6}"
                    maxLength={6}
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    placeholder="000000"
                    className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 font-mono text-sm text-ink-primary outline-none focus:border-signal"
                  />
                )}
              </div>
            ) : (
              <Notice tone="info">
                MFA bypass is active (<code className="font-mono">ADMIN_BYPASS_MFA=true</code>). Configure TOTP before public launch.
              </Notice>
            )}

            {turnstileSiteKey ? (
              <TurnstileWidget siteKey={turnstileSiteKey} onToken={setTurnstileToken} />
            ) : turnstileMisconfigured ? (
              <Notice tone="error" title="Bot verification misconfigured">
                TURNSTILE_SECRET_KEY is active on the API, but no site key is configured. Set{' '}
                <code className="font-mono">TURNSTILE_SITE_KEY</code> (or{' '}
                <code className="font-mono">NEXT_PUBLIC_TURNSTILE_SITE_KEY</code>) on the API/Admin service to display the challenge widget.
              </Notice>
            ) : null}

            <Button variant="primary" type="submit" disabled={loading} className="w-full">
              {loading ? 'Signing In...' : adminMfaBypass ? 'Sign In' : 'Verify MFA & Sign In'}
            </Button>
          </form>
        )}
      </div>
    </div>
  );
}
