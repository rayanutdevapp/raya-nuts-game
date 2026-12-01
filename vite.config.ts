import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true
      },
      includeAssets: ['brand/logo.svg', 'products/*.webp'],
      manifest: {
        name: 'Raya Nuts Game - Mahjong Solitaire',
        short_name: 'Raya Nuts',
        description: 'Jeu concours officiel Raya Nuts pour la Foire de la Production Nationale',
        theme_color: '#e50d1a',
        background_color: '#141414',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        icons: [
          {
            src: '/brand/logo.svg',
            sizes: '192x192',
            type: 'image/svg+xml'
          },
          {
            src: '/brand/logo.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any maskable'
          }
        ]
      }
    })
  ],
  server: {
    port: 3000,
    host: true
  }
});
