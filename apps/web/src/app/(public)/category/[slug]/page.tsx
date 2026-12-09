import { LAUNCH_CATEGORIES, LAUNCH_TOOLS } from '@toolsphere/tools';
import { Badge } from '@toolsphere/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

interface PageProps {
  readonly params: Promise<{ readonly slug: string }>;
}

export function generateStaticParams() {
  return LAUNCH_CATEGORIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const cat = LAUNCH_CATEGORIES.find((c) => c.slug === slug);
  if (!cat) return {};
  const tools = LAUNCH_TOOLS.filter((t) => t.categorySlug === cat.slug);
  const isIndexable = tools.length >= cat.minToolsToShow;
  return {
    title: cat.name,
    description: cat.description,
    robots: isIndexable ? { index: true, follow: true } : { index: false, follow: true },
    alternates: { canonical: `/category/${cat.slug}` },
  };
}

export default async function CategoryPage({ params }: PageProps) {
  const { slug } = await params;
  const cat = LAUNCH_CATEGORIES.find((c) => c.slug === slug);
  if (!cat) notFound();

  const tools = LAUNCH_TOOLS.filter((t) => t.categorySlug === cat.slug);
  const isIndexable = tools.length >= cat.minToolsToShow;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-3">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">{cat.name}</h1>
          <p className="mt-1 text-sm text-ink-muted">{cat.description}</p>
        </div>
        <Badge tone={isIndexable ? 'teal' : 'neutral'} className="font-mono">
          {tools.length} TOOLS · {isIndexable ? 'INDEXABLE' : 'NOINDEX (<5)'}
        </Badge>
      </div>

      <div className="overflow-x-auto rounded-md border border-hairline bg-surface">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-hairline text-xs uppercase tracking-wide text-ink-muted">
              <th className="px-4 py-2.5">Tool</th>
              <th className="px-4 py-2.5">Description</th>
              <th className="px-4 py-2.5">Execution</th>
              <th className="px-4 py-2.5">Access</th>
            </tr>
          </thead>
          <tbody>
            {tools.map((tool) => (
              <tr key={tool.canonicalId} className="border-b border-hairline last:border-none hover:bg-inset">
                <td className="px-4 py-3 font-semibold">
                  <Link href={`/tools/${tool.slug}`} className="hover:text-signal-text">
                    {tool.name}
                  </Link>
                </td>
                <td className="px-4 py-3 text-ink-muted">{tool.shortDescription}</td>
                <td className="px-4 py-3">
                  <Badge tone={tool.executionMethod === 'SERVER' ? 'signal' : 'neutral'}>
                    {tool.executionMethod}
                  </Badge>
                </td>
                <td className="px-4 py-3 font-mono text-xs">{tool.accessTier}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
