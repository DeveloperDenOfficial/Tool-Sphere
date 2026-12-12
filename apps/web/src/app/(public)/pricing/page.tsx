import { Badge, Button } from '@toolsphere/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { PricingUpgradeButton } from '@/components/PricingUpgradeButton';
import { fetchLiveCatalog, getServerApiBase } from '@/lib/publicCatalog';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Free and Pro plans for Tool Sphere.',
  alternates: { canonical: '/pricing' },
};

interface PublicPlanRow {
  readonly code: string;
  readonly tier: string;
  readonly name: string;
  readonly monthlyPriceMinor: number;
  readonly annualPriceMinor: number;
  readonly currency: string;
  readonly limitsJson?: Record<string, number>;
}

async function fetchLivePlans(): Promise<{ plans: PublicPlanRow[]; liveToolCount: number | null }> {
  try {
    const res = await fetch(`${getServerApiBase()}/registry/plans`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return { plans: [], liveToolCount: null };
    const data = (await res.json()) as { plans?: PublicPlanRow[]; liveToolCount?: number };
    return {
      plans: Array.isArray(data.plans) ? data.plans : [],
      liveToolCount: typeof data.liveToolCount === 'number' ? data.liveToolCount : null,
    };
  } catch {
    return { plans: [], liveToolCount: null };
  }
}

export default async function PricingPage() {
  const [catalog, planData] = await Promise.all([fetchLiveCatalog(), fetchLivePlans()]);
  const toolCount = planData.liveToolCount ?? catalog.tools.length;
  const freePlan = planData.plans.find((p) => p.tier === 'FREE');
  const proPlan = planData.plans.find((p) => p.tier === 'PRO');

  const freePdfMb = Math.round((freePlan?.limitsJson?.maxPdfBytes ?? 25 * 1024 * 1024) / (1024 * 1024));
  const freeImgMb = Math.round((freePlan?.limitsJson?.maxImageBytes ?? 15 * 1024 * 1024) / (1024 * 1024));
  const freeRuns = freePlan?.limitsJson?.maxDailyRuns ?? 50;

  const proPdfMb = Math.round((proPlan?.limitsJson?.maxPdfBytes ?? 100 * 1024 * 1024) / (1024 * 1024));
  const proImgMb = Math.round((proPlan?.limitsJson?.maxImageBytes ?? 50 * 1024 * 1024) / (1024 * 1024));
  const proRuns = proPlan?.limitsJson?.maxDailyRuns ?? 500;

  const proPriceLabel =
    proPlan && proPlan.monthlyPriceMinor > 0
      ? `${proPlan.currency} ${(proPlan.monthlyPriceMinor / 100).toFixed(2)} / month`
      : 'Pricing configured in Admin & Paddle';

  return (
    <div className="space-y-6">
      <div className="border-b border-hairline pb-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">Plans &amp; Limits</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Core browser tools stay free with clean exports. Upgrade for higher file limits and batch workflows.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-md border border-hairline bg-surface p-6">
          <div>
            <h2 className="font-display text-xl font-bold">{freePlan?.name ?? 'Free'}</h2>
            <p className="mt-1 font-mono text-2xl font-semibold">
              $0 <span className="text-sm font-normal text-ink-muted">/ month</span>
            </p>
            <ul className="mt-4 space-y-2 text-sm text-ink-muted">
              <li>All {toolCount} live tools included</li>
              <li>{freePdfMb} MB PDF limit · {freeImgMb} MB image limit</li>
              <li>{freeRuns} daily server runs · Saved history &amp; favorites</li>
            </ul>
          </div>
          <div className="mt-6">
            <Link href="/auth">
              <Button variant="secondary">Get Started Free</Button>
            </Link>
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-md border border-teal bg-surface p-6">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">{proPlan?.name ?? 'Pro'}</h2>
              <Badge tone="teal">Paddle MoR</Badge>
            </div>
            <p className="mt-1 font-mono text-lg font-semibold text-ink-primary">{proPriceLabel}</p>
            <ul className="mt-4 space-y-2 text-sm text-ink-muted">
              <li>{proPdfMb} MB PDF limit · {proImgMb} MB image limit</li>
              <li>{proRuns} daily server runs &amp; batch workflows</li>
              <li>Priority server processing &amp; clean exports</li>
            </ul>
          </div>
          <div className="mt-6">
            <PricingUpgradeButton />
          </div>
        </div>
      </div>
    </div>
  );
}
