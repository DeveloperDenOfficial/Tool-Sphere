'use client';

import { Badge, Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

interface AdminMe {
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  readonly mfaVerified: boolean;
}

interface EnrollResponse {
  readonly otpauthUri?: string;
  readonly secret?: string;
  readonly recoveryCodes?: readonly string[];
}

export function AdminProfileClient() {
  const [user, setUser] = useState<AdminMe | null>(null);
  const [loading, setLoading] = useState(true);
  const [enrollData, setEnrollData] = useState<EnrollResponse | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminFetch<{ user: AdminMe }>('/auth/admin/me')
      .then((d) => setUser(d.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function startEnroll() {
    setBusy(true);
    try {
      const res = await adminFetch<EnrollResponse>('/auth/admin/mfa/enroll', { method: 'POST' });
      setEnrollData(res);
      pushAdminToast('info', 'Scan or copy the TOTP secret, then verify with a 6-digit code.');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'MFA enrollment failed.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyEnroll(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await adminFetch('/auth/admin/mfa/verify', {
        method: 'POST',
        body: JSON.stringify({ code: totpCode.trim() }),
      });
      pushAdminToast('success', 'TOTP MFA verified and activated.');
      setTotpCode('');
      setUser((prev) => (prev ? { ...prev, mfaVerified: true } : prev));
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return <div className="h-40 animate-pulse rounded-2xl border border-hairline bg-surface" />;
  }

  if (!user) {
    return (
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in to manage your admin profile and TOTP MFA settings.
      </Notice>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="space-y-4 rounded-2xl border border-hairline bg-surface p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-ink-primary">Administrator Session</h2>
          <Badge tone={user.mfaVerified ? 'teal' : 'signal'}>
            {user.mfaVerified ? 'MFA Active' : 'MFA Pending'}
          </Badge>
        </div>
        <div className="space-y-2 text-sm">
          <div>
            <span className="text-xs text-ink-muted">Display Name</span>
            <div className="font-semibold text-ink-primary">{user.displayName || 'Administrator'}</div>
          </div>
          <div>
            <span className="text-xs text-ink-muted">Email</span>
            <div className="font-mono text-xs text-ink-primary">{user.email}</div>
          </div>
          <div>
            <span className="text-xs text-ink-muted">User ID</span>
            <div className="font-mono text-xs text-ink-muted">{user.userId}</div>
          </div>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-hairline bg-surface p-6">
        <h2 className="font-display text-base font-bold text-ink-primary">Two-Factor Auth (TOTP MFA)</h2>
        <p className="text-xs leading-relaxed text-ink-muted">
          Secrets are encrypted at rest using AES-256-GCM. Save single-use recovery codes offline.
        </p>

        {!enrollData ? (
          <Button size="sm" variant="primary" onClick={() => void startEnroll()} disabled={busy}>
            {busy ? 'Generating...' : 'Enroll / Rotate TOTP Secret'}
          </Button>
        ) : (
          <div className="space-y-4">
            {enrollData.secret ? (
              <div className="rounded-xl border border-hairline bg-inset p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Setup Secret</div>
                <code className="mt-1 block break-all font-mono text-xs font-bold text-ink-primary">
                  {enrollData.secret}
                </code>
              </div>
            ) : null}

            {enrollData.recoveryCodes && enrollData.recoveryCodes.length > 0 ? (
              <div className="rounded-xl border border-hairline bg-inset p-3">
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  Single-Use Recovery Codes
                </div>
                <div className="grid grid-cols-2 gap-1.5 font-mono text-xs text-ink-primary">
                  {enrollData.recoveryCodes.map((c) => (
                    <span key={c} className="rounded bg-surface px-2 py-1 text-center">{c}</span>
                  ))}
                </div>
              </div>
            ) : null}

            <form onSubmit={verifyEnroll} className="flex flex-wrap gap-2">
              <input
                type="text"
                inputMode="numeric"
                required
                placeholder="6-digit code"
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                className="w-36 rounded-lg border border-hairline bg-inset px-3 py-1.5 font-mono text-sm outline-none focus:border-[#2563EB]"
              />
              <Button size="sm" variant="primary" type="submit" disabled={busy}>
                Verify &amp; Activate
              </Button>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
