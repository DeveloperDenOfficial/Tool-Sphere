import { Badge, Button } from '@toolsphere/ui';
import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Personal Workspace',
  robots: { index: false, follow: false },
};

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Personal Workspace</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Free Plan · <span className="font-mono">25 MB</span> PDF / <span className="font-mono">15 MB</span> Image caps
          </p>
        </div>
        <Link href="/pricing">
          <Button variant="primary" size="sm">
            Upgrade to Pro
          </Button>
        </Link>
      </div>

      <div className="overflow-x-auto rounded-md border border-hairline bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
              <th className="px-4 py-2.5">Workspace Resource</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-hairline">
              <td className="px-4 py-3 font-medium">Saved Items &amp; Favorites</td>
              <td className="px-4 py-3">
                <Badge tone="teal">Synced via API</Badge>
              </td>
              <td className="px-4 py-3">
                <Link href="/" className="text-xs font-semibold text-signal-text hover:underline">
                  Open Tool Index
                </Link>
              </td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-medium">Active Sessions &amp; TOTP 2FA</td>
              <td className="px-4 py-3">
                <Badge>Security</Badge>
              </td>
              <td className="px-4 py-3">
                <Link href="/auth" className="text-xs font-semibold text-signal-text hover:underline">
                  Manage Auth
                </Link>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
