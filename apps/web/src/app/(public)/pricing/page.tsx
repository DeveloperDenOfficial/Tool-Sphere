import { LAUNCH_TOOL_METADATA } from '@toolsphere/tools';
import { Badge, Button } from '@toolsphere/ui';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Free and Pro plans for Tool Sphere.',
  alternates: { canonical: '/pricing' },
};

export default function PricingPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-hairline pb-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">Plans &amp; Limits</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Core browser tools stay free with ordinary result exports. Upgrade for higher file limits and batch workflows.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-md border border-hairline bg-surface p-6">
          <div>
            <h2 className="font-display text-xl font-bold">Free</h2>
            <p className="mt-1 font-mono text-2xl font-semibold">$0 <span className="text-sm font-normal text-ink-muted">/ month</span></p>
            <ul className="mt-4 space-y-2 text-sm text-ink-muted">
              <li>All {LAUNCH_TOOL_METADATA.length} launch tools included</li>
              <li>25 MB PDF limit · 15 MB / 25 MP image limit</li>
              <li>50 daily server runs · Saved history &amp; favorites</li>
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
              <h2 className="font-display text-xl font-bold">Pro</h2>
              <Badge tone="teal">Paddle MoR</Badge>
            </div>
            <p className="mt-1 font-mono text-sm text-ink-muted">Launch pricing configured in Paddle before cutover</p>
            <ul className="mt-4 space-y-2 text-sm text-ink-muted">
              <li>100 MB PDF limit (50 MB mobile) · 50 MB / 64 MP image limit</li>
              <li>Batch processing &amp; unlimited saved history/presets</li>
              <li>Priority server processing &amp; ad-free experience</li>
            </ul>
          </div>
          <div className="mt-6">
            <Link href="/auth">
              <Button variant="primary">Upgrade to Pro</Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
