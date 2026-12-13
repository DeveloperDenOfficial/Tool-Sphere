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
    'inline-flex items-center justify-center gap-1.5 rounded-full font-display font-semibold text-center leading-snug transition-all duration-fast active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:opacity-50 disabled:pointer-events-none cursor-pointer';
  const sizes = size === 'sm' ? 'min-h-[34px] px-4 py-1.5 text-xs' : 'min-h-[42px] px-6 py-2.5 text-sm';
  const variants =
    variant === 'primary'
      ? 'bg-signal-btn text-signal-btn-ink border border-signal-btn hover:bg-signal-btn-hover hover:border-signal-btn-hover'
      : variant === 'ghost'
        ? 'bg-transparent text-ink-muted border border-transparent hover:bg-inset hover:text-ink-primary'
        : 'bg-transparent text-signal-text border border-signal hover:bg-signal/10';

  return <button type={type} className={`${base} ${sizes} ${variants} ${className}`} {...props} />;
}
