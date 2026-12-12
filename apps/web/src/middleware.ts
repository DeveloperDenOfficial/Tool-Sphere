import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

const CANONICAL_HOSTS = new Set(['toolsphere.app', 'www.toolsphere.app']);

interface RedirectRule {
  fromPath: string;
  toPath: string;
  statusCode: number;
}

let cachedRedirects: RedirectRule[] = [];
let cacheExpiresAt = 0;

function getServerApiBase(): string {
  const upstream = process.env.API_UPSTREAM_URL?.trim();
  if (upstream) {
    return upstream.endsWith('/api/v1') ? upstream : `${upstream.replace(/\/$/, '')}/api/v1`;
  }
  const pub = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (pub && pub.startsWith('http')) {
    return pub.endsWith('/api/v1') ? pub : `${pub.replace(/\/$/, '')}/api/v1`;
  }
  return 'http://localhost:4000/api/v1';
}

async function getRedirects(): Promise<RedirectRule[]> {
  const now = Date.now();
  if (now < cacheExpiresAt) return cachedRedirects;
  try {
    const res = await fetch(`${getServerApiBase()}/registry/runtime`, {
      signal: AbortSignal.timeout(800),
    });
    if (res.ok) {
      const data = (await res.json()) as { redirects?: RedirectRule[] };
      cachedRedirects = Array.isArray(data.redirects) ? data.redirects : [];
    }
  } catch {
    // Keep existing cache on transient errors
  }
  cacheExpiresAt = now + 30_000;
  return cachedRedirects;
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (!pathname.startsWith('/api/')) {
    const rules = await getRedirects();
    const match = rules.find((r) => r.fromPath === pathname);
    if (match && match.toPath !== pathname) {
      const target = match.toPath.startsWith('http')
        ? match.toPath
        : new URL(match.toPath, request.url);
      return NextResponse.redirect(target, match.statusCode === 302 ? 302 : 301);
    }
  }

  const response = NextResponse.next();
  const host = (request.headers.get('host') ?? '').split(':')[0]?.toLowerCase() ?? '';
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? '';

  if (!CANONICAL_HOSTS.has(host) || siteUrl !== 'https://toolsphere.app') {
    response.headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
