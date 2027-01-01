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
  const manifest = { share_target: { action: '/share' }, file_handlers: [{ action: '/' }] };
  expect(checkEntrances(manifest, '/omni-box/')).toHaveLength(2);
});
