import { Badge, Button } from '@toolsphere/ui';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'CMS & Redirects' };

export default function AdminCmsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">CMS Pages &amp; Redirects</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Manage legal pages, documentation, help articles, and 301/302 URL redirects.
          </p>
        </div>
        <Button variant="primary" size="sm">
          New CMS Page
        </Button>
      </div>

      <div className="overflow-x-auto rounded-md border border-hairline bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
              <th className="px-4 py-2.5">Slug</th>
              <th className="px-4 py-2.5">Title</th>
              <th className="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-hairline">
              <td className="px-4 py-3 font-mono text-xs">/legal/terms</td>
              <td className="px-4 py-3 font-medium">Terms of Service</td>
              <td className="px-4 py-3"><Badge>Mandatory Pre-Launch</Badge></td>
            </tr>
            <tr className="border-b border-hairline">
              <td className="px-4 py-3 font-mono text-xs">/legal/privacy</td>
              <td className="px-4 py-3 font-medium">Privacy Policy</td>
              <td className="px-4 py-3"><Badge>Mandatory Pre-Launch</Badge></td>
            </tr>
            <tr>
              <td className="px-4 py-3 font-mono text-xs">/legal/acceptable-use</td>
              <td className="px-4 py-3 font-medium">Acceptable Use Policy</td>
              <td className="px-4 py-3"><Badge>Mandatory Pre-Launch</Badge></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
