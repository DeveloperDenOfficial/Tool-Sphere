'use client';

import { Button } from '@toolsphere/ui';
import React, { useEffect, useRef, useState } from 'react';

const WARN_AFTER_MS = 29 * 60 * 1000;
const LOGOUT_AFTER_MS = 30 * 60 * 1000;

export function AdminIdleGuard({
  active,
  onTimeout,
}: {
  readonly active: boolean;
  readonly onTimeout: () => void;
}) {
  const [warning, setWarning] = useState(false);
  const lastActivityRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!active) {
      setWarning(false);
      return;
    }

    const markActive = () => {
      lastActivityRef.current = Date.now();
      setWarning(false);
    };

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'] as const;
    for (const ev of events) window.addEventListener(ev, markActive, { passive: true });

    const interval = window.setInterval(() => {
      const idle = Date.now() - lastActivityRef.current;
      if (idle >= LOGOUT_AFTER_MS) {
        setWarning(false);
        onTimeout();
      } else if (idle >= WARN_AFTER_MS) {
        setWarning(true);
      }
    }, 15_000);

    return () => {
      for (const ev of events) window.removeEventListener(ev, markActive);
      window.clearInterval(interval);
    };
  }, [active, onTimeout]);

  if (!warning) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label="Session expiring soon"
      className="fixed inset-0 z-[140] grid place-items-center bg-black/60 px-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-sm rounded-2xl border border-hairline bg-surface p-6 text-center shadow-2xl">
        <h2 className="font-display text-lg font-bold text-ink-primary">Still there?</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Your admin session will lock automatically in 60 seconds due to inactivity.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Button size="sm" variant="secondary" onClick={onTimeout}>
            Sign Out
          </Button>
          <Button
            size="sm"
            variant="primary"
            onClick={() => {
              lastActivityRef.current = Date.now();
              setWarning(false);
            }}
          >
            Stay Signed In
          </Button>
        </div>
      </div>
    </div>
  );
}
