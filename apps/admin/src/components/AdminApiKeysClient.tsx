'use client';

import { Badge, Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { AdminConfirmModal } from './AdminConfirmModal';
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

export function AdminApiKeysClient() {
  const [data, setData] = useState<VaultResponse | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [clearTarget, setClearTarget] = useState<VaultKeyRow | null>(null);
  const [unauth, setUnauth] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const res = await adminFetch<VaultResponse>('/admin/settings/vault');
      setData(res);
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
    void load();
  }, [load]);

  async function saveKey(keyName: string) {
    const val = (drafts[keyName] ?? '').trim();
    if (!val) {
      pushAdminToast('info', 'Enter a secret value before saving.');
      return;
    }
    setBusyKey(keyName);
    try {
      const res = await adminFetch<VaultResponse>(`/admin/settings/vault/${encodeURIComponent(keyName)}`, {
        method: 'PUT',
        body: JSON.stringify({ value: val }),
      });
      setData(res);
      setDrafts((prev) => ({ ...prev, [keyName]: '' }));
      pushAdminToast('success', `${keyName} encrypted and saved in vault.`);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save key.');
    } finally {
      setBusyKey(null);
    }
  }

  async function testKey(keyName: string) {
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

  async function clearKey(row: VaultKeyRow) {
    setBusyKey(row.key);
    try {
      const res = await adminFetch<VaultResponse>(`/admin/settings/vault/${encodeURIComponent(row.key)}`, {
        method: 'DELETE',
      });
      setData(res);
      pushAdminToast('success', `${row.key} removed from vault.`);
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to clear key.');
    } finally {
      setBusyKey(null);
      setClearTarget(null);
    }
  }

  if (unauth) {
    return (
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in with a Super Admin or configured Admin account to manage encrypted API keys.
      </Notice>
    );
  }

  if (loading || !data) {
    return <div className="h-80 animate-pulse rounded-2xl border border-hairline bg-surface" />;
  }

  const groups = Array.from(new Set(data.keys.map((k) => k.group)));

  return (
    <div className="space-y-6">
      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      {!data.encryptionReady ? (
        <Notice tone="error" title="Encryption Master Key Required">
          Set <code>SETTINGS_ENCRYPTION_KEY</code> (or <code>TOTP_ENCRYPTION_KEY</code>, min 16 characters) in your API environment to encrypt and save secrets safely inside the vault.
        </Notice>
      ) : (
        <Notice tone="info" title="AES-256-GCM Vault Active">
          Secrets are encrypted before storage and never returned in plaintext. Existing environment variables remain active as fallback.
        </Notice>
      )}

      {groups.map((group) => (
        <section key={group} className="overflow-hidden rounded-2xl border border-hairline bg-surface">
          <div className="border-b border-hairline px-5 py-3.5 font-display text-sm font-bold text-ink-primary">
            {group}
          </div>
          <div className="divide-y divide-hairline">
            {data.keys
              .filter((k) => k.group === group)
              .map((row) => (
                <div key={row.key} className="flex flex-col gap-3 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-ink-primary">{row.label}</span>
                      <Badge tone={row.source === 'vault' ? 'teal' : row.source === 'env' ? 'neutral' : 'signal'}>
                        {row.source === 'vault' ? 'Vault' : row.source === 'env' ? 'Env Fallback' : 'Not Set'}
                      </Badge>
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-ink-muted">
                      {row.key}
                      {row.masked ? ` · ${row.masked}` : ''}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="password"
                      autoComplete="new-password"
                      placeholder="Enter new value…"
                      value={drafts[row.key] ?? ''}
                      onChange={(e) => setDrafts((prev) => ({ ...prev, [row.key]: e.target.value }))}
                      className="w-full rounded-lg border border-hairline bg-inset px-3 py-1.5 font-mono text-xs text-ink-primary outline-none focus:border-[#2563EB] sm:w-64"
                    />
                    <Button
                      size="sm"
                      variant="primary"
                      disabled={busyKey === row.key || !data.encryptionReady}
                      onClick={() => void saveKey(row.key)}
                    >
                      {busyKey === row.key ? 'Saving...' : 'Save'}
                    </Button>
                    {row.configured ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyKey === row.key}
                        onClick={() => void testKey(row.key)}
                      >
                        Test
                      </Button>
                    ) : null}
                    {row.source === 'vault' ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyKey === row.key}
                        onClick={() => setClearTarget(row)}
                      >
                        Clear
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
          </div>
        </section>
      ))}

      <AdminConfirmModal
        open={Boolean(clearTarget)}
        title={`Remove ${clearTarget?.key ?? ''} from vault?`}
        description="The API will fall back to the environment variable if set, or treat this integration as unconfigured."
        confirmLabel="Remove Key"
        busy={Boolean(clearTarget && busyKey === clearTarget.key)}
        onCancel={() => setClearTarget(null)}
        onConfirm={() => {
          if (clearTarget) void clearKey(clearTarget);
        }}
      />
    </div>
  );
}
