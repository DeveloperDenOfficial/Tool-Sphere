import { LAUNCH_CATEGORIES, LAUNCH_TOOL_METADATA } from '@toolsphere/tools';
import { SearchIndex } from '@/components/SearchIndex';

export default function HomePage() {
  return <SearchIndex categories={LAUNCH_CATEGORIES} tools={LAUNCH_TOOL_METADATA} />;
}
