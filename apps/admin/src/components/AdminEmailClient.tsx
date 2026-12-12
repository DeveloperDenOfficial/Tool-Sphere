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
        pushAdminToast('success', `Test email sent (id: ${res.messageId ?? 'ok'}). Check Delivery Logs in Monitoring.`);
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
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in with a Super Admin or Platform Admin account to manage email delivery settings.
      </Notice>
    );
  }

  if (loading) return <div className="h-56 animate-pulse rounded-2xl border border-hairline bg-surface" />;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <form onSubmit={save} className="space-y-4 rounded-2xl border border-hairline bg-surface p-6">
        <h2 className="font-display text-base font-bold text-ink-primary">Sender Configuration</h2>
        <p className="text-xs text-ink-muted">
          API credentials (<code>RESEND_API_KEY</code>) are managed securely in the <Link href="/settings/api-keys" className="text-[#2563EB] hover:underline">API Keys Vault</Link>.
        </p>
        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-ink-muted">Provider</span>
          <select value={cfg.provider} onChange={(e) => setCfg({ ...cfg, provider: e.target.value as 'resend' | 'smtp' })} className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm">
            <option value="resend">Resend (HTTPS API)</option>
            <option value="smtp">SMTP</option>
          </select>
        </label>
        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-ink-muted">From Name</span>
          <input type="text" required value={cfg.fromName} onChange={(e) => setCfg({ ...cfg, fromName: e.target.value })} className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 text-sm" />
        </label>
        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-ink-muted">From Email</span>
          <input type="email" required value={cfg.fromEmail} onChange={(e) => setCfg({ ...cfg, fromEmail: e.target.value })} className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs" />
        </label>
        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-ink-muted">Reply-To (optional)</span>
          <input type="email" value={cfg.replyTo ?? ''} onChange={(e) => setCfg({ ...cfg, replyTo: e.target.value })} className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs" />
        </label>
        <Button size="sm" variant="primary" type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Save Sender Config'}
        </Button>
      </form>

      <form onSubmit={sendTest} className="space-y-4 rounded-2xl border border-hairline bg-surface p-6">
        <h2 className="font-display text-base font-bold text-ink-primary">Send Test Email</h2>
        <p className="text-xs text-ink-muted">
          Sends a real test message using the configured Vault/environment API key and records the result in Delivery Logs.
        </p>
        <label className="block space-y-1 text-xs">
          <span className="font-semibold text-ink-muted">Recipient Email</span>
          <input type="email" required value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="you@example.com" className="w-full rounded-lg border border-hairline bg-inset px-3 py-2 font-mono text-xs" />
        </label>
        <Button size="sm" variant="secondary" type="submit" disabled={testing}>
          {testing ? 'Sending...' : 'Send Test Email'}
        </Button>
      </form>
    </div>
  );
}
