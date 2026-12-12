import React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  readonly tone?: 'neutral' | 'teal' | 'signal';
}

export function Badge({ tone = 'neutral', className = '', ...props }: BadgeProps) {
  const tones =
    tone === 'teal'
      ? 'border-teal/30 bg-teal/10 text-teal'
      : tone === 'signal'
        ? 'border-signal-text/30 bg-signal/10 text-signal-text'
        : 'border-hairline bg-inset text-ink-muted';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${tones} ${className}`}
      {...props}
    />
  );
}
