import { LAUNCH_TOOL_METADATA } from '@toolsphere/tools';
import { Badge } from '@toolsphere/ui';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Tool Registry' };

export default function AdminRegistryPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Central Tool Registry</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Canonical tool configurations. Arbitrary executable code in config is strictly prohibited.
          </p>
        </div>
        <Badge tone="teal" className="font-mono">
          {LAUNCH_TOOL_METADATA.length} TOOLS
        </Badge>
      </div>

      <div className="overflow-x-auto rounded-md border border-hairline bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
              <th className="px-4 py-2.5">Canonical ID</th>
              <th className="px-4 py-2.5">Name</th>
              <th className="px-4 py-2.5">Category</th>
              <th className="px-4 py-2.5">Execution</th>
              <th className="px-4 py-2.5">Tier</th>
              <th className="px-4 py-2.5">Version</th>
            </tr>
          </thead>
          <tbody>
            {LAUNCH_TOOL_METADATA.map((tool) => (
              <tr key={tool.canonicalId} className="border-b border-hairline last:border-none hover:bg-inset">
                <td className="px-4 py-2.5 font-mono text-xs">{tool.canonicalId}</td>
                <td className="px-4 py-2.5 font-semibold">{tool.name}</td>
                <td className="px-4 py-2.5 text-ink-muted">{tool.categorySlug}</td>
                <td className="px-4 py-2.5">
                  <Badge tone={tool.executionMethod === 'SERVER' ? 'signal' : 'teal'}>
                    {tool.executionMethod}
                  </Badge>
                </td>
                <td className="px-4 py-2.5 font-mono text-xs">{tool.accessTier}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{tool.version}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
