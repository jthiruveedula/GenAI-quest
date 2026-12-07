import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// Architecture §3: base path is CASE-SENSITIVE — /GenAI-quest/ (capital G, A, I).
// Architecture §8: vite-plugin-pwa, Workbox generateSW, registerType "prompt"
// (never autoUpdate — an auto-reload mid-lab would lose learner state).
export default defineConfig({
  base: '/GenAI-quest/',
  plugins: [
    react(),
    // M1-T7: Tailwind v4 (CSS-first design tokens live in src/styles/).
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      // Registration script is injected into index.html at build time so the SW
      // is live from the scaffold onward; the in-app update *prompt UI* is owned
      // by the app-shell task (M1-T7), which can switch to virtual:pwa-register.
      injectRegister: 'script-defer',
      manifest: {
        name: 'GenAI Quest',
        short_name: 'GenAI Quest',
        description:
          'A game-based Gen AI learning guide — from absolute beginner to very advanced.',
        start_url: '/GenAI-quest/',
        scope: '/GenAI-quest/',
        display: 'standalone',
        background_color: '#101223',
        theme_color: '#1b1f3b',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Precache the app shell (architecture §8.1) plus the tokenizer
        // lab's data files: public/tokenizer/*.json are versioned app
        // assets (GPT-2 1.36 MB + BERT 0.47 MB, both under the 2 MB cap
        // below), and the lab's offline promise needs them in the
        // precache, not in a first-visit runtime cache. Per-world chunks
        // are runtime-cached on first visit (see runtimeCaching below).
        // Real model files and anything from huggingface.co are NEVER in
        // a Workbox cache list — Transformers.js owns its own entries.
        globPatterns: [
          'index.html',
          'manifest.webmanifest',
          'icons/*.png',
          'assets/index-*.js',
          'assets/index-*.css',
          'tokenizer/*.json',
        ],
        // Fail loudly if a shell chunk ever grows past the legitimate range
        // (entry budget is 200 KB gz, §9.3; uncompressed shell stays well under this).
        maximumFileSizeToCacheInBytes: 2 * 1024 * 1024,
        navigateFallback: '/GenAI-quest/index.html',
        navigateFallbackDenylist: [
          /^\/GenAI-quest\/404\.html$/,
          /huggingface\.co/,
          // File-extension requests (assets, downloads) are not navigations.
          /\/[^/?]+\.[^/]+$/,
        ],
        runtimeCaching: [
          {
            // Per-world / per-lab lazy chunks: CacheFirst, versioned by build
            // (Vite content-hashes the filenames).
            urlPattern: /\/GenAI-quest\/assets\/.+\.(?:js|css)$/,
            handler: 'CacheFirst',
            options: { cacheName: 'genai-quest-chunks-v1' },
          },
        ],
      },
      devOptions: { enabled: false }, // SW disabled in dev (§8.1)
    }),
  ],
});
