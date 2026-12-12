export interface HomepageHeroConfig {
  readonly headline: string;
  readonly subheading: string;
  readonly categoryInstruction: string;
  readonly tagline: string;
  readonly visible: boolean;
  readonly layout: 'centered' | 'left';
  readonly textAlign: 'center' | 'left';
  readonly showCategoryCards: boolean;
  readonly showRecentTools: boolean;
  readonly ctaText: string;
  readonly ctaHref: string;
}

export const DEFAULT_HOMEPAGE_HERO: HomepageHeroConfig = {
  headline: 'Every tool you need. One place.',
  subheading:
    'Discover simple, powerful tools for everyday tasks. From PDFs and images to developer utilities and productivity tools — find what you need and get things done.',
  categoryInstruction: 'Explore a category below to discover the tools you need.',
  tagline: 'Discover • Use • Achieve',
  visible: true,
  layout: 'centered',
  textAlign: 'center',
  showCategoryCards: true,
  showRecentTools: true,
  ctaText: 'Explore Tools',
  ctaHref: '/tools',
};

function sanitizeHref(value: unknown): string {
  if (typeof value !== 'string') return DEFAULT_HOMEPAGE_HERO.ctaHref;
  const trimmed = value.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('javascript:')) {
    return DEFAULT_HOMEPAGE_HERO.ctaHref;
  }
  return trimmed;
}

export async function fetchPublishedHomepageHero(): Promise<HomepageHeroConfig> {
  const upstream = process.env.API_UPSTREAM_URL ?? process.env.NEXT_PUBLIC_API_URL;
  if (!upstream || upstream.startsWith('/')) {
    return DEFAULT_HOMEPAGE_HERO;
  }
  const base = upstream.replace(/\/+$/, '');
  const endpoint = base.endsWith('/api/v1')
    ? `${base}/public/homepage-hero`
    : `${base}/api/v1/public/homepage-hero`;

  try {
    const res = await fetch(endpoint, { next: { revalidate: 30 } });
    if (!res.ok) return DEFAULT_HOMEPAGE_HERO;
    const raw = (await res.json()) as Partial<HomepageHeroConfig>;
    return {
      headline: typeof raw.headline === 'string' && raw.headline.trim() ? raw.headline.trim() : DEFAULT_HOMEPAGE_HERO.headline,
      subheading: typeof raw.subheading === 'string' && raw.subheading.trim() ? raw.subheading.trim() : DEFAULT_HOMEPAGE_HERO.subheading,
      categoryInstruction:
        typeof raw.categoryInstruction === 'string'
          ? raw.categoryInstruction.trim()
          : DEFAULT_HOMEPAGE_HERO.categoryInstruction,
      tagline: typeof raw.tagline === 'string' ? raw.tagline.trim() : DEFAULT_HOMEPAGE_HERO.tagline,
      visible: typeof raw.visible === 'boolean' ? raw.visible : DEFAULT_HOMEPAGE_HERO.visible,
      layout: raw.layout === 'left' ? 'left' : 'centered',
      textAlign: raw.textAlign === 'left' ? 'left' : 'center',
      showCategoryCards:
        typeof raw.showCategoryCards === 'boolean'
          ? raw.showCategoryCards
          : DEFAULT_HOMEPAGE_HERO.showCategoryCards,
      showRecentTools:
        typeof raw.showRecentTools === 'boolean' ? raw.showRecentTools : DEFAULT_HOMEPAGE_HERO.showRecentTools,
      ctaText: typeof raw.ctaText === 'string' && raw.ctaText.trim() ? raw.ctaText.trim() : DEFAULT_HOMEPAGE_HERO.ctaText,
      ctaHref: sanitizeHref(raw.ctaHref),
    };
  } catch {
    return DEFAULT_HOMEPAGE_HERO;
  }
}
