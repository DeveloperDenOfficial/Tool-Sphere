import type { Config } from 'tailwindcss';

export const toolSpherePreset: Partial<Config> = {
  theme: {
    extend: {
      colors: {
        canvas: 'var(--ts-bg-canvas)',
        surface: 'var(--ts-bg-surface)',
        inset: 'var(--ts-bg-inset)',
        ink: {
          primary: 'var(--ts-ink-primary)',
          muted: 'var(--ts-ink-muted)',
        },
        hairline: 'var(--ts-border-hairline)',
        signal: {
          DEFAULT: 'var(--ts-accent-signal)',
          btn: 'var(--ts-accent-signal-btn)',
          'btn-ink': 'var(--ts-accent-signal-btn-ink)',
          text: 'var(--ts-accent-signal-text)',
        },
        teal: 'var(--ts-accent-teal)',
        danger: 'var(--ts-status-danger)',
        warn: 'var(--ts-status-warn)',
      },
      fontFamily: {
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        sm: 'var(--ts-radius-sm)',
        md: 'var(--ts-radius-md)',
        lg: 'var(--ts-radius-lg)',
      },
      transitionDuration: {
        fast: 'var(--ts-duration-fast)',
        base: 'var(--ts-duration-base)',
      },
    },
  },
};

export default toolSpherePreset;
