import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

const CANONICAL_HOSTS = new Set(['toolsphere.app', 'www.toolsphere.app']);

export function middleware(request: NextRequest) {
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
