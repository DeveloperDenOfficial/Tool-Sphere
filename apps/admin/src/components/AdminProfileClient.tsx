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

  async function copyText(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      pushAdminToast('success', `${label} copied.`);
    } catch {
      pushAdminToast('error', 'Clipboard unavailable.');
    }
  }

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
    return <div className="h-48 animate-pulse pearl-card" />;
  }

  if (!user) {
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
        Sign in to manage your admin profile and TOTP MFA settings.
      </Notice>
    );
  }

  return (
    <div className="space-y-5">
      <div className="pearl-card p-5">
        <span className="px-2.5 py-0.5 rounded-full bg-[#0071e7]/12 text-[#0071e7] text-[10px] font-bold uppercase tracking-wider">
          Security &amp; Account
        </span>
        <h1 className="text-xl font-semibold text-[var(--fg)] tracking-tight mt-1">
          Admin Profile, TOTP 2FA &amp; Sessions
        </h1>
        <p className="text-xs text-[var(--fg-muted)] mt-0.5">
          Manage your identity, AES-256-GCM encrypted TOTP authenticator, recovery codes, password, and active sessions.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="space-y-4 pearl-card p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[var(--fg)]">Administrator Session</h2>
            <div className="flex items-center gap-1.5">
              {user.roleCode ? <Badge tone="neutral">{user.roleCode}</Badge> : null}
              <Badge tone={user.mfaVerified ? 'teal' : 'signal'}>
                {user.mfaVerified ? 'MFA Active' : 'MFA Pending'}
              </Badge>
            </div>
          </div>
          <div className="space-y-2.5 text-xs">
            <div>
              <span className="text-[var(--fg-muted)]">Display Name</span>
              <div className="font-semibold text-sm text-[var(--fg)]">{user.displayName || 'Administrator'}</div>
            </div>
            <div>
              <span className="text-[var(--fg-muted)]">Email</span>
              <div className="font-mono text-[var(--fg)]">{user.email}</div>
            </div>
            <div>
              <span className="text-[var(--fg-muted)]">User ID</span>
              <div className="font-mono text-[var(--fg-muted)]">{user.userId}</div>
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
                className="min-w-[160px] flex-1 rounded-lg glass-inset-panel px-3 py-1.5 text-xs text-[var(--fg)]"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-full bg-[#0071e7]/12 px-4 py-1.5 text-xs font-semibold text-[#0071e7] hover:bg-[#0071e7]/20 cursor-pointer disabled:opacity-50"
              >
                Save Name
              </button>
            </form>
            {policy ? (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 glass-inset-panel p-3 text-xs">
                <div>
                  <div className="font-semibold text-[var(--fg)]">2FA Policy</div>
                  <div className="text-[var(--fg-muted)]">
                    Enforced for all admins · Max session {policy.maxSessionHours}h
                  </div>
                </div>
                <Badge tone={policy.enforceForAllAdmins ? 'teal' : 'signal'}>
                  {policy.enforceForAllAdmins ? 'ENFORCED' : 'OPTIONAL'}
                </Badge>
              </div>
            ) : null}
          </div>
        </section>

        <section className="space-y-4 pearl-card p-6">
          <h2 className="text-sm font-bold text-[var(--fg)]">Two-Factor Auth (TOTP MFA)</h2>
          <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
            Secrets are encrypted at rest using AES-256-GCM. Save single-use recovery codes offline.
          </p>

          {!enrollData ? (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void startEnroll()}
                disabled={busy}
                className="btn-sovereign px-4 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                {busy ? 'Generating...' : 'Enroll / Rotate TOTP Secret'}
              </button>
              {user.mfaVerified ? (
                <button
                  type="button"
                  onClick={() => void handleRegenerateCodes()}
                  disabled={busy}
                  className="rounded-full glass-inset-panel px-4 py-1.5 text-xs font-semibold text-[var(--fg)] cursor-pointer disabled:opacity-50"
                >
                  Regenerate Recovery Codes
                </button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-4">
              {enrollData.secret ? (
                <div className="glass-inset-panel p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--fg-muted)]">
                      Setup Secret
                    </div>
                    <code className="mt-1 block break-all font-mono text-xs font-bold text-[var(--fg)]">
                      {enrollData.secret}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyText(enrollData.secret!, 'TOTP Secret')}
                    className="rounded-full bg-[#0071e7]/12 px-3 py-1 text-[11px] font-semibold text-[#0071e7] shrink-0 cursor-pointer"
                  >
                    Copy
                  </button>
                </div>
              ) : null}

              {enrollData.recoveryCodes && enrollData.recoveryCodes.length > 0 ? (
                <div className="glass-inset-panel p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--fg-muted)]">
                      Single-Use Recovery Codes
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyText(enrollData.recoveryCodes!.join('\n'), 'Recovery codes')}
                      className="text-[11px] font-semibold text-[#0071e7] cursor-pointer"
                    >
                      Copy all
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 font-mono text-xs text-[var(--fg)]">
                    {enrollData.recoveryCodes.map((c) => (
                      <span key={c} className="rounded bg-[var(--bg-surface)] px-2 py-1 text-center">{c}</span>
                    ))}
                  </div>
                </div>
              ) : null}

              <form onSubmit={(e) => void verifyEnroll(e)} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  placeholder="6-digit code"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  className="w-36 rounded-lg glass-inset-panel px-3 py-1.5 font-mono text-sm text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="btn-sovereign px-4 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                >
                  Verify &amp; Activate
                </button>
              </form>
            </div>
          )}

          {regenCodes && regenCodes.length > 0 ? (
            <div className="glass-inset-panel p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--fg-muted)]">
                  New Single-Use Recovery Codes
                </span>
                <button
                  type="button"
                  onClick={() => void copyText(regenCodes.join('\n'), 'Recovery codes')}
                  className="text-[11px] font-semibold text-[#0071e7] cursor-pointer"
                >
                  Copy all
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5 font-mono text-xs text-[var(--fg)]">
                {regenCodes.map((c) => (
                  <span key={c} className="rounded bg-[var(--bg-surface)] px-2 py-1 text-center">{c}</span>
                ))}
              </div>
            </div>
          ) : null}
        </section>

        <section className="space-y-4 pearl-card p-6">
          <h2 className="text-sm font-bold text-[var(--fg)]">Change Password</h2>
          <p className="text-xs leading-relaxed text-[var(--fg-muted)]">
            Minimum 12 characters. Updating your password automatically revokes all other active admin sessions.
          </p>
          <form onSubmit={(e) => void handleChangePassword(e)} className="space-y-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[var(--fg-muted)]">Current Password</span>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-[var(--fg-muted)]">New Password</span>
              <input
                type="password"
                minLength={12}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)] outline-none focus:ring-2 focus:ring-[#0071e7]/40"
              />
            </label>
            <button
              type="submit"
              disabled={busy}
              className="btn-sovereign px-4 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              {busy ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </section>

        <section className="space-y-4 pearl-card p-6">
          <h2 className="text-sm font-bold text-[var(--fg)]">Active Admin Sessions ({sessions.length})</h2>
          {sessions.length === 0 ? (
            <p className="text-xs text-[var(--fg-muted)]">No active sessions returned.</p>
          ) : (
            <div className="space-y-2">
              {sessions.map((s) => {
                const isCurrent = s.id === currentSessionId;
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-3 glass-inset-panel px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-mono text-[var(--fg)]">
                        <span>{s.ipAddress ?? 'Unknown IP'}</span>
                        {isCurrent ? <Badge tone="teal">Current</Badge> : null}
                      </div>
                      <div className="truncate text-[11px] text-[var(--fg-muted)]">
                        {s.userAgent ?? 'Unknown user agent'} · Expires {new Date(s.expiresAt).toLocaleDateString()}
                      </div>
                    </div>
                    {!isCurrent ? (
                      <button
                        type="button"
                        onClick={() => void handleRevokeSession(s.id)}
                        disabled={busy}
                        className="rounded-full bg-rose-500/12 px-3 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 cursor-pointer disabled:opacity-50"
                      >
                        Revoke
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
