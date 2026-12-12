import { LAUNCH_CATEGORIES, LAUNCH_TOOL_METADATA } from '@toolsphere/tools';
import type { Metadata } from 'next';
import { SearchIndex } from '@/components/SearchIndex';

export const metadata: Metadata = {
  title: 'All Tools — Tool Sphere',
  description: 'Browse all fast, private online PDF, image, developer, writing, SEO, and calculator utilities.',
};

export default function AllToolsPage() {
  return <SearchIndex categories={LAUNCH_CATEGORIES} tools={LAUNCH_TOOL_METADATA} mode="directory" />;
}
