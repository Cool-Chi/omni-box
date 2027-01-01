import { expect, it } from 'vitest';
import { checkModules, checkOutput } from '../scripts/verify-guards.mjs';

it.each([
  ['core/a.ts', "import type { X } from '../ui/contracts'"],
  ['core/a.ts', "export * from '../engines/x/manifest'"],
  ['core/a.ts', "import('fflate')"],
  ['app/a.ts', "import('../engines/x/adapter.ts')"],
  ['app/a.ts', "import '../workers/load'"],
  ['engines/x/manifest.ts', "import '@ffmpeg/ffmpeg'"],
  ['app/a.ts', "import.meta.glob('./**/*.ts')"],
  ['app/a.ts', "import '/src/app/../engines/x/adapter'"],
  ['app/a.ts', "import '../engines/x/manifest.jsx'"],
  ['ui/a.ts', "import(name)"],
])('rejects forbidden dependency in %s: %s', (file, code) => {
  expect(checkModules({ [file]: code })).toHaveLength(1);
});

it('detects cycles and permits the manifest and worker boundaries', () => {
  expect(checkModules({ 'core/a.ts': "import './b'", 'core/b.ts': "import './a'" }))
    .toEqual([expect.stringContaining('cycle')]);
  expect(checkModules({
    'app/a.ts': "import '../engines/x/manifest'",
    'workers/load.ts': "import('../engines/x/adapter')",
  })).toEqual([]);
});

it.each(['const font = "https://static.example.org/a.woff2"', '<script src="//cdn.test/a.js">', 'url(https://example.test/font)',
  "import('https://example.test/code')", 'fetch("https://other.test/x")'])(
  'rejects remote assets in %s', code => expect(checkOutput('bundle.js', code)).toHaveLength(1),
);

it('requires index.html in injected entries, not just a fallback URL', () => {
  expect(checkOutput('sw.js', "const index = 'index.html'; const entries = []")).toHaveLength(1);
});
