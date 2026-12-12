import { LAUNCH_CATEGORIES } from '@toolsphere/tools';
import { Badge } from '@toolsphere/ui';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ToolCard } from '@/components/ToolCard';
import { fetchLiveCatalog } from '@/lib/publicCatalog';

export const dynamic = 'force-dynamic';

interface PageProps {
  readonly params: Promise<{ readonly slug: string }>;
}

export function generateStaticParams() {
  return LAUNCH_CATEGORIES.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const catalog = await fetchLiveCatalog();
  const cat = catalog.categories.find((c) => c.slug === slug);
  if (!cat) return {};
  const tools = catalog.tools.filter((t) => t.categorySlug === cat.slug);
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
  const catalog = await fetchLiveCatalog();
  const cat = catalog.categories.find((c) => c.slug === slug);
  if (!cat) notFound();

  const tools = catalog.tools.filter((t) => t.categorySlug === cat.slug);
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

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tools.map((tool) => (
          <ToolCard key={tool.canonicalId} tool={tool} />
        ))}
      </div>
    </div>
  );
}
