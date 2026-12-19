import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// `base` relativo para funcionar no GitHub Pages (subcaminho do repositório).
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      include: [
        'src/core/**',
        'src/exercises/**',
        'src/content/**',
        'src/storage/**',
        'src/progress/**',
      ],
      exclude: ['**/*.test.ts', '**/index.ts'],
      thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 },
    },
  },
});
