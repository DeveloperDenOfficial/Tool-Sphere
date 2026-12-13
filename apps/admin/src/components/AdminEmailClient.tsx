'use client';

import { Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

interface EmailConfig {
  provider: 'resend' | 'smtp';
  fromName: string;
  fromEmail: string;
  replyTo?: string;
}

export function AdminEmailClient() {
  const [cfg, setCfg] = useState<EmailConfig>({
    provider: 'resend',
    fromName: 'Tool Sphere',
    fromEmail: 'no-reply@toolsphere.app',
    replyTo: '',
  });
  const [testTo, setTestTo] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [unauth, setUnauth] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminFetch<EmailConfig>('/admin/settings/email');
      setCfg({ ...res, replyTo: res.replyTo ?? '' });
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        pushAdminToast('error', err instanceof Error ? err.message : 'Failed to load email settings.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await adminFetch<EmailConfig>('/admin/settings/email', {
        method: 'PUT',
        body: JSON.stringify(cfg),
      });
      setCfg({ ...saved, replyTo: saved.replyTo ?? '' });
      pushAdminToast('success', 'Email sender configuration saved.');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save email config.');
    } finally {
      setSaving(false);
    }
  }

  async function sendTest(e: React.FormEvent) {
    e.preventDefault();
    if (!testTo.trim()) return;
    setTesting(true);
    try {
      const res = await adminFetch<{ ok: boolean; error?: string; messageId?: string }>(
        '/admin/settings/email/test',
        { method: 'POST', body: JSON.stringify({ toEmail: testTo.trim() }) },
      );
      if (res.ok) {
        pushAdminToast('success', `Test email sent (id: ${res.messageId ?? 'ok'}). Check Delivery Logs below.`);
      } else {
        pushAdminToast('error', res.error ?? 'Test email failed.');
      }
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Test email request failed.');
    } finally {
      setTesting(false);
    }
  }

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
        Sign in with a Super Admin or Platform Admin account to manage email delivery settings.
      </Notice>
    );
  }

  if (loading) return <div className="h-56 animate-pulse pearl-card" />;

  return (
    <div className="space-y-5">
      <div className="pearl-card p-5">
        <span className="px-2.5 py-0.5 rounded-full bg-[#0071e7]/12 text-[#0071e7] text-[10px] font-bold uppercase tracking-wider">
          Email &amp; Transactional Delivery
        </span>
        <h1 className="text-xl font-semibold text-[var(--fg)] tracking-tight mt-1">
          Email Transport &amp; Test Delivery
        </h1>
        <p className="text-xs text-[var(--fg-muted)] mt-0.5">
          Configure Resend or SMTP sender identity. API secrets and SMTP passwords are stored encrypted in the{' '}
          <Link href="/settings/api-keys" className="font-semibold text-[#0071e7] hover:underline">
            API Keys Vault
          </Link>
          .
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <form onSubmit={(e) => void save(e)} className="space-y-4 pearl-card p-6">
          <h2 className="text-sm font-bold text-[var(--fg)]">Sender Configuration</h2>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--fg-muted)]">Provider</span>
            <select
              value={cfg.provider}
              onChange={(e) => setCfg({ ...cfg, provider: e.target.value as 'resend' | 'smtp' })}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
            >
              <option value="resend">Resend (HTTPS API)</option>
              <option value="smtp">SMTP</option>
            </select>
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--fg-muted)]">From Name</span>
            <input
              type="text"
              required
              value={cfg.fromName}
              onChange={(e) => setCfg({ ...cfg, fromName: e.target.value })}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--fg-muted)]">From Email</span>
            <input
              type="email"
              required
              value={cfg.fromEmail}
              onChange={(e) => setCfg({ ...cfg, fromEmail: e.target.value })}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 font-mono text-xs text-[var(--fg)]"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--fg-muted)]">Reply-To (optional)</span>
            <input
              type="email"
              value={cfg.replyTo ?? ''}
              onChange={(e) => setCfg({ ...cfg, replyTo: e.target.value })}
              className="w-full rounded-lg glass-inset-panel px-3 py-2 font-mono text-xs text-[var(--fg)]"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="btn-sovereign px-5 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save Sender Config'}
          </button>
        </form>

        <form onSubmit={(e) => void sendTest(e)} className="space-y-4 pearl-card p-6">
          <h2 className="text-sm font-bold text-[var(--fg)]">Send Test Email</h2>
          <p className="text-xs text-[var(--fg-muted)] leading-relaxed">
            Sends a live test message using the configured Vault/environment credentials and logs the delivery outcome below.
          </p>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-[var(--fg-muted)]">Recipient Email</span>
            <input
              type="email"
              required
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg glass-inset-panel px-3 py-2 font-mono text-xs text-[var(--fg)]"
            />
          </label>
          <button
            type="submit"
            disabled={testing}
            className="rounded-full bg-[#0071e7]/12 px-5 py-2 text-xs font-semibold text-[#0071e7] hover:bg-[#0071e7]/20 cursor-pointer disabled:opacity-50"
          >
            {testing ? 'Sending...' : 'Send Test Email'}
          </button>
        </form>
      </div>
    </div>
  );
}
