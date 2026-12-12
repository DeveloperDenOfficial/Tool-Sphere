'use client';

import React, { useEffect, useState } from 'react';

export type AdminToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  readonly id: number;
  readonly tone: AdminToastTone;
  readonly message: string;
}

const EVENT_NAME = 'ts-admin-toast';
let nextId = 1;

export function pushAdminToast(tone: AdminToastTone, message: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { id: nextId++, tone, message } }));
}

export function AdminToastHost() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<ToastItem>).detail;
      if (!detail) return;
      setToasts((prev) => [...prev.slice(-4), detail]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== detail.id));
      }, 3600);
    };
    window.addEventListener(EVENT_NAME, handler);
    return () => window.removeEventListener(EVENT_NAME, handler);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[130] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2"
    >
      {toasts.map((t) => {
        const cls =
          t.tone === 'success'
            ? 'border-emerald-500/40 bg-emerald-600 text-white'
            : t.tone === 'error'
              ? 'border-rose-500/40 bg-rose-600 text-white'
              : 'border-hairline bg-surface text-ink-primary';
        return (
          <div
            key={t.id}
            role="status"
            className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-semibold shadow-xl ${cls}`}
          >
            <span className="leading-snug">{t.message}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="cursor-pointer opacity-75 hover:opacity-100"
            >
              ✕
            </button>
          </div>
        );
      })}
    </div>
  );
}
