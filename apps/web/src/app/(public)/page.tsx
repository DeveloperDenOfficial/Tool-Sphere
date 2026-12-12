import { SearchIndex } from '@/components/SearchIndex';
import { fetchPublishedHomepageHero } from '@/lib/homepageHero';
import { fetchLiveCatalog } from '@/lib/publicCatalog';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [heroConfig, catalog] = await Promise.all([
    fetchPublishedHomepageHero(),
    fetchLiveCatalog(),
  ]);
  return (
    <SearchIndex
      categories={catalog.categories}
      tools={catalog.tools}
      heroConfig={heroConfig}
      mode="home"
    />
  );
}
