import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkAsset } from '../scripts/verify-guards.mjs';
import packs from '../src/m0/assets.json';

it('checks deployed bytes including same-size corruption', () => {
  const file = packs[0].files[0];
  const data = readFileSync('public/m0/' + packs[0].dir + '/' + file.name);
  expect(checkAsset(file, data)).toBe(true);
  data[0] ^= 1;
  expect(checkAsset(file, data)).toBe(false);
  expect(checkAsset(file, data.subarray(1))).toBe(false);
});

it('rejects M0 entry points outside the configured scope', async () => {
  const { checkEntrances } = await import('../scripts/verify-guards.mjs');
  const manifest = {
    launch_handler: { client_mode: 'focus-existing' },
    share_target: { action: '/share', method: 'POST', enctype: 'multipart/form-data',
      params: { files: [{ name: 'files', accept: ['image/*'] }] } },
    file_handlers: [{ action: '/', accept: {
      'image/jpeg': ['.jpg','.jpeg'], 'image/png': ['.png'], 'image/webp': ['.webp'],
    } }],
  };
  expect(checkEntrances(manifest, '/')).toEqual([]);
  expect(checkEntrances(manifest, '/omni-box/')).toHaveLength(2);
});

it('requires launch reuse, multipart sharing and every M1 image association', async () => {
  const { checkEntrances } = await import('../scripts/verify-guards.mjs');
  const manifest = {
    launch_handler: { client_mode: ['navigate-new'] },
    share_target: { action: '/share', method: 'GET' },
    file_handlers: [{ action: '/', accept: { 'image/jpeg': ['.jpg'] } }],
  };
  expect(checkEntrances(manifest, '/')).toEqual([
    'manifest: share_target', 'manifest: file_handlers', 'manifest: launch_handler',
  ]);
});
