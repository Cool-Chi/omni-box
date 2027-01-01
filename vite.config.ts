import { defineConfig, loadEnv } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { isolationHeaders } from './src/pwa/isolation.ts';
import { verifyOutput } from './scripts/verify-guards.mjs';

export default defineConfig(({ mode }) => {
  const path = loadEnv(mode, process.cwd()).VITE_BASE_PATH || '/omni-box/';
  if (!/^\/(?:[\w-]+\/)*[\w-]*$/.test(path)) throw Error('Invalid VITE_BASE_PATH');
  const base = path.endsWith('/') ? path : path + '/';
  return {
    base,
    server: { headers: isolationHeaders },
    plugins: [
      tailwindcss(),
      VitePWA({
        strategies: 'injectManifest',
        registerType: 'prompt',
        srcDir: 'src',
        filename: 'sw.ts',
        scope: base,
        manifest: {
          name: 'omni-box', short_name: 'omni-box', display: 'standalone',
          lang: 'zh-Hant-TW', theme_color: '#ffffff',
          id: base, start_url: base, scope: base,
        },
        injectManifest: {
          rollupFormat: 'iife',
          globPatterns: ['index.html', 'assets/*.{js,css}'],
          globIgnores: ['**/*.wasm'],
        },
      }),
      {
        name: 'verify-shell-output',
        apply: 'build',
        closeBundle: { order: 'post', sequential: true, handler() { verifyOutput('dist', base); } },
      },
    ],
  };
});
