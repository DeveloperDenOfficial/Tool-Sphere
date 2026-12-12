'use client';

import { Button } from '@toolsphere/ui';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

const API_URL =
  process.env.NEXT_PUBLIC_API_URL ??
  (typeof window !== 'undefined' && window.location.hostname !== 'localhost'
    ? '/api/v1'
    : 'http://localhost:4000/api/v1');

export function PricingUpgradeButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleUpgrade() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch(`${API_URL}/billing/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ interval: 'monthly' }),
      });
      if (res.status === 401) {
        router.push('/auth?next=/pricing');
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { checkoutUrl?: string; message?: string };
      if (!res.ok) {
        throw new Error(data.message || `Checkout unavailable (${res.status}).`);
      }
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      }
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Checkout unavailable right now.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Button variant="primary" onClick={() => void handleUpgrade()} disabled={busy}>
        {busy ? 'Opening Checkout...' : 'Upgrade to Pro'}
      </Button>
      {message ? <p className="text-xs text-ink-muted">{message}</p> : null}
    </div>
  );
}
