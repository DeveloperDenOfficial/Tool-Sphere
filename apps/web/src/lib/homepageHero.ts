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
  if (process.env.NODE_ENV === 'production') {
    console.error(
      '[homepageHero] API_UPSTREAM_URL is not set and NEXT_PUBLIC_API_URL is not an absolute URL; falling back to https://api.toolsphere.app/api/v1.',
    );
    return 'https://api.toolsphere.app/api/v1';
  }
  return 'http://localhost:4000/api/v1';
}

export async function fetchPublishedHomepageHero(): Promise<HomepageHeroConfig> {
  const base = getServerApiBase();
  const endpoint = `${base}/public/homepage-hero`;

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(endpoint, {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        console.error(
          `[homepageHero] Fetch failed (attempt ${attempt}/2) for ${endpoint}: HTTP ${res.status}`,
        );
        if (attempt === 1 && (res.status === 502 || res.status === 503 || res.status === 504)) {
          continue;
        }
        return DEFAULT_HOMEPAGE_HERO;
      }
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
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[homepageHero] Fetch error (attempt ${attempt}/2) for ${endpoint}: ${msg}`);
      if (attempt === 2) {
        return DEFAULT_HOMEPAGE_HERO;
      }
    }
  }
  return DEFAULT_HOMEPAGE_HERO;
}
