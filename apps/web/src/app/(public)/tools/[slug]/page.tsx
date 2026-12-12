import { LAUNCH_TOOL_METADATA } from '@toolsphere/tools';
import { Badge } from '@toolsphere/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ToolWorkbench } from '@/components/ToolWorkbench';
import { fetchLiveCatalog, fetchRuntimeConfig } from '@/lib/publicCatalog';

export const dynamic = 'force-dynamic';

interface PageProps {
  readonly params: Promise<{ readonly slug: string }>;
}

export function generateStaticParams() {
  return LAUNCH_TOOL_METADATA.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const catalog = await fetchLiveCatalog();
  const tool = catalog.tools.find((t) => t.slug === slug);
  if (!tool) return {};
  return {
    title: tool.seoJson?.metaTitle?.trim() || tool.name,
    description: tool.seoJson?.metaDescription?.trim() || tool.shortDescription,
    ...(tool.seoJson?.noIndex ? { robots: { index: false, follow: true } } : {}),
    alternates: { canonical: `/tools/${tool.slug}` },
  };
}

export default async function ToolPage({ params }: PageProps) {
  const { slug } = await params;
  const [catalog, runtime] = await Promise.all([fetchLiveCatalog(), fetchRuntimeConfig()]);
  const tool = catalog.tools.find((t) => t.slug === slug);
  if (!tool) notFound();

  const relatedTools = catalog.tools
    .filter((t) => t.categorySlug === tool.categorySlug && t.slug !== tool.slug)
    .slice(0, 4);

  return (
    <div className="space-y-12">
      <ToolWorkbench tool={tool} maxUploadMb={runtime.variables.freeMaxUploadMb} />

      {relatedTools.length > 0 ? (
        <section aria-labelledby="related-tools-heading" className="space-y-4 border-t border-hairline pt-8">
          <div className="flex items-baseline justify-between">
            <h2 id="related-tools-heading" className="text-lg font-bold tracking-tight">
              Related Tools
            </h2>
            <Link href={`/category/${tool.categorySlug}`} className="text-sm font-medium text-signal-text hover:underline">
              View all &rarr;
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {relatedTools.map((rel) => (
              <Link
                key={rel.canonicalId}
                href={`/tools/${rel.slug}`}
                className="flex flex-col justify-between gap-2 rounded-lg border border-hairline bg-surface p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-signal/50 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold text-ink-primary">{rel.name}</span>
                  <Badge tone={rel.executionMethod === 'SERVER' ? 'signal' : 'teal'}>
                    {rel.executionMethod === 'SERVER' ? 'Server' : 'Browser'}
                  </Badge>
                </div>
                <p className="text-xs text-ink-muted">{rel.shortDescription}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
