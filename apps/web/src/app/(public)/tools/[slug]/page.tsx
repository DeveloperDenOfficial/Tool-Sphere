import { getToolMetadataBySlug, LAUNCH_TOOL_METADATA } from '@toolsphere/tools';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ToolWorkbench } from '@/components/ToolWorkbench';

interface PageProps {
  readonly params: Promise<{ readonly slug: string }>;
}

export function generateStaticParams() {
  return LAUNCH_TOOL_METADATA.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const tool = getToolMetadataBySlug(slug);
  if (!tool) return {};
  return {
    title: tool.name,
    description: tool.shortDescription,
    alternates: { canonical: `/tools/${tool.slug}` },
  };
}

export default async function ToolPage({ params }: PageProps) {
  const { slug } = await params;
  const tool = getToolMetadataBySlug(slug);
  if (!tool) notFound();

  return <ToolWorkbench tool={tool} />;
}
