import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Every address is counted from the page, so the game also runs in a folder of a website.
  base: './',
  plugins: [
    react(),
    // Lists the files of each build for src/sw.ts, which keeps them on the device.
    VitePWA({
      // A new version waits until the game is closed. 'autoUpdate' would reload it in mid-play.
      registerType: 'prompt',
      // src/save/ahead.ts starts it, because the game has to know when it is ready.
      injectRegister: false,
      // If the website is behind a sign-in, a manifest is otherwise asked for without it.
      useCredentials: true,
      manifest: {
        name: 'Wildverse',
        short_name: 'Wildverse',
        description: 'Two brothers, their aunt and her pets explore the stars.',
        start_url: './',
        display: 'standalone',
        background_color: '#04030a',
        theme_color: '#04030a',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.ts',
      injectManifest: {
        globPatterns: ['**/*.{html,js,css,png,jpg,webp,bin,m4a}'],
        // The sharp clouds are 5.2 MB. The sharp maps come after the first part: see isFirst in src/sw.ts.
        maximumFileSizeToCacheInBytes: 6e6,
      },
    }),
  ],
  // An iPad on the same Wi-Fi finds this Mac by its name, which ends in .local on every network.
  server: { allowedHosts: ['.local'] },
  preview: { allowedHosts: ['.local'] },
  build: { target: 'es2023', chunkSizeWarningLimit: 1500 },
  test: { include: ['src/**/*.test.ts'] },
});
