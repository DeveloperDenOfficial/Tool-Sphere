import { Button, Notice } from '@toolsphere/ui';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';

export const metadata: Metadata = {
  title: 'Sign In',
  robots: { index: false, follow: false },
};

export default async function AuthPage() {
  const cookieStore = await cookies();
  const wbRaw = cookieStore.get('ts_wb_hint')?.value;
  let displayName: string | null = null;
  if (wbRaw) {
    try {
      const parsed = JSON.parse(wbRaw) as { displayName?: string };
      if (typeof parsed.displayName === 'string' && parsed.displayName.trim()) {
        displayName = parsed.displayName.trim();
      }
    } catch {
      displayName = null;
    }
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      {displayName ? (
        <div className="rounded-md border border-hairline bg-surface p-6 space-y-4">
          <div className="text-xs font-medium uppercase tracking-wide text-ink-muted">Returning Visitor</div>
          <h1 className="font-display text-2xl font-bold">Welcome back, {displayName}</h1>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary">Continue as {displayName}</Button>
            <Button variant="secondary">Switch Account</Button>
            <Button variant="ghost">Remove</Button>
          </div>
        </div>
      ) : null}

      <div className="rounded-md border border-hairline bg-surface p-6 space-y-4">
        <h1 className="font-display text-xl font-bold">{displayName ? 'Use another account' : 'Create account or sign in'}</h1>
        <form className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="auth-email">
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              placeholder="you@example.com"
              className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-signal"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="auth-password">
              Password
            </label>
            <input
              id="auth-password"
              type="password"
              minLength={12}
              required
              placeholder="Minimum 12 characters"
              className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-signal"
            />
          </div>
          <Notice tone="info">Protected by Cloudflare Turnstile &amp; Argon2id</Notice>
          <Button variant="primary" type="submit" className="w-full">
            Continue
          </Button>
        </form>
      </div>
    </div>
  );
}
