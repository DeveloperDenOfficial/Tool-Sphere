import { LAUNCH_CATEGORIES, LAUNCH_TOOL_METADATA } from '@toolsphere/tools';
import { SearchIndex } from '@/components/SearchIndex';
import { fetchPublishedHomepageHero } from '@/lib/homepageHero';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const heroConfig = await fetchPublishedHomepageHero();
  return (
    <SearchIndex
      categories={LAUNCH_CATEGORIES}
      tools={LAUNCH_TOOL_METADATA}
      heroConfig={heroConfig}
      mode="home"
    />
  );
}
