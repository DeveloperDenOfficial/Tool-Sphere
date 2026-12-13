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
      <Notice
        tone="info"
        title="Sign in required"
        action={
          <Link href="/login">
            <Button size="sm" variant="primary">Sign In</Button>
          </Link>
        }
      >
        Sign in with an admin account to manage plans and pricing.
      </Notice>
    );
  }

  return (
    <div className="space-y-5">
      <div className="pearl-card p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#0071e7]/12 text-[#0071e7] text-[10px] font-bold uppercase tracking-wider">
            Billing &amp; Monetization
          </span>
          <h1 className="text-xl font-semibold text-[var(--fg)] tracking-tight mt-1">
            Plans, Limits &amp; Subscriptions
          </h1>
          <p className="text-xs text-[var(--fg-muted)] mt-0.5">
            Manage tier pricing, upload/run quotas, and active Paddle MoR workspace subscriptions.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setTab('plans')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === 'plans'
                ? 'bg-[#0071e7] text-white'
                : 'glass-inset-panel text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            Plans ({plans.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('subscriptions')}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === 'subscriptions'
                ? 'bg-[#0071e7] text-white'
                : 'glass-inset-panel text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            Subscriptions ({subTotal})
          </button>
        </div>
      </div>

      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}

      {tab === 'plans' ? (
        <div className="pearl-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="glass-table w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-3 py-3">Monthly</th>
                  <th className="px-3 py-3">Annual</th>
                  <th className="px-3 py-3">Subscribers</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center font-mono text-[var(--fg-muted)]">
                      Loading plans...
                    </td>
                  </tr>
                ) : (
                  plans.map((p) => (
                    <tr key={p.id} className="hover:bg-[#0071e7]/5 transition-colors">
                      <td className="px-4 py-3 font-semibold text-[var(--fg)]">
                        {p.name}{' '}
                        <span className="font-mono text-[10px] text-[var(--fg-muted)]">({p.tier})</span>
                      </td>
                      <td className="px-3 py-3 font-mono text-[var(--fg)]">
                        {p.currency} {(p.monthlyPriceMinor / 100).toFixed(2)}
                      </td>
                      <td className="px-3 py-3 font-mono text-[var(--fg)]">
                        {p.currency} {(p.annualPriceMinor / 100).toFixed(2)}
                      </td>
                      <td className="px-3 py-3 font-mono text-[var(--fg)]">{p._count.subscriptions}</td>
                      <td className="px-3 py-3">
                        <Badge tone={p.isActive ? 'teal' : 'neutral'}>{p.isActive ? 'ACTIVE' : 'DISABLED'}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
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
                          className="rounded-full bg-[#0071e7]/12 px-3 py-1 text-[11px] font-semibold text-[#0071e7] hover:bg-[#0071e7]/20 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleActive(p)}
                          className="rounded-full glass-inset-panel px-3 py-1 text-[11px] font-semibold text-[var(--fg)] cursor-pointer"
                        >
                          {p.isActive ? 'Disable' : 'Enable'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="pearl-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="glass-table w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
                  <th className="px-4 py-3">Workspace / Owner</th>
                  <th className="px-3 py-3">Plan</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Period End</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {subs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-[var(--fg-muted)]">
                      No subscriptions recorded yet.
                    </td>
                  </tr>
                ) : (
                  subs.map((s) => (
                    <tr key={s.id} className="hover:bg-[#0071e7]/5">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[var(--fg)]">{s.workspace.owner.displayName}</div>
                        <div className="font-mono text-[10px] text-[var(--fg-muted)]">{s.workspace.owner.email}</div>
                      </td>
                      <td className="px-3 py-3 font-mono text-[var(--fg)]">
                        {s.plan.name} ({s.plan.tier})
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={s.status === 'ACTIVE' ? 'teal' : 'neutral'}>{s.status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[var(--fg-muted)]">
                        {s.currentPeriodEnd ? new Date(s.currentPeriodEnd).toLocaleDateString() : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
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
        <form onSubmit={(e) => void savePlanEdit(e)} className="pearl-card p-6 space-y-4">
          <h2 className="text-sm font-bold text-[var(--fg)]">Edit Plan: {editing.name}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Plan Name</span>
              <input
                type="text"
                required
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full rounded-lg glass-inset-panel px-3 py-2 text-xs text-[var(--fg)]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Monthly (USD)</span>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={editing.monthlyUsd}
                onChange={(e) => setEditing({ ...editing, monthlyUsd: e.target.value })}
                className="w-full rounded-lg glass-inset-panel px-3 py-2 font-mono text-xs text-[var(--fg)]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Annual (USD)</span>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={editing.annualUsd}
                onChange={(e) => setEditing({ ...editing, annualUsd: e.target.value })}
                className="w-full rounded-lg glass-inset-panel px-3 py-2 font-mono text-xs text-[var(--fg)]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Max PDF (MB)</span>
              <input
                type="number"
                min="1"
                required
                value={editing.maxPdfMb}
                onChange={(e) => setEditing({ ...editing, maxPdfMb: e.target.value })}
                className="w-full rounded-lg glass-inset-panel px-3 py-2 font-mono text-xs text-[var(--fg)]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Max Image (MB)</span>
              <input
                type="number"
                min="1"
                required
                value={editing.maxImageMb}
                onChange={(e) => setEditing({ ...editing, maxImageMb: e.target.value })}
                className="w-full rounded-lg glass-inset-panel px-3 py-2 font-mono text-xs text-[var(--fg)]"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-[var(--fg-muted)]">Max Daily Runs</span>
              <input
                type="number"
                min="1"
                required
                value={editing.maxDailyRuns}
                onChange={(e) => setEditing({ ...editing, maxDailyRuns: e.target.value })}
                className="w-full rounded-lg glass-inset-panel px-3 py-2 font-mono text-xs text-[var(--fg)]"
              />
            </label>
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="btn-sovereign px-5 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Plan'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-full glass-inset-panel px-4 py-1.5 text-xs font-semibold text-[var(--fg)] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
