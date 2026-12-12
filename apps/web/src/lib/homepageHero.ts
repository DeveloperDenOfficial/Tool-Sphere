export interface HomepageHeroConfig {
  readonly headline: string;
  readonly subheading: string;
  readonly visible: boolean;
  readonly layout: 'centered' | 'left';
  readonly textAlign: 'center' | 'left';
  readonly showCategoryCards: boolean;
  readonly showRecentTools: boolean;
}

export const DEFAULT_HOMEPAGE_HERO: HomepageHeroConfig = {
  headline: 'Every tool you need. One place.',
  subheading:
    'Discover simple, powerful tools for everyday tasks. From PDFs and images to developer utilities and productivity tools — find what you need and get things done.',
  visible: true,
  layout: 'centered',
  textAlign: 'center',
  showCategoryCards: true,
  showRecentTools: true,
};

function getServerApiBase(): string {
  const upstream = process.env.API_UPSTREAM_URL?.trim();
  if (upstream) {
    return upstream.endsWith('/api/v1') ? upstream : `${upstream.replace(/\/+$/, '')}/api/v1`;
  }
  const pub = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (pub && pub.startsWith('http')) {
    return pub.endsWith('/api/v1') ? pub : `${pub.replace(/\/+$/, '')}/api/v1`;
  }
  return process.env.NODE_ENV === 'production'
    ? 'https://api.toolsphere.app/api/v1'
    : 'http://localhost:4000/api/v1';
}

export async function fetchPublishedHomepageHero(): Promise<HomepageHeroConfig> {
  const base = getServerApiBase();
  const endpoint = `${base}/public/homepage-hero`;

  try {
    const res = await fetch(endpoint, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return DEFAULT_HOMEPAGE_HERO;
    const raw = (await res.json()) as Partial<HomepageHeroConfig>;
    return {
      headline:
        typeof raw.headline === 'string' && raw.headline.trim()
          ? raw.headline.trim()
          : DEFAULT_HOMEPAGE_HERO.headline,
      subheading:
        typeof raw.subheading === 'string' && raw.subheading.trim()
          ? raw.subheading.trim()
          : DEFAULT_HOMEPAGE_HERO.subheading,
      visible: typeof raw.visible === 'boolean' ? raw.visible : DEFAULT_HOMEPAGE_HERO.visible,
      layout: raw.layout === 'left' ? 'left' : 'centered',
      textAlign: raw.textAlign === 'left' ? 'left' : 'center',
      showCategoryCards:
        typeof raw.showCategoryCards === 'boolean'
          ? raw.showCategoryCards
          : DEFAULT_HOMEPAGE_HERO.showCategoryCards,
      showRecentTools:
        typeof raw.showRecentTools === 'boolean'
          ? raw.showRecentTools
          : DEFAULT_HOMEPAGE_HERO.showRecentTools,
    };
  } catch {
    return DEFAULT_HOMEPAGE_HERO;
  }
}
