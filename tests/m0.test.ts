import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import packs from '../src/m0/assets.json';
import { makeReport } from '../src/m0/report';
import { rangeMatches } from '../src/m0/range';

it('ships four independently verified sets including the older pthread bootstrap', () => {
  expect(packs.map(p => p.dir).sort()).toEqual([
    'core-0.12.10', 'core-0.13.0', 'core-mt-0.12.10', 'core-mt-0.13.0',
  ]);
  for (const pack of packs) {
    const files = pack.files.map(f => f.name);
    expect(files).toContain('ffmpeg-core.js');
    expect(files).toContain('ffmpeg-core.wasm');
    if (pack.dir === 'core-mt-0.12.10') expect(files).toContain('ffmpeg-core.worker.js');
    for (const asset of pack.files) {
      const data = readFileSync('public/m0/' + pack.dir + '/' + asset.name);
      expect(data.length).toBe(asset.bytes);
      expect(createHash('sha256').update(data).digest('hex')).toBe(asset.sha256);
    }
  }
});

it('rejects missing, shifted, truncated and mismatched partial responses', () => {
  const matches = (header: string | null) => rangeMatches(header, 32, 63, 100);
  expect(matches('bytes 32-63/100')).toBe(true);
  for (const header of [null, 'bytes 31-63/100', 'bytes 32-62/100', 'bytes 32-63/99'])
    expect(matches(header)).toBe(false);
});

it('keeps all six sections and omits private source names from Markdown', () => {
  const report = makeReport('裝置', ['A', 'B', 'C', 'D', 'E', 'F'], new Set([1]),
    [{ source: '系統分享', name: 'private.png', size: 17 }], '相簿');
  expect(report.match(/^## /gm)).toHaveLength(6);
  expect(report).toContain('背景與中斷韌性 (執行中)');
  expect(report).toContain('相簿');
  expect(report).toContain('17 B');
  expect(report).not.toContain('private.png');
});
