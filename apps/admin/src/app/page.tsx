import { LAUNCH_CATEGORIES, LAUNCH_TOOL_METADATA } from '@toolsphere/tools';
import { Badge } from '@toolsphere/ui';
import Link from 'next/link';

export default function AdminOverviewPage() {
  const indexableCats = LAUNCH_CATEGORIES.filter(
    (c) => LAUNCH_TOOL_METADATA.filter((t) => t.categorySlug === c.slug).length >= c.minToolsToShow,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">System Overview</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Platform health, registry status, and read-only storage telemetry.
          </p>
        </div>
        <Badge tone="teal" className="font-mono">
          RBAC + AUDIT ACTIVE
        </Badge>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-md border border-hairline bg-surface p-4">
          <div className="text-xs font-semibold uppercase text-ink-muted">Tool Registry</div>
          <div className="mt-1 font-mono text-2xl font-bold">{LAUNCH_TOOL_METADATA.length}</div>
          <Link href="/registry" className="mt-2 inline-block text-xs font-semibold text-signal-text hover:underline">
            Manage tools →
          </Link>
        </div>
        <div className="rounded-md border border-hairline bg-surface p-4">
          <div className="text-xs font-semibold uppercase text-ink-muted">Indexable Categories</div>
          <div className="mt-1 font-mono text-2xl font-bold">
            {indexableCats.length} / {LAUNCH_CATEGORIES.length}
          </div>
          <div className="mt-2 text-xs text-ink-muted">&ge; 5 live tools rule</div>
        </div>
        <div className="rounded-md border border-hairline bg-surface p-4">
          <div className="text-xs font-semibold uppercase text-ink-muted">Object Storage (R2)</div>
          <div className="mt-1 font-mono text-lg font-bold">Read-Only</div>
          <div className="mt-2 text-xs text-ink-muted">Env-configured S3 adapter</div>
        </div>
        <div className="rounded-md border border-hairline bg-surface p-4">
          <div className="text-xs font-semibold uppercase text-ink-muted">Payment Provider</div>
          <div className="mt-1 font-mono text-lg font-bold">Paddle MoR</div>
          <Link href="/plans" className="mt-2 inline-block text-xs font-semibold text-signal-text hover:underline">
            Plans &amp; limits →
          </Link>
        </div>
      </div>
    </div>
  );
}
