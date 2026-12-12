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
  readonly roleCode?: string;
}

interface AdminSessionRow {
  readonly id: string;
  readonly ipAddress: string | null;
  readonly userAgent: string | null;
  readonly createdAt: string;
  readonly expiresAt: string;
}

interface EnrollResponse {
  readonly otpauthUri?: string;
  readonly secret?: string;
  readonly recoveryCodes?: readonly string[];
}

export function AdminProfileClient() {
  const [user, setUser] = useState<AdminMe | null>(null);
  const [sessions, setSessions] = useState<AdminSessionRow[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [enrollData, setEnrollData] = useState<EnrollResponse | null>(null);
  const [regenCodes, setRegenCodes] = useState<readonly string[] | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [displayNameDraft, setDisplayNameDraft] = useState('');
  const [policy, setPolicy] = useState<{ enforceForAllAdmins: boolean; requireRecoveryCodes: boolean; maxSessionHours: number } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    Promise.all([
      adminFetch<{ user: AdminMe }>('/auth/admin/me'),
      adminFetch<{ sessions: AdminSessionRow[]; currentSessionId: string }>('/auth/admin/sessions').catch(() => ({
        sessions: [],
        currentSessionId: null,
      })),
      adminFetch<{ enforceForAllAdmins: boolean; requireRecoveryCodes: boolean; maxSessionHours: number }>('/admin/settings/security/2fa-policy').catch(() => null),
    ])
      .then(([meRes, sessRes, polRes]) => {
        setUser(meRes.user);
        setDisplayNameDraft(meRes.user.displayName);
        setSessions(sessRes.sessions);
        setCurrentSessionId(sessRes.currentSessionId);
        if (polRes) setPolicy(polRes);
      })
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

  async function handleRegenerateCodes() {
    setBusy(true);
    try {
      const res = await adminFetch<{ recoveryCodes: readonly string[] }>('/auth/admin/mfa/recovery-codes', {
        method: 'POST',
      });
      setRegenCodes(res.recoveryCodes);
      pushAdminToast('success', 'New single-use recovery codes generated. Save them offline.');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to regenerate recovery codes.');
    } finally {
      setBusy(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await adminFetch('/auth/admin/password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      pushAdminToast('success', 'Password updated. Other active sessions were revoked.');
      const sessRes = await adminFetch<{ sessions: AdminSessionRow[]; currentSessionId: string }>(
        '/auth/admin/sessions',
      ).catch(() => null);
      if (sessRes) {
        setSessions(sessRes.sessions);
        setCurrentSessionId(sessRes.currentSessionId);
      }
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeSession(id: string) {
    setBusy(true);
    try {
      await adminFetch(`/auth/admin/sessions/${id}`, { method: 'DELETE' });
      setSessions((prev) => prev.filter((s) => s.id !== id));
      pushAdminToast('success', 'Admin session revoked.');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to revoke session.');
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
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-ink-primary">Administrator Session</h2>
          <div className="flex items-center gap-1.5">
            {user.roleCode ? <Badge tone="neutral">{user.roleCode}</Badge> : null}
            <Badge tone={user.mfaVerified ? 'teal' : 'signal'}>
              {user.mfaVerified ? 'MFA Active' : 'MFA Pending'}
            </Badge>
          </div>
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
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              try {
                const updated = await adminFetch<{ displayName: string }>('/auth/admin/profile', {
                  method: 'POST',
                  body: JSON.stringify({ displayName: displayNameDraft.trim() }),
                });
                setUser((prev) => (prev ? { ...prev, displayName: updated.displayName } : prev));
                pushAdminToast('success', 'Admin display name updated.');
              } catch (err) {
                pushAdminToast('error', err instanceof Error ? err.message : 'Failed to update profile.');
              } finally {
                setBusy(false);
              }
            }}
            className="flex flex-wrap gap-2 pt-2"
          >
            <input
              type="text"
              required
              minLength={2}
              value={displayNameDraft}
              onChange={(e) => setDisplayNameDraft(e.target.value)}
              className="min-w-[160px] flex-1 rounded-lg border border-hairline bg-inset px-3 py-1.5 text-xs"
            />
            <Button size="sm" variant="secondary" type="submit" disabled={busy}>Save Name</Button>
          </form>
          {policy ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-hairline bg-inset p-3 text-xs">
              <div>
                <div className="font-semibold text-ink-primary">2FA Policy</div>
                <div className="text-ink-muted">Enforced for all admins · Max session {policy.maxSessionHours}h</div>
              </div>
              <Badge tone={policy.enforceForAllAdmins ? 'teal' : 'signal'}>
                {policy.enforceForAllAdmins ? 'ENFORCED' : 'OPTIONAL'}
              </Badge>
            </div>
          ) : null}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-hairline bg-surface p-6">
        <h2 className="font-display text-base font-bold text-ink-primary">Two-Factor Auth (TOTP MFA)</h2>
        <p className="text-xs leading-relaxed text-ink-muted">
          Secrets are encrypted at rest using AES-256-GCM. Save single-use recovery codes offline.
        </p>

        {!enrollData ? (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={() => void startEnroll()} disabled={busy}>
              {busy ? 'Generating...' : 'Enroll / Rotate TOTP Secret'}
            </Button>
            {user.mfaVerified ? (
              <Button size="sm" onClick={() => void handleRegenerateCodes()} disabled={busy}>
                Regenerate Recovery Codes
              </Button>
            ) : null}
          </div>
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

        {regenCodes && regenCodes.length > 0 ? (
          <div className="rounded-xl border border-hairline bg-inset p-3">
            <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
              New Single-Use Recovery Codes
            </div>
            <div className="grid grid-cols-2 gap-1.5 font-mono text-xs text-ink-primary">
              {regenCodes.map((c) => (
                <span key={c} className="rounded bg-surface px-2 py-1 text-center">{c}</span>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      <section className="space-y-4 rounded-2xl border border-hairline bg-surface p-6">
        <h2 className="font-display text-base font-bold text-ink-primary">Change Password</h2>
        <p className="text-xs leading-relaxed text-ink-muted">
          Minimum 12 characters. Updating your password automatically revokes all other active admin sessions.
        </p>
        <form onSubmit={handleChangePassword} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="cur-pass">
              Current Password
            </label>
            <input
              id="cur-pass"
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="new-pass">
              New Password
            </label>
            <input
              id="new-pass"
              type="password"
              minLength={12}
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
            />
          </div>
          <Button size="sm" variant="primary" type="submit" disabled={busy}>
            {busy ? 'Updating...' : 'Update Password'}
          </Button>
        </form>
      </section>

      <section className="space-y-4 rounded-2xl border border-hairline bg-surface p-6">
        <h2 className="font-display text-base font-bold text-ink-primary">Active Admin Sessions</h2>
        {sessions.length === 0 ? (
          <p className="text-xs text-ink-muted">No active sessions returned.</p>
        ) : (
          <div className="space-y-2">
            {sessions.map((s) => {
              const isCurrent = s.id === currentSessionId;
              return (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-hairline bg-inset px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 font-mono text-ink-primary">
                      <span>{s.ipAddress ?? 'Unknown IP'}</span>
                      {isCurrent ? <Badge tone="teal">Current</Badge> : null}
                    </div>
                    <div className="truncate text-[11px] text-ink-muted">
                      {s.userAgent ?? 'Unknown user agent'} · Expires {new Date(s.expiresAt).toLocaleDateString()}
                    </div>
                  </div>
                  {!isCurrent ? (
                    <Button size="sm" onClick={() => void handleRevokeSession(s.id)} disabled={busy}>
                      Revoke
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
