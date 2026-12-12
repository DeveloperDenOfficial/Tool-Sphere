import { THEME_INIT_SCRIPT } from '@toolsphere/ui';
import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import React from 'react';
import { AdminShell } from '@/components/AdminShell';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const interHeading = Inter({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const jetbrains = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: {
    default: 'Tool Sphere Admin',
    template: '%s · Tool Sphere Admin',
  },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: { readonly children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-theme="system"
      suppressHydrationWarning
      className={`${interHeading.variable} ${inter.variable} ${jetbrains.variable}`}
    >
      <head>
        <meta name="color-scheme" content="light dark" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <AdminShell>{children}</AdminShell>
      </body>
    </html>
  );
}
