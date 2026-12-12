import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: 'primary' | 'secondary' | 'ghost';
  readonly size?: 'sm' | 'md';
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-1.5 rounded-lg font-display font-semibold text-center leading-snug transition-all duration-fast active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:opacity-50 disabled:pointer-events-none cursor-pointer';
  const sizes = size === 'sm' ? 'min-h-[36px] px-3.5 py-1.5 text-xs' : 'min-h-[44px] px-5 py-2.5 text-sm';
  const variants =
    variant === 'primary'
      ? 'bg-signal-btn text-signal-btn-ink border border-signal-btn hover:opacity-90'
      : variant === 'ghost'
        ? 'bg-transparent text-ink-muted border border-transparent hover:text-ink-primary'
        : 'bg-surface text-ink-primary border border-hairline hover:bg-inset';

  return <button type={type} className={`${base} ${sizes} ${variants} ${className}`} {...props} />;
}
