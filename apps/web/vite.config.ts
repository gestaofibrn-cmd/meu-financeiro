import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const base = mode === 'pages' ? '/meu-financeiro/' : '/';
  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        injectRegister: 'auto',
        registerType: 'autoUpdate',
        includeAssets: ['apple-touch-icon.png'],
        manifest: {
          name: 'Finanças',
          short_name: 'Finanças',
          description: 'Seu planejamento financeiro, com privacidade e clareza.',
          theme_color: '#176b59',
          background_color: '#f5f7f4',
          display: 'standalone',
          start_url: base,
          scope: base,
          orientation: 'any',
          lang: 'pt-BR',
          icons: [
            { src: `${base}icon-192.png`, sizes: '192x192', type: 'image/png' },
            { src: `${base}icon-512.png`, sizes: '512x512', type: 'image/png' },
            {
              src: `${base}icon-512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,webp,woff2}'],
          navigateFallback: `${base}index.html`,
        },
      }),
    ],
    test: {
      include: ['src/**/*.{test,spec}.{ts,tsx}'],
      fileParallelism: false,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
    },
  };
});
