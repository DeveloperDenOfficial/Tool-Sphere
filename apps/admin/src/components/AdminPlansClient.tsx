'use client';

import { Badge, Button, Notice } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/adminApi';

interface PlanRow {
  readonly id: string;
  readonly code: string;
  readonly tier: string;
  readonly name: string;
  readonly monthlyPriceMinor: number;
  readonly annualPriceMinor: number;
  readonly currency: string;
  readonly isActive: boolean;
  readonly _count: { subscriptions: number };
}

export function AdminPlansClient() {
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [unauth, setUnauth] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    setUnauth(false);
    try {
      const data = await adminFetch<{ plans: PlanRow[] }>('/admin/plans');
      setPlans(data.plans);
    } catch (err) {
      if ((err as { status?: number }).status === 401 || (err as { status?: number }).status === 403) {
        setUnauth(true);
      } else {
        setError(err instanceof Error ? err.message : 'Failed to load plans.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleActive(plan: PlanRow) {
    await adminFetch(`/admin/plans/${plan.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !plan.isActive }),
    });
    await load();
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
      {error ? <Notice tone="error" title="Error">{error}</Notice> : null}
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
                    <Button size="sm" onClick={() => void toggleActive(p)}>
                      {p.isActive ? 'Disable' : 'Enable'}
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
