import type { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';

async function proxyRequest(
  req: NextRequest,
  context: { readonly params: Promise<{ readonly path: string[] }> },
): Promise<Response> {
  const rawUpstream = process.env.API_UPSTREAM_URL?.trim().replace(/\/+$/, '');
  const upstreamBase = rawUpstream?.replace(/\/api\/v1$/, '');
  if (!upstreamBase) {
    return Response.json(
      { message: 'API_UPSTREAM_URL is not configured on this service.' },
      { status: 503 },
    );
  }

  const { path } = await context.params;
  const targetUrl = new URL(`${upstreamBase}/api/v1/${path.join('/')}`);
  targetUrl.search = req.nextUrl.search;

  const headers = new Headers();
  const forwardHeaders = ['accept', 'content-type', 'cookie', 'authorization', 'user-agent', 'origin', 'referer'];
  for (const name of forwardHeaders) {
    const val = req.headers.get(name);
    if (val) headers.set(name, val);
  }
  if (!headers.has('origin') && req.nextUrl.origin) {
    headers.set('origin', req.nextUrl.origin);
  }

  const method = req.method.toUpperCase();
  const body = method === 'GET' || method === 'HEAD' ? undefined : await req.arrayBuffer();

  const upstreamRes = await fetch(targetUrl, {
    method,
    headers,
    ...(body !== undefined ? { body } : {}),
    redirect: 'manual',
  });

  const resHeaders = new Headers();
  const contentType = upstreamRes.headers.get('content-type');
  if (contentType) resHeaders.set('content-type', contentType);

  const setCookies =
    typeof upstreamRes.headers.getSetCookie === 'function'
      ? upstreamRes.headers.getSetCookie()
      : [];
  for (const cookie of setCookies) {
    resHeaders.append('set-cookie', cookie);
  }

  return new Response(upstreamRes.body, {
    status: upstreamRes.status,
    headers: resHeaders,
  });
}

export {
  proxyRequest as GET,
  proxyRequest as POST,
  proxyRequest as PUT,
  proxyRequest as PATCH,
  proxyRequest as DELETE,
};
