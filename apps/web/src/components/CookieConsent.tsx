'use client';

import { Button } from '@toolsphere/ui';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';

const CONSENT_KEY = 'ts-cookie-consent';

export function hasAnalyticsConsent(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(CONSENT_KEY) === 'all';
  } catch {
    return false;
  }
}

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(CONSENT_KEY)) {
        setVisible(true);
      }
    } catch {
      // Ignore storage restrictions
    }
  }, []);

  if (!visible) return null;

  function choose(value: 'essential' | 'all') {
    try {
      window.localStorage.setItem(CONSENT_KEY, value);
      window.dispatchEvent(new CustomEvent('ts:cookie-consent', { detail: { value } }));
    } catch {
      // Ignore storage restrictions
    }
    setVisible(false);
  }

  return (
    <div
      role="region"
      aria-label="Cookie consent"
      className="fixed bottom-20 left-4 z-40 max-w-sm rounded-xl border border-hairline bg-surface p-4 text-xs shadow-md md:bottom-4"
    >
      <p className="text-ink-primary">
        Tool Sphere uses essential session cookies. Optional analytics are disabled unless you accept.{' '}
        <Link href="/legal/cookies" className="text-signal-text underline">
          Cookie Policy
        </Link>
      </p>
      <div className="mt-3 flex gap-2">
        <Button size="sm" variant="secondary" onClick={() => choose('essential')}>
          Essential Only
        </Button>
        <Button size="sm" variant="primary" onClick={() => choose('all')}>
          Accept All
        </Button>
      </div>
    </div>
  );
}
