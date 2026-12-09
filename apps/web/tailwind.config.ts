import type { Config } from 'tailwindcss';
import { toolSpherePreset } from '@toolsphere/ui/tailwind-preset';

const config: Config = {
  presets: [toolSpherePreset],
  content: [
    './src/**/*.{ts,tsx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
};

export default config;
