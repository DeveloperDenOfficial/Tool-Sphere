import React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  readonly tone?: 'neutral' | 'teal' | 'signal';
}

export function Badge({ tone = 'neutral', className = '', ...props }: BadgeProps) {
  const tones =
    tone === 'teal'
      ? 'border-teal text-teal'
      : tone === 'signal'
        ? 'border-signal-text text-signal-text'
        : 'border-hairline text-ink-muted';

  return (
    <span
      className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 text-xs font-medium ${tones} ${className}`}
      {...props}
    />
  );
}
