'use client';

import { Button, Notice, TurnstileWidget } from '@toolsphere/ui';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { useI18n } from './SiteShell';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? '/api/v1'
    : 'http://localhost:4000/api/v1');

export function AuthForm({ initialDisplayName }: { readonly initialDisplayName: string | null }) {
  const router = useRouter();
  const [wbName, setWbName] = useState<string | null>(initialDisplayName);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const { t } = useI18n();
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/auth/config`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg: { turnstileEnabled?: boolean; turnstileSiteKey?: string | null } | null) => {
        if (cfg?.turnstileEnabled && cfg.turnstileSiteKey) {
          setTurnstileSiteKey(cfg.turnstileSiteKey);
        }
      })
      .catch(() => undefined);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (turnstileSiteKey && !turnstileToken) {
      setError('Please complete the bot verification challenge.');
      return;
    }
    setLoading(true);
    setError(null);

    try {
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
      const payload =
        mode === 'register'
          ? { email, password, displayName, ...(turnstileToken ? { turnstileToken } : {}) }
          : { email, password, ...(turnstileToken ? { turnstileToken } : {}) };

      const res = await fetch(`${API_URL}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          message?: string | string[];
          requestId?: string;
        };
        const msg = Array.isArray(errBody.message) ? errBody.message.join(', ') : errBody.message;
        const base = msg || `Authentication failed (${res.status})`;
        throw new Error(errBody.requestId ? `${base} (ref: ${errBody.requestId.slice(0, 8)})` : base);
      }

      window.dispatchEvent(new Event('ts-auth-changed'));
      router.push('/dashboard');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach authentication service.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      {wbName ? (
        <div className="space-y-4 rounded-md border border-hairline bg-surface p-6">
          <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">Returning Visitor</div>
          <h1 className="font-display text-2xl font-bold">Welcome back, {wbName}</h1>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => router.push('/dashboard')}>
              Continue as {wbName}
            </Button>
            <Button variant="secondary" onClick={() => setWbName(null)}>
              Switch Account
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                document.cookie = 'ts_wb_hint=; Max-Age=0; path=/';
                setWbName(null);
              }}
            >
              Remove
            </Button>
          </div>
        </div>
      ) : null}

      <div className="space-y-4 rounded-md border border-hairline bg-surface p-6">
        <div className="flex gap-2 border-b border-hairline pb-3">
          <Button
            size="sm"
            variant={mode === 'login' ? 'primary' : 'ghost'}
            onClick={() => setMode('login')}
          >
            {t('nav.signIn', 'Sign In')}
          </Button>
          <Button
            size="sm"
            variant={mode === 'register' ? 'primary' : 'ghost'}
            onClick={() => setMode('register')}
          >
            {t('auth.register', 'Create Account')}
          </Button>
        </div>

        {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'register' ? (
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="auth-name">
                Display Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Alex Morgan"
                className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-signal"
              />
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="auth-email">
              {t('auth.email', 'Email address')}
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-signal"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="auth-password">
              {t('auth.password', 'Password')}
            </label>
            <input
              id="auth-password"
              type="password"
              minLength={12}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 12 characters"
              className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-signal"
            />
          </div>

          {turnstileSiteKey ? (
            <TurnstileWidget siteKey={turnstileSiteKey} onToken={setTurnstileToken} />
          ) : (
            <Notice tone="info">Protected by Argon2id password hashing</Notice>
          )}

          <Button variant="primary" type="submit" disabled={loading} className="w-full">
            {loading ? 'Submitting...' : mode === 'register' ? 'Create Account' : 'Sign In'}
          </Button>
        </form>
      </div>
    </div>
  );
}
