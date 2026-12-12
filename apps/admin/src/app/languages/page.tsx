import { AdminLanguagesClient } from '@/components/AdminLanguagesClient';

export default function AdminLanguagesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-primary">Languages &amp; Locales</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Configure supported languages, default locale, and public header switcher visibility.
        </p>
      </div>
      <AdminLanguagesClient />
    </div>
  );
}
