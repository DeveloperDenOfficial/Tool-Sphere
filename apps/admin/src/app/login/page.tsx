import { Button, Notice } from '@toolsphere/ui';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Admin MFA Sign In' };

export default function AdminLoginPage() {
  return (
    <div className="mx-auto max-w-md space-y-5">
      <div className="rounded-md border border-hairline bg-surface p-6 space-y-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            admin.toolsphere.app
          </div>
          <h1 className="font-display text-2xl font-bold">Admin Sign In</h1>
        </div>

        <form className="space-y-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="admin-email">
              Admin Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-signal"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="admin-password">
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 text-sm text-ink-primary outline-none focus:border-signal"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-ink-muted" htmlFor="admin-totp">
              6-Digit TOTP Code (Mandatory)
            </label>
            <input
              id="admin-totp"
              type="text"
              inputMode="numeric"
              pattern="\d{6}"
              maxLength={6}
              required
              placeholder="000000"
              className="w-full rounded-sm border border-hairline bg-inset px-3 py-2 font-mono text-sm text-ink-primary outline-none focus:border-signal"
            />
          </div>

          <Notice tone="info">
            Issues isolated <code className="font-mono">__Host-ts_admin_session</code> (SameSite=Strict).
          </Notice>

          <Button variant="primary" type="submit" className="w-full">
            Verify MFA &amp; Sign In
          </Button>
        </form>
      </div>
    </div>
  );
}
