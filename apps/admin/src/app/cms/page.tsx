import type { Metadata } from 'next';
import { AdminCmsClient } from '@/components/AdminCmsClient';

export const metadata: Metadata = { title: 'CMS & SEO Redirects' };

export default function AdminCmsPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-hairline pb-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">CMS Pages &amp; 301/302 Redirects</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Create, publish, and manage content pages and SEO URL redirects directly in PostgreSQL.
        </p>
      </div>
      <AdminCmsClient />
    </div>
  );
}
