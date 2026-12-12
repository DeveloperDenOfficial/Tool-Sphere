'use client';

import { ADMIN_MAX_PAGE_SIZE, Badge, Button, Notice, PaginationBar } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';
import { pushAdminToast } from './AdminToastHost';

interface PlanRow {
  readonly id: string;
  readonly code: string;
  readonly tier: string;
  readonly name: string;
  readonly monthlyPriceMinor: number;
  readonly annualPriceMinor: number;
  readonly currency: string;
  readonly isActive: boolean;
  readonly limitsJson?: Record<string, unknown>;
  readonly _count: { subscriptions: number };
}

interface SubscriptionRow {
  readonly id: string;
  readonly status: string;
  readonly providerSubscriptionId: string | null;
  readonly currentPeriodEnd: string | null;
  readonly createdAt: string;
  readonly plan: { readonly code: string; readonly name: string; readonly tier: string };
  readonly workspace: {
    readonly id: string;
    readonly name: string;
    readonly owner: { readonly email: string; readonly displayName: string };
  };
}

export function AdminPlansClient() {
  const [tab, setTab] = useState<'plans' | 'subscriptions'>('plans');
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [subs, setSubs] = useState<SubscriptionRow[]>([]);
  const [subTotal, setSubTotal] = useState(0);
  const [subPage, setSubPage] = useState(1);
  const [editing, setEditing] = useState<{
    id: string;
    name: string;
    monthlyUsd: string;
    annualUsd: string;
    maxPdfMb: string;
    maxImageMb: string;
    maxDailyRuns: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const [pRes, sRes] = await Promise.all([
        adminFetch<{ plans: PlanRow[] }>('/admin/plans'),
        adminFetch<{ subscriptions: SubscriptionRow[]; total: number }>(
          `/admin/subscriptions?page=${subPage}&pageSize=${ADMIN_MAX_PAGE_SIZE}`,
        ),
      ]);
      setPlans(pRes.plans);
      setSubs(sRes.subscriptions);
      setSubTotal(sRes.total);
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load plans.');
      }
    } finally {
      setLoading(false);
    }
  }, [subPage]);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleActive(plan: PlanRow) {
    try {
      await adminFetch(`/admin/plans/${plan.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !plan.isActive }),
      });
      pushAdminToast('success', `Plan ${plan.name} ${plan.isActive ? 'disabled' : 'enabled'}.`);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to update plan.');
    }
  }

  async function savePlanEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const original = plans.find((p) => p.id === editing.id);
      const nextLimits = {
        ...(original?.limitsJson ?? {}),
        maxPdfBytes: Math.max(1, Math.round(Number(editing.maxPdfMb) * 1024 * 1024)),
        maxImageBytes: Math.max(1, Math.round(Number(editing.maxImageMb) * 1024 * 1024)),
        maxDailyRuns: Math.max(1, Math.round(Number(editing.maxDailyRuns))),
      };
      await adminFetch(`/admin/plans/${editing.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: editing.name.trim(),
          monthlyPriceMinor: Math.max(0, Math.round(Number(editing.monthlyUsd) * 100)),
          annualPriceMinor: Math.max(0, Math.round(Number(editing.annualUsd) * 100)),
          limitsJson: nextLimits,
        }),
      });
      pushAdminToast('success', 'Plan configuration saved.');
      setEditing(null);
      await load();
    } catch (err) {
      pushAdminToast('error', err instanceof Error ? err.message : 'Failed to save plan.');
    } finally {
      setSaving(false);
    }
  }

  if (unauth) {
    return (
      <Notice tone="info" title="Sign in required" action={<Link href="/login"><Button size="sm" variant="primary">Sign In</Button></Link>}>
        Sign in with an admin account to manage plans and pricing.
      </Notice>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={tab === 'plans' ? 'primary' : 'secondary'} onClick={() => setTab('plans')}>
          Plans ({plans.length})
        </Button>
        <Button size="sm" variant={tab === 'subscriptions' ? 'primary' : 'secondary'} onClick={() => setTab('subscriptions')}>
          Subscriptions ({subTotal})
        </Button>
      </div>

      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      {tab === 'plans' ? (
        <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-2.5">Plan</th>
                <th className="px-4 py-2.5">Monthly</th>
                <th className="px-4 py-2.5">Annual</th>
                <th className="px-4 py-2.5">Subscribers</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-6 text-center font-mono text-xs text-ink-muted">Loading plans...</td></tr>
              ) : (
                plans.map((p) => (
                  <tr key={p.id} className="border-b border-hairline last:border-none">
                    <td className="px-4 py-3 font-semibold">{p.name} <span className="font-mono text-xs text-ink-muted">({p.tier})</span></td>
                    <td className="px-4 py-3 font-mono text-xs">{p.currency} {(p.monthlyPriceMinor / 100).toFixed(2)}</td>
                    <td className="px-4 py-3 font-mono text-xs">{p.currency} {(p.annualPriceMinor / 100).toFixed(2)}</td>
                    <td className="px-4 py-3 font-mono text-xs">{p._count.subscriptions}</td>
                    <td className="px-4 py-3"><Badge tone={p.isActive ? 'teal' : 'neutral'}>{p.isActive ? 'ACTIVE' : 'DISABLED'}</Badge></td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            const lim = (p.limitsJson ?? {}) as Record<string, number>;
                            setEditing({
                              id: p.id,
                              name: p.name,
                              monthlyUsd: (p.monthlyPriceMinor / 100).toFixed(2),
                              annualUsd: (p.annualPriceMinor / 100).toFixed(2),
                              maxPdfMb: String(Math.round((lim.maxPdfBytes ?? 25 * 1024 * 1024) / (1024 * 1024))),
                              maxImageMb: String(Math.round((lim.maxImageBytes ?? 15 * 1024 * 1024) / (1024 * 1024))),
                              maxDailyRuns: String(lim.maxDailyRuns ?? 50),
                            });
                          }}
                        >
                          Edit
                        </Button>
                        <Button size="sm" onClick={() => void toggleActive(p)}>
                          {p.isActive ? 'Disable' : 'Enable'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-hairline bg-surface">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
                <th className="px-4 py-2.5">Workspace / Owner</th>
                <th className="px-4 py-2.5">Plan</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Period End</th>
              </tr>
            </thead>
            <tbody>
              {subs.length === 0 ? (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-xs text-ink-muted">No subscriptions recorded yet.</td></tr>
              ) : (
                subs.map((s) => (
                  <tr key={s.id} className="border-b border-hairline last:border-none">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold">{s.workspace.owner.displayName}</div>
                      <div className="font-mono text-xs text-ink-muted">{s.workspace.owner.email}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-xs">{s.plan.name} ({s.plan.tier})</td>
                    <td className="px-4 py-2.5"><Badge tone={s.status === 'ACTIVE' ? 'teal' : 'neutral'}>{s.status}</Badge></td>
                    <td className="px-4 py-2.5 font-mono text-xs text-ink-muted">
                      {s.currentPeriodEnd ? new Date(s.currentPeriodEnd).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <PaginationBar
            page={subPage}
            pageSize={ADMIN_MAX_PAGE_SIZE}
            totalCount={subTotal}
            loading={loading}
            onPageChange={setSubPage}
          />
        </div>
      )}

      {editing ? (
        <form onSubmit={savePlanEdit} className="grid grid-cols-1 gap-3 rounded-xl border border-hairline bg-surface p-4 sm:grid-cols-3">
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink-muted">Plan Name</span>
            <input type="text" required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="w-full rounded-md border border-hairline bg-inset px-2.5 py-1.5 text-sm" />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink-muted">Monthly (USD)</span>
            <input type="number" step="0.01" min="0" required value={editing.monthlyUsd} onChange={(e) => setEditing({ ...editing, monthlyUsd: e.target.value })} className="w-full rounded-md border border-hairline bg-inset px-2.5 py-1.5 font-mono text-sm" />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink-muted">Annual (USD)</span>
            <input type="number" step="0.01" min="0" required value={editing.annualUsd} onChange={(e) => setEditing({ ...editing, annualUsd: e.target.value })} className="w-full rounded-md border border-hairline bg-inset px-2.5 py-1.5 font-mono text-sm" />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink-muted">Max PDF (MB)</span>
            <input type="number" min="1" required value={editing.maxPdfMb} onChange={(e) => setEditing({ ...editing, maxPdfMb: e.target.value })} className="w-full rounded-md border border-hairline bg-inset px-2.5 py-1.5 font-mono text-sm" />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink-muted">Max Image (MB)</span>
            <input type="number" min="1" required value={editing.maxImageMb} onChange={(e) => setEditing({ ...editing, maxImageMb: e.target.value })} className="w-full rounded-md border border-hairline bg-inset px-2.5 py-1.5 font-mono text-sm" />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-semibold text-ink-muted">Max Daily Runs</span>
            <input type="number" min="1" required value={editing.maxDailyRuns} onChange={(e) => setEditing({ ...editing, maxDailyRuns: e.target.value })} className="w-full rounded-md border border-hairline bg-inset px-2.5 py-1.5 font-mono text-sm" />
          </label>
          <div className="flex gap-2 sm:col-span-3">
            <Button size="sm" variant="primary" type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save Plan'}</Button>
            <Button size="sm" variant="secondary" type="button" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
