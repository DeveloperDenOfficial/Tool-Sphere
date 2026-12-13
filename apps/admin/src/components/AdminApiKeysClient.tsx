'use client';

import { Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminConfirmModal } from './AdminConfirmModal';
import { AdminHubTabs, VAULT_HUB_TABS } from './AdminHubTabs';
import { pushAdminToast } from './AdminToastHost';

interface VaultKeyRow {
  readonly key: string;
  readonly group: string;
  readonly label: string;
  readonly source: 'vault' | 'env' | 'unset';
  readonly configured: boolean;
  readonly masked: string | null;
  readonly updatedAt: string | null;
}

interface VaultResponse {
  readonly encryptionReady: boolean;
  readonly keys: readonly VaultKeyRow[];
}

interface EmailConfigData {
  provider: 'resend' | 'smtp';
  fromName: string;
  fromEmail: string;
  replyTo?: string;
}

interface TelegramStatus {
  hasBotToken: boolean;
  botUsername: string;
  hasWebhookSecret: boolean;
  webhookUrl: string | null;
  pendingUpdateCount: number;
  lastErrorMessage: string | null;
  connected: boolean;
}

type StorageTarget =
  | 'S3_R2'
  | 'AWS_S3'
  | 'CLOUDINARY'
  | 'GCS'
  | 'BACKBLAZE_B2'
  | 'DIGITALOCEAN_SPACES'
  | 'AZURE_BLOB'
  | 'UPLOADTHING'
  | 'VPS_LOCAL'
  | 'DB_INLINE';

interface StoragePolicyData {
  target: StorageTarget;
  endpoint?: string;
  bucket?: string;
  region?: string;
  folder?: string;
  publicBaseUrl?: string;
  vpsLocalPath: string;
  retentionHours: number;
}

const STORAGE_PROVIDER_META: Record<
  StorageTarget,
  { label: string; hint: string; vaultKeys: readonly string[]; usesBucket: boolean; usesEndpoint: boolean }
> = {
  S3_R2: {
    label: 'Cloudflare R2 (Recommended — Zero Egress)',
    hint: 'S3-compatible object storage from Cloudflare.',
    vaultKeys: ['R2_ENDPOINT', 'R2_BUCKET', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'],
    usesBucket: true,
    usesEndpoint: true,
  },
  CLOUDINARY: {
    label: 'Cloudinary (cloudinary.com)',
    hint: 'CDN media & PDF/image optimization storage. Set Cloud Name, API Key & Secret in the Vault below.',
    vaultKeys: ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'],
    usesBucket: false,
    usesEndpoint: false,
  },
  AWS_S3: {
    label: 'Amazon S3 (AWS)',
    hint: 'Standard AWS S3 bucket storage.',
    vaultKeys: ['AWS_S3_ACCESS_KEY_ID', 'AWS_S3_SECRET_ACCESS_KEY'],
    usesBucket: true,
    usesEndpoint: false,
  },
  GCS: {
    label: 'Google Cloud Storage (GCS)',
    hint: 'Google Cloud S3-interop / HMAC bucket storage.',
    vaultKeys: ['AWS_S3_ACCESS_KEY_ID', 'AWS_S3_SECRET_ACCESS_KEY'],
    usesBucket: true,
    usesEndpoint: true,
  },
  BACKBLAZE_B2: {
    label: 'Backblaze B2 (S3-Compatible)',
    hint: 'Low-cost S3-compatible object storage from Backblaze.',
    vaultKeys: ['B2_ACCESS_KEY_ID', 'B2_SECRET_ACCESS_KEY'],
    usesBucket: true,
    usesEndpoint: true,
  },
  DIGITALOCEAN_SPACES: {
    label: 'DigitalOcean Spaces (S3-Compatible)',
    hint: 'CDN-backed S3-compatible object storage.',
    vaultKeys: ['DO_SPACES_KEY', 'DO_SPACES_SECRET'],
    usesBucket: true,
    usesEndpoint: true,
  },
  AZURE_BLOB: {
    label: 'Azure Blob Storage',
    hint: 'Microsoft Azure Blob container storage.',
    vaultKeys: ['AZURE_STORAGE_CONNECTION_STRING'],
    usesBucket: true,
    usesEndpoint: false,
  },
  UPLOADTHING: {
    label: 'UploadThing (uploadthing.com)',
    hint: 'Managed developer file upload service.',
    vaultKeys: ['UPLOADTHING_TOKEN'],
    usesBucket: false,
    usesEndpoint: false,
  },
  VPS_LOCAL: {
    label: 'VPS Local Disk Storage',
    hint: 'Writes files directly to a mounted local disk directory.',
    vaultKeys: [],
    usesBucket: false,
    usesEndpoint: false,
  },
  DB_INLINE: {
    label: 'Database Inline (PostgreSQL)',
    hint: 'Stores small files inline in PostgreSQL (dev/fallback only).',
    vaultKeys: [],
    usesBucket: false,
    usesEndpoint: false,
  },
};

export function AdminApiKeysClient() {
  const [vault, setVault] = useState<VaultResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauth, setUnauth] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 1. Email Delivery state
  const [emailProvider, setEmailProvider] = useState<'resend' | 'smtp'>('resend');
  const [fromName, setFromName] = useState('Tool Sphere');
  const [fromEmail, setFromEmail] = useState('no-reply@toolsphere.app');
  const [replyTo, setReplyTo] = useState('');
  const [resendKeyInput, setResendKeyInput] = useState('');
  const [smtpPasswordInput, setSmtpPasswordInput] = useState('');
  const [savingEmail, setSavingEmail] = useState(false);
  const [testEmailTo, setTestEmailTo] = useState('');
  const [sendingTest, setSendingTest] = useState(false);

  // 2. Telegram Bot state
  const [tgStatus, setTgStatus] = useState<TelegramStatus | null>(null);
  const [tgApiBaseUrl, setTgApiBaseUrl] = useState('https://toolsphere-api-znug.onrender.com');
  const [registeringWebhook, setRegisteringWebhook] = useState(false);

  // 3. Storage Policy state
  const [storagePolicy, setStoragePolicy] = useState<StoragePolicyData>({
    target: 'S3_R2',
    endpoint: '',
    bucket: '',
    region: 'auto',
    folder: 'toolsphere',
    publicBaseUrl: '',
    vpsLocalPath: '/var/lib/toolsphere/uploads',
    retentionHours: 48,
  });
  const [savingStorage, setSavingStorage] = useState(false);

  // 4. Secret Vault Rotation state
  const [selectedKey, setSelectedKey] = useState('GEMINI_API_KEY');
  const [secretValue, setSecretValue] = useState('');
  const [savingSecret, setSavingSecret] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [clearTarget, setClearTarget] = useState<VaultKeyRow | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const [vaultRes, emailRes, tgRes, storageRes] = await Promise.all([
        adminFetch<VaultResponse>('/admin/settings/vault'),
        adminFetch<EmailConfigData>('/admin/settings/email').catch(() => null),
        adminFetch<TelegramStatus>('/admin/settings/telegram/status').catch(() => null),
        adminFetch<StoragePolicyData>('/admin/settings/storage/policy').catch(() => null),
      ]);
      setVault(vaultRes);
      if (emailRes) {
        setEmailProvider(emailRes.provider);
        setFromName(emailRes.fromName);
        setFromEmail(emailRes.fromEmail);
        setReplyTo(emailRes.replyTo ?? '');
      }
      if (tgRes) setTgStatus(tgRes);
      if (storageRes) setStoragePolicy(storageRes);
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        setError(err instanceof Error ? err.message : 'Unable to load API keys vault.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const hasResendKey = Boolean(
    vault?.keys.find((k) => k.key === 'RESEND_API_KEY')?.configured,
  );
  const hasSmtpPassword = Boolean(
    vault?.keys.find((k) => k.key === 'SMTP_PASSWORD')?.configured,
  );
  const isEmailConfigured =
    emailProvider === 'resend' ? hasResendKey : hasSmtpPassword;

  async function handleSaveEmail(e: React.FormEvent) {
    e.preventDefault();
    setSavingEmail(true);
    try {
      if (emailProvider === 'resend' && resendKeyInput.trim()) {
        await adminFetch('/admin/settings/vault/RESEND_API_KEY', {
          method: 'PUT',
          body: JSON.stringify({ value: resendKeyInput.trim() }),
        });
        setResendKeyInput('');
      }
      if (emailProvider === 'smtp' && smtpPasswordInput.trim()) {
        await adminFetch('/admin/settings/vault/SMTP_PASSWORD', {
          method: 'PUT',
          body: JSON.stringify({ value: smtpPasswordInput.trim() }),
        });
        setSmtpPasswordInput('');
      }
      await adminFetch('/admin/settings/email', {
        method: 'PUT',
        body: JSON.stringify({ provider: emailProvider, fromName, fromEmail, replyTo }),
      });
      pushAdminToast('success', 'Email delivery configuration saved.');
      await loadAll();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save email settings.');
    } finally {
      setSavingEmail(false);
    }
  }

  async function handleSendTestEmail(e: React.FormEvent) {
    e.preventDefault();
    if (!testEmailTo.trim()) return;
    setSendingTest(true);
    try {
      const res = await adminFetch<{ ok: boolean; messageId?: string; error?: string }>(
        '/admin/settings/email/test',
        { method: 'POST', body: JSON.stringify({ toEmail: testEmailTo.trim() }) },
      );
      if (!res.ok) throw new Error(res.error || 'Test email failed.');
      pushAdminToast('success', `Test email sent (${res.messageId ?? 'ok'}).`);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Test email failed.');
    } finally {
      setSendingTest(false);
    }
  }

  async function handleRegisterTelegramWebhook() {
    setRegisteringWebhook(true);
    try {
      const res = await adminFetch<{ ok: boolean; webhookUrl: string; status: TelegramStatus }>(
        '/admin/settings/telegram/register-webhook',
        { method: 'POST', body: JSON.stringify({ apiBaseUrl: tgApiBaseUrl.trim() }) },
      );
      setTgStatus(res.status);
      pushAdminToast('success', `Webhook registered: ${res.webhookUrl}`);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Webhook registration failed.');
    } finally {
      setRegisteringWebhook(false);
    }
  }

  async function handleSaveStoragePolicy(e: React.FormEvent) {
    e.preventDefault();
    setSavingStorage(true);
    try {
      const saved = await adminFetch<StoragePolicyData>('/admin/settings/storage/policy', {
        method: 'PUT',
        body: JSON.stringify(storagePolicy),
      });
      setStoragePolicy(saved);
      pushAdminToast('success', 'Storage destination & retention policy saved.');
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save storage policy.');
    } finally {
      setSavingStorage(false);
    }
  }

  async function handleSaveSecret(e: React.FormEvent) {
    e.preventDefault();
    const val = secretValue.trim();
    if (!val) return;
    setSavingSecret(true);
    try {
      const res = await adminFetch<VaultResponse>(
        `/admin/settings/vault/${encodeURIComponent(selectedKey)}`,
        { method: 'PUT', body: JSON.stringify({ value: val }) },
      );
      setVault(res);
      setSecretValue('');
      pushAdminToast('success', `${selectedKey} encrypted and saved in Vault.`);
      if (selectedKey === 'TELEGRAM_ADMIN_BOT_TOKEN') void loadAll();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save secret.');
    } finally {
      setSavingSecret(false);
    }
  }

  async function handleTestKey(keyName: string) {
    setBusyKey(keyName);
    try {
      const res = await adminFetch<{ ok: boolean; message: string; latencyMs: number }>(
        `/admin/settings/vault/${encodeURIComponent(keyName)}/test`,
        { method: 'POST' },
      );
      pushAdminToast(res.ok ? 'success' : 'error', `${keyName}: ${res.message} (${res.latencyMs}ms)`);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Connection test failed.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleClearKey(row: VaultKeyRow) {
    setBusyKey(row.key);
    try {
      const res = await adminFetch<VaultResponse>(
        `/admin/settings/vault/${encodeURIComponent(row.key)}`,
        { method: 'DELETE' },
      );
      setVault(res);
      pushAdminToast('success', `${row.key} removed from Vault.`);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to remove key.');
    } finally {
      setBusyKey(null);
      setClearTarget(null);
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
        Sign in with a Super Admin or Platform Admin account to manage the encrypted API Keys Vault.
      </Notice>
    );
  }

  if (loading || !vault) {
    return <div className="pearl-card h-80 animate-pulse" />;
  }

  return (
    <div className="space-y-6">
      <AdminHubTabs tabs={VAULT_HUB_TABS} ariaLabel="Vault & System Settings sections" />

      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      {!vault.encryptionReady ? (
        <Notice tone="info" title="Vault encryption key missing">
          Set <code className="font-mono">TOTP_ENCRYPTION_KEY</code> or <code className="font-mono">VAULT_ENCRYPTION_KEY</code> on the API service to store encrypted secrets in PostgreSQL.
        </Notice>
      ) : null}

      {/* 1. Transactional Email Delivery Configuration */}
      <section className="pearl-card space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                1. Transactional Email Delivery Configuration
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  isEmailConfigured
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                }`}
              >
                {isEmailConfigured ? 'CONFIGURED' : 'SETUP REQUIRED'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Use <strong>Resend HTTPS API</strong> (Port 443 — works on Render Free Plan) or Custom SMTP.
            </p>
          </div>
          <div className="inline-flex rounded-full border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setEmailProvider('resend')}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 transition ${
                emailProvider === 'resend'
                  ? 'bg-[var(--bg-surface)] font-bold text-[var(--ui-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Resend HTTPS
            </button>
            <button
              type="button"
              onClick={() => setEmailProvider('smtp')}
              className={`cursor-pointer rounded-full px-3.5 py-1.5 transition ${
                emailProvider === 'smtp'
                  ? 'bg-[var(--bg-surface)] font-bold text-[var(--ui-primary)] shadow-sm'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Custom SMTP
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveEmail} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">From Display Name</span>
              <input
                type="text"
                required
                value={fromName}
                onChange={(e) => setFromName(e.target.value)}
                className="glass-inset-panel w-full px-3 py-2 text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">From Email Address</span>
              <input
                type="email"
                required
                value={fromEmail}
                onChange={(e) => setFromEmail(e.target.value)}
                className="glass-inset-panel w-full px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">Reply-To (Optional)</span>
              <input
                type="email"
                value={replyTo}
                onChange={(e) => setReplyTo(e.target.value)}
                placeholder="support@toolsphere.app"
                className="glass-inset-panel w-full px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
          </div>

          {emailProvider === 'resend' ? (
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">
                Resend API Key ({hasResendKey ? 'Saved in Vault/Env' : 'Encrypted on save'})
              </span>
              <input
                type="password"
                value={resendKeyInput}
                onChange={(e) => setResendKeyInput(e.target.value)}
                placeholder={hasResendKey ? 're_•••••••••• (leave blank to keep)' : 're_xxxxxxxxxxxxxx'}
                className="glass-inset-panel w-full px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
          ) : (
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--text-secondary)]">
                SMTP Password ({hasSmtpPassword ? 'Saved in Vault/Env' : 'Encrypted on save'})
              </span>
              <input
                type="password"
                value={smtpPasswordInput}
                onChange={(e) => setSmtpPasswordInput(e.target.value)}
                placeholder={hasSmtpPassword ? '•••••••••••• (leave blank to keep)' : 'Paste SMTP password'}
                className="glass-inset-panel w-full px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
          )}

          <button type="submit" disabled={savingEmail} className="btn-sovereign px-5 py-2 text-xs">
            {savingEmail ? 'Saving Email Config…' : 'Save Email Settings'}
          </button>
        </form>

        <form
          onSubmit={handleSendTestEmail}
          className="flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-4"
        >
          <input
            type="email"
            required
            value={testEmailTo}
            onChange={(e) => setTestEmailTo(e.target.value)}
            placeholder="Enter recipient email to send a live test..."
            className="glass-inset-panel min-w-[220px] flex-1 px-3 py-2 text-xs text-[var(--text-primary)]"
          />
          <button
            type="submit"
            disabled={sendingTest}
            className="cursor-pointer rounded-full bg-emerald-600 px-5 py-2 text-xs font-bold text-white transition hover:bg-emerald-700 disabled:opacity-50"
          >
            {sendingTest ? 'Sending Test…' : 'Send Test Email'}
          </button>
        </form>
      </section>

      {/* 2. Telegram Bot & 1-Click Webhook Registration */}
      <section className="pearl-card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                2. Telegram Bot &amp; Webhook Registration
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                  tgStatus?.connected
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                }`}
              >
                {tgStatus?.connected ? 'WEBHOOK CONNECTED' : 'NOT REGISTERED'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              Save <code className="font-mono">TELEGRAM_ADMIN_BOT_TOKEN</code> in the Vault below, then register the webhook with one click.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
          <div className="glass-inset-panel p-3">
            <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Bot Handle</div>
            <div className="mt-0.5 font-mono font-bold text-[var(--text-primary)]">
              @{tgStatus?.botUsername || 'Not fetched'}
            </div>
          </div>
          <div className="glass-inset-panel p-3">
            <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Webhook Secret Env</div>
            <div className="mt-0.5 font-semibold">
              {tgStatus?.hasWebhookSecret ? (
                <span className="text-emerald-700 dark:text-emerald-400">Configured</span>
              ) : (
                <span className="text-amber-700 dark:text-amber-400">Not set (Optional)</span>
              )}
            </div>
          </div>
          <div className="glass-inset-panel p-3">
            <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Active Webhook URL</div>
            <div className="mt-0.5 truncate font-mono text-[11px] text-[var(--text-secondary)]">
              {tgStatus?.webhookUrl || 'None registered'}
            </div>
          </div>
        </div>

        {tgStatus?.lastErrorMessage ? (
          <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-400">
            Last Telegram Webhook Error: <strong>{tgStatus.lastErrorMessage}</strong>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={tgApiBaseUrl}
            onChange={(e) => setTgApiBaseUrl(e.target.value)}
            placeholder="https://toolsphere-api-znug.onrender.com"
            className="glass-inset-panel min-w-[240px] flex-1 px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
          />
          <button
            type="button"
            disabled={registeringWebhook || !tgStatus?.hasBotToken}
            onClick={() => void handleRegisterTelegramWebhook()}
            className="btn-sovereign px-5 py-2 text-xs disabled:opacity-50"
          >
            {registeringWebhook ? 'Registering…' : 'Connect & Register Webhook'}
          </button>
        </div>
      </section>

      {/* 3. Document Storage Target & Retention Policy */}
      <form onSubmit={handleSaveStoragePolicy} className="pearl-card space-y-4 p-6">
        <div className="border-b border-[var(--border-subtle)] pb-3">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            3. Document Storage Target &amp; Retention Cleanup
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Choose Cloudflare R2, Cloudinary (cloudinary.com), Amazon S3, Google Cloud Storage, Backblaze B2, DigitalOcean Spaces, Azure Blob, UploadThing, VPS Local, or DB Inline.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
          <label className="space-y-1 sm:col-span-2">
            <span className="font-semibold text-[var(--text-secondary)]">Upload Storage Destination</span>
            <select
              value={storagePolicy.target}
              onChange={(e) =>
                setStoragePolicy({
                  ...storagePolicy,
                  target: e.target.value as StorageTarget,
                })
              }
              className="glass-inset-panel w-full px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
            >
              {(Object.keys(STORAGE_PROVIDER_META) as StorageTarget[]).map((k) => (
                <option key={k} value={k}>
                  {STORAGE_PROVIDER_META[k].label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="font-semibold text-[var(--text-secondary)]">Auto-Delete Retention (Hours)</span>
            <input
              type="number"
              min={1}
              max={720}
              required
              value={storagePolicy.retentionHours}
              onChange={(e) =>
                setStoragePolicy({
                  ...storagePolicy,
                  retentionHours: Number(e.target.value) || 48,
                })
              }
              className="glass-inset-panel w-full px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
            />
          </label>
        </div>

        {/* Provider-specific fields */}
        <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-3">
          {STORAGE_PROVIDER_META[storagePolicy.target].usesBucket ? (
            <label className="space-y-1">
              <span className="font-semibold text-[var(--text-secondary)]">
                {storagePolicy.target === 'AZURE_BLOB' ? 'Container Name' : 'Bucket Name'}
              </span>
              <input
                type="text"
                value={storagePolicy.bucket ?? ''}
                onChange={(e) => setStoragePolicy({ ...storagePolicy, bucket: e.target.value })}
                placeholder="toolsphere-uploads"
                className="glass-inset-panel w-full px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
          ) : null}

          {STORAGE_PROVIDER_META[storagePolicy.target].usesEndpoint ? (
            <label className="space-y-1">
              <span className="font-semibold text-[var(--text-secondary)]">S3 Endpoint URL</span>
              <input
                type="text"
                value={storagePolicy.endpoint ?? ''}
                onChange={(e) => setStoragePolicy({ ...storagePolicy, endpoint: e.target.value })}
                placeholder={
                  storagePolicy.target === 'BACKBLAZE_B2'
                    ? 'https://s3.us-west-004.backblazeb2.com'
                    : storagePolicy.target === 'DIGITALOCEAN_SPACES'
                      ? 'https://nyc3.digitaloceanspaces.com'
                      : 'https://<account>.r2.cloudflarestorage.com'
                }
                className="glass-inset-panel w-full px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
          ) : null}

          {storagePolicy.target === 'AWS_S3' ||
          storagePolicy.target === 'BACKBLAZE_B2' ||
          storagePolicy.target === 'DIGITALOCEAN_SPACES' ||
          storagePolicy.target === 'GCS' ? (
            <label className="space-y-1">
              <span className="font-semibold text-[var(--text-secondary)]">Region</span>
              <input
                type="text"
                value={storagePolicy.region ?? ''}
                onChange={(e) => setStoragePolicy({ ...storagePolicy, region: e.target.value })}
                placeholder="us-east-1"
                className="glass-inset-panel w-full px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
          ) : null}

          {storagePolicy.target !== 'DB_INLINE' && storagePolicy.target !== 'VPS_LOCAL' ? (
            <label className="space-y-1">
              <span className="font-semibold text-[var(--text-secondary)]">
                {storagePolicy.target === 'CLOUDINARY' ? 'Cloudinary Folder / Upload Prefix' : 'Key Prefix / Folder'}
              </span>
              <input
                type="text"
                value={storagePolicy.folder ?? ''}
                onChange={(e) => setStoragePolicy({ ...storagePolicy, folder: e.target.value })}
                placeholder="toolsphere"
                className="glass-inset-panel w-full px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
          ) : null}

          {storagePolicy.target !== 'DB_INLINE' && storagePolicy.target !== 'VPS_LOCAL' ? (
            <label className="space-y-1 sm:col-span-2">
              <span className="font-semibold text-[var(--text-secondary)]">Public CDN Base URL (optional)</span>
              <input
                type="text"
                value={storagePolicy.publicBaseUrl ?? ''}
                onChange={(e) => setStoragePolicy({ ...storagePolicy, publicBaseUrl: e.target.value })}
                placeholder={
                  storagePolicy.target === 'CLOUDINARY'
                    ? 'https://res.cloudinary.com/<cloud-name>'
                    : 'https://cdn.toolsphere.app'
                }
                className="glass-inset-panel w-full px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
          ) : null}

          {storagePolicy.target === 'VPS_LOCAL' ? (
            <label className="space-y-1 sm:col-span-3">
              <span className="font-semibold text-[var(--text-secondary)]">VPS Local Upload Path</span>
              <input
                type="text"
                value={storagePolicy.vpsLocalPath}
                onChange={(e) =>
                  setStoragePolicy({ ...storagePolicy, vpsLocalPath: e.target.value })
                }
                className="glass-inset-panel w-full px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
              />
            </label>
          ) : null}
        </div>

        {/* Dynamic hint + required Vault key status pills */}
        <div className="glass-inset-panel p-3.5 text-xs space-y-2">
          <div className="text-[var(--text-secondary)]">
            {STORAGE_PROVIDER_META[storagePolicy.target].hint}
          </div>
          {STORAGE_PROVIDER_META[storagePolicy.target].vaultKeys.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-[var(--text-secondary)]">Vault Keys:</span>
              {STORAGE_PROVIDER_META[storagePolicy.target].vaultKeys.map((keyName) => {
                const isSet = Boolean(vault?.keys.find((k) => k.key === keyName)?.configured);
                return (
                  <span
                    key={keyName}
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold ${
                      isSet
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {isSet ? '✓' : '○'} {keyName}
                  </span>
                );
              })}
            </div>
          ) : null}
        </div>

        <button type="submit" disabled={savingStorage} className="btn-sovereign px-5 py-2 text-xs">
          {savingStorage ? 'Saving Policy…' : 'Save Storage & Retention Policy'}
        </button>
      </form>

      {/* 4. AES-256-GCM Secret Vault Rotation */}
      <form onSubmit={handleSaveSecret} className="pearl-card space-y-4 p-6">
        <div>
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            4. Rotate or Store Encrypted Platform Secret
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            Secrets are encrypted with AES-256-GCM before being persisted in PostgreSQL.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--text-secondary)]">Key Identifier</span>
            <select
              value={selectedKey}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="glass-inset-panel w-full px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
            >
              {vault.keys.map((k) => (
                <option key={k.key} value={k.key}>
                  {k.key} — {k.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span className="font-semibold text-[var(--text-secondary)]">New Secret Value</span>
            <input
              type="password"
              required
              value={secretValue}
              onChange={(e) => setSecretValue(e.target.value)}
              placeholder="Paste new secret value..."
              className="glass-inset-panel w-full px-3 py-2 font-mono text-xs text-[var(--text-primary)]"
            />
          </label>
        </div>

        <button type="submit" disabled={savingSecret} className="btn-sovereign px-5 py-2 text-xs">
          {savingSecret ? 'Encrypting…' : 'Encrypt & Commit to Vault'}
        </button>
      </form>

      {/* 5. Stored Encrypted Keys Table */}
      <div className="pearl-card overflow-x-auto">
        <table className="glass-table w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-[var(--text-muted)]">
              <th className="px-4 py-3">Key Name</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Masked Preview</th>
              <th className="px-4 py-3">Updated</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {vault.keys.map((row) => (
              <tr key={row.key}>
                <td className="px-4 py-3 font-mono font-semibold text-[var(--text-primary)]">
                  <div>{row.key}</div>
                  <div className="font-sans text-[11px] font-normal text-[var(--text-muted)]">
                    {row.label}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-[#0071e7]/10 px-2 py-0.5 text-[10px] font-bold text-[#0071e7] dark:text-[#4da3ff]">
                    {row.group}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      row.source === 'vault'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                        : row.source === 'env'
                          ? 'bg-sky-500/15 text-sky-700 dark:text-sky-400'
                          : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {row.source}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-emerald-700 dark:text-emerald-400">
                  {row.masked ?? '—'}
                </td>
                <td className="px-4 py-3 font-mono text-[var(--text-muted)]">
                  {row.updatedAt ? new Date(row.updatedAt).toLocaleString() : '—'}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyKey === row.key || !row.configured}
                      onClick={() => void handleTestKey(row.key)}
                      className="cursor-pointer rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-1 text-[11px] font-semibold hover:border-[var(--ui-primary)] disabled:opacity-40"
                    >
                      {busyKey === row.key ? 'Testing…' : 'Test'}
                    </button>
                    {row.source === 'vault' ? (
                      <button
                        type="button"
                        disabled={busyKey === row.key}
                        onClick={() => setClearTarget(row)}
                        className="cursor-pointer rounded-full px-3 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-500/10 dark:text-rose-400"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AdminConfirmModal
        open={Boolean(clearTarget)}
        title="Delete Vault Secret?"
        description={`Permanently remove "${clearTarget?.key ?? ''}" from the Encrypted Secret Vault? Integrations depending on this key will stop working immediately.`}
        confirmLabel="Remove Secret"
        onConfirm={() => {
          if (clearTarget) void handleClearKey(clearTarget);
        }}
        onCancel={() => setClearTarget(null)}
      />
    </div>
  );
}
