'use client';

import React from 'react';

const SHORTCUTS = [
  { keys: '⌘K / Ctrl+K', action: 'Open Command Palette' },
  { keys: '?', action: 'Show Keyboard Shortcuts' },
  { keys: 'Esc', action: 'Close Active Modal / Drawer' },
  { keys: '↑ / ↓', action: 'Navigate Command Results' },
  { keys: 'Enter', action: 'Open Selected Page' },
] as const;

export function AdminShortcutsModal({ open, onClose }: { readonly open: boolean; readonly onClose: () => void }) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
      className="fixed inset-0 z-[100] grid place-items-center bg-black/55 px-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl border border-hairline bg-surface p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-hairline pb-3">
          <h2 className="font-display text-base font-bold text-ink-primary">Keyboard Shortcuts</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg text-ink-muted hover:bg-inset hover:text-ink-primary"
          >
            ✕
          </button>
        </div>

        <div className="divide-y divide-hairline">
          {SHORTCUTS.map((s) => (
            <div key={s.keys} className="flex items-center justify-between py-2.5 text-sm">
              <span className="text-ink-muted">{s.action}</span>
              <kbd className="rounded-md border border-hairline bg-inset px-2 py-0.5 font-mono text-[11px] font-semibold text-ink-primary">
                {s.keys}
              </kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
