import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

const LEGAL_DOCS: Record<
  string,
  { readonly title: string; readonly summary: string; readonly sections: readonly { heading: string; body: string }[] }
> = {
  terms: {
    title: 'Terms of Service',
    summary: 'Terms governing use of Tool Sphere (toolsphere.app).',
    sections: [
      {
        heading: '1. Platform Access',
        body: 'Tool Sphere provides browser-first and server-assisted utilities. You retain full ownership of all files and inputs you process.',
      },
      {
        heading: '2. Acceptable Conduct',
        body: 'Automated scraping, abuse of server endpoints, and attempts to bypass rate limits or tenant isolation are prohibited.',
      },
      {
        heading: '3. Availability & Liability',
        body: 'Services are provided on an as-available basis. Verify critical outputs independently before production reliance.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    summary: 'How Tool Sphere collects, processes, and protects your data.',
    sections: [
      {
        heading: '1. Browser-First Processing',
        body: 'Client-side tools execute locally in your browser. Files processed by client-side PDF, image, and developer tools are never uploaded to our servers.',
      },
      {
        heading: '2. Account & Workspace Data',
        body: 'Account data is stored in PostgreSQL with tenant isolation. You may export or delete your account and associated personal workspace data at any time.',
      },
      {
        heading: '3. Temporary Server Files',
        body: 'Files uploaded for server-side tools expire automatically within their disclosed retention window.',
      },
    ],
  },
  cookies: {
    title: 'Cookie Policy',
    summary: 'Essential authentication and preference cookies used on toolsphere.app.',
    sections: [
      {
        heading: '1. Essential Cookies',
        body: 'We use HttpOnly session cookies (ts_session) for authentication and a non-sensitive display-name hint (ts_wb_hint) for the Welcome Back screen.',
      },
      {
        heading: '2. Analytics Consent',
        body: 'Optional privacy-respecting product analytics run only after explicit user consent.',
      },
    ],
  },
  'acceptable-use': {
    title: 'Acceptable Use Policy',
    summary: 'Permitted and prohibited uses of Tool Sphere utilities.',
    sections: [
      {
        heading: '1. Prohibited Activities',
        body: 'Do not use URL-fetching tools to probe internal networks, distribute malware, or infringe intellectual property.',
      },
      {
        heading: '2. DMCA & Copyright',
        body: 'Copyright takedown requests may be submitted through Support with specific URLs and ownership verification.',
      },
    ],
  },
  refunds: {
    title: 'Refund & Cancellation Policy',
    summary: 'Subscription billing, cancellations, and refunds processed via Paddle.',
    sections: [
      {
        heading: '1. Cancellations',
        body: 'Subscriptions can be canceled at any time and remain active until the end of the current billing period.',
      },
      {
        heading: '2. Refunds',
        body: 'Paddle acts as our Merchant of Record for global tax compliance, invoicing, and eligible refund requests.',
      },
    ],
  },
};

interface PageProps {
  readonly params: Promise<{ readonly slug: string }>;
}

export function generateStaticParams() {
  return Object.keys(LEGAL_DOCS).map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const doc = LEGAL_DOCS[slug];
  if (!doc) return {};
  return {
    title: doc.title,
    description: doc.summary,
    alternates: { canonical: `/legal/${slug}` },
  };
}

export default async function LegalPage({ params }: PageProps) {
  const { slug } = await params;
  const doc = LEGAL_DOCS[slug];
  if (!doc) notFound();

  return (
    <article className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-hairline pb-3">
        <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Legal</div>
        <h1 className="font-display text-2xl font-bold tracking-tight">{doc.title}</h1>
        <p className="mt-1 text-sm text-ink-muted">{doc.summary}</p>
      </div>
      <div className="space-y-5">
        {doc.sections.map((sec) => (
          <section key={sec.heading} className="rounded-md border border-hairline bg-surface p-5">
            <h2 className="font-display text-base font-semibold">{sec.heading}</h2>
            <p className="mt-2 text-sm text-ink-muted">{sec.body}</p>
          </section>
        ))}
      </div>
    </article>
  );
}
