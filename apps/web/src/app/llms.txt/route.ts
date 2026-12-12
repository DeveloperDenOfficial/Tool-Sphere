import { NextResponse } from 'next/server';

const FALLBACK_LLMS_TXT = `# Tool Sphere
> Fast, private, browser-first online tools for PDFs, images, developers, writing, and productivity.

## Key Sections
- Tools Directory: /tools
- PDF Studio: /tools?category=pdf
- Image Studio: /tools?category=image
- Developer Utilities: /tools?category=developer
- Text & AI Utilities: /tools?category=ai
`;

function resolveApiBase(): string | null {
  const raw = process.env.API_UPSTREAM_URL || process.env.NEXT_PUBLIC_API_URL || '';
  if (!raw || raw.startsWith('/')) return null;
  return raw.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '');
}

export const dynamic = 'force-dynamic';

export async function GET() {
  const base = resolveApiBase();
  if (base) {
    try {
      const res = await fetch(`${base}/api/v1/seo/llms-txt`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) {
        const text = await res.text();
        return new NextResponse(text, {
          status: 200,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }
    } catch (err) {
      console.error('[llms.txt] Failed to fetch from API:', err);
    }
  }
  return new NextResponse(FALLBACK_LLMS_TXT, {
    status: 200,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
