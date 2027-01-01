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
    optimizeDeps: { exclude: ['@ffmpeg/core', '@ffmpeg/core-mt'] },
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
          icons: [192, 512].map(size => ({
            src: 'icon-' + size + '.png', sizes: size + 'x' + size, type: 'image/png',
          })),
          share_target: {
            action: base + 'share', method: 'POST', enctype: 'multipart/form-data',
            params: { files: [{ name: 'files', accept: ['image/*', 'video/*', 'audio/*', 'application/pdf'] }] },
          },
          file_handlers: [{
            action: base, accept: {
              'image/jpeg': ['.jpg', '.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'],
              'video/mp4': ['.mp4'], 'video/webm': ['.webm'], 'application/pdf': ['.pdf'],
            },
          }],
          launch_handler: { client_mode: ['focus-existing', 'navigate-existing'] },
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
