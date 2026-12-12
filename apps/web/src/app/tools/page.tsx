import type { Metadata } from 'next';
import { SearchIndex } from '@/components/SearchIndex';
import { fetchLiveCatalog } from '@/lib/publicCatalog';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'All Tools — Tool Sphere',
  description: 'Browse all fast, private online PDF, image, developer, writing, SEO, and calculator utilities.',
};

export default async function AllToolsPage() {
  const catalog = await fetchLiveCatalog();
  return <SearchIndex categories={catalog.categories} tools={catalog.tools} mode="directory" />;
}
