import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { AuthForm } from '@/components/AuthForm';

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

  return <AuthForm initialDisplayName={displayName} />;
}
