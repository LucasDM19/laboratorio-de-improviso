import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

// `base` relativo para funcionar no GitHub Pages (subcaminho do repositório).
export default defineConfig({
  base: './',
  plugins: [
    react(),
    // PWA (issue #28): instalável e offline. `prompt` = a nova versão só entra quando a pessoa
    // clicar em "Atualizar" (ver src/app/AvisoNovaVersao.tsx), para não trocar o app no meio
    // de um exercício.
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icones/icone.svg', 'icones/apple-touch-icon.png'],
      manifest: {
        name: 'Laboratório de Improviso',
        short_name: 'Improviso',
        description: 'Prática guiada de improviso para guitarra e violão.',
        lang: 'pt-BR',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#1e3a8a',
        theme_color: '#1e3a8a',
        icons: [
          { src: 'icones/icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icones/icone-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icones/icone-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Inclui as amostras de áudio (mp3) para a base de blues e o ouvido funcionarem sem internet.
        globPatterns: ['**/*.{js,css,html,svg,png,mp3,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // O módulo virtual do PWA só existe no build; nos testes usamos um substituto.
    alias: { 'virtual:pwa-register/react': '/src/app/pwa-register.mock.ts' },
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
