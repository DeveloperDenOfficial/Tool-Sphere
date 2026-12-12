import type { ToolMetadata } from '@toolsphere/tools';

export const GLOBAL_SEARCH_OPEN_EVENT = 'ts:open-global-search';

export function openGlobalSearch(initialQuery = ''): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<{ initialQuery?: string }>(GLOBAL_SEARCH_OPEN_EVENT, {
      detail: { initialQuery },
    }),
  );
}

export function filterTools(
  tools: readonly ToolMetadata[],
  query: string,
  categorySlug = 'all',
): ToolMetadata[] {
  const q = query.trim().toLowerCase();
  return tools.filter((t) => {
    const matchesCat = categorySlug === 'all' || t.categorySlug === categorySlug;
    if (!matchesCat) return false;
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.shortDescription.toLowerCase().includes(q) ||
      t.categorySlug.toLowerCase().includes(q) ||
      t.tags.some((tag) => tag.toLowerCase().includes(q)) ||
      t.synonyms.some((syn) => syn.toLowerCase().includes(q))
    );
  });
}
