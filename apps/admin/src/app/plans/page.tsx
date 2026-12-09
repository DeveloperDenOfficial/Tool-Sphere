import { PLAN_FILE_LIMITS } from '@toolsphere/types';
import { Badge } from '@toolsphere/ui';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Plans & Limits' };

const MB = 1024 * 1024;

export default function AdminPlansPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-hairline pb-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">Plans, Limits &amp; Billing</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Paddle (Merchant of Record) adapter active. All monetary values stored in integer minor units.
        </p>
      </div>

      <div className="overflow-x-auto rounded-md border border-hairline bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
              <th className="px-4 py-2.5">Tier</th>
              <th className="px-4 py-2.5">PDF Limit</th>
              <th className="px-4 py-2.5">Image Limit</th>
              <th className="px-4 py-2.5">Mobile Cap</th>
              <th className="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody>
            {(['GUEST', 'FREE', 'PRO'] as const).map((tier) => {
              const lim = PLAN_FILE_LIMITS[tier];
              return (
                <tr key={tier} className="border-b border-hairline last:border-none">
                  <td className="px-4 py-3 font-mono font-semibold">{tier}</td>
                  <td className="px-4 py-3 font-mono">{lim.pdfMaxBytes / MB} MB</td>
                  <td className="px-4 py-3 font-mono">
                    {lim.imageMaxBytes / MB} MB / {lim.imageMaxMegapixels} MP
                  </td>
                  <td className="px-4 py-3 font-mono">{lim.mobileMaxBytes / MB} MB</td>
                  <td className="px-4 py-3">
                    <Badge tone="teal">Active</Badge>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
