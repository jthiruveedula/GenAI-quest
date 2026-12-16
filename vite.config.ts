import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// Architecture §3: base path is CASE-SENSITIVE — /GenAI-quest/ (capital G, A, I).
// Architecture §8: vite-plugin-pwa, Workbox generateSW, registerType "prompt"
// (never autoUpdate — an auto-reload mid-lab would lose learner state).
export default defineConfig({
  base: '/GenAI-quest/',
  // Vitest (code-review C-1): the unit gate collects ONLY tests/unit.
  // The Playwright specs under tests/e2e are a separate suite with its
  // own runner (`npm run test:e2e`); when Vitest collected them, every
  // one failed collection ("Playwright Test did not expect test()…")
  // and `npm test` exited 1 despite all unit tests passing — a red-by-
  // default gate. The include pins the partition; the exclude restates
  // the defaults Vitest would otherwise drop plus the e2e tree, so the
  // partition survives an include edit.
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    exclude: ['**/node_modules/**', '**/dist/**', 'tests/e2e/**'],
  },
  build: {
    rollupOptions: {
      output: {
        // Vendor caching across deploys: stable library chunks.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'vendor-react';
          if (/node_modules\/(react-router|react-router-dom|@remix-run)\//.test(id)) return 'vendor-router';
          if (/node_modules\/(motion|framer-motion|motion-dom|motion-utils)\//.test(id)) return 'vendor-motion';
          // Named lazy-* (not vendor-*): size-limit counts vendor-* in the
          // 200 KB entry budget; gsap must only ever load via dynamic import.
          if (/node_modules\/gsap\//.test(id)) return 'lazy-gsap';
          return undefined;
        },
        // The display font's latin subset gets a STABLE emitted name so
        // index.html can preload it (performance review, Finding 4): the
        // home route's headings are the LCP element and paint in Space
        // Grotesk, so the font must not wait on the CSS cascade. Every
        // other asset keeps the default content-hashed name — if the
        // latin font file itself ever changes, this name must be bumped
        // (or the preload will fetch a stale-but-valid file that the
        // runtime font cache then refreshes).
        assetFileNames: (info) => {
          const name = info.names?.[0] ?? info.name ?? '';
          return name === 'space-grotesk-latin-wght-normal.woff2'
            ? 'assets/space-grotesk-latin.woff2'
            : 'assets/[name]-[hash][extname]';
        },
      },
    },
  },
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
        // Precache the app shell ONLY (architecture §8.1). The tokenizer
        // lab's data files (public/tokenizer/*.json — GPT-2 1.36 MB +
        // BERT 0.47 MB) are NOT precached: performance review Finding 1
        // measured them at 82% of a 2,220 KiB precache, paid by every
        // install for files the app fetches lazily per kind (BERT only
        // on an explicit toggle in one lab). They are runtime-cached
        // CacheFirst below — first fetch online caches them for offline,
        // and until then the lab's labelled demo tokenizer keeps the
        // offline story honest. Per-world chunks are likewise
        // runtime-cached on first visit (see runtimeCaching below).
        // Real model files and anything from huggingface.co are NEVER in
        // a Workbox cache list — Transformers.js owns its own entries.
        globPatterns: [
          'index.html',
          'manifest.webmanifest',
          'icons/*.png',
          'assets/index-*.js',
          'assets/index-*.css',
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
          {
            // Tokenizer lab data (performance review Finding 1): fetched
            // on demand per kind by the lab, cached on first fetch. The
            // URLs are NOT content-hashed, so if the tokenizer data ever
            // changes, bump this cache name — GPT-2/BERT vocab data is
            // effectively frozen, which is what makes CacheFirst safe.
            urlPattern: /\/GenAI-quest\/tokenizer\/.+\.json$/,
            handler: 'CacheFirst',
            options: { cacheName: 'genai-quest-tokenizers-v1' },
          },
          {
            // Display-font subsets (performance review Finding 4): the
            // preloaded latin file and any subset the CSS pulls must
            // survive repeat visits on the SW cache, not just HTTP cache.
            urlPattern: /\/GenAI-quest\/assets\/.+\.woff2$/,
            handler: 'CacheFirst',
            options: { cacheName: 'genai-quest-fonts-v1' },
          },
        ],
      },
      devOptions: { enabled: false }, // SW disabled in dev (§8.1)
    }),
  ],
});
