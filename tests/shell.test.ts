import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { storage } from '../src/storage/names';

it('namespaces every storage location', () => {
  expect(storage).toMatchObject({
    shell: 'omni-box-shell', database: 'omni-box-db',
    directory: 'omni-box-results', settings: 'omni-box-settings',
  });
  for (const name of Object.values(storage)) expect(name).toMatch(/^omni-box-/);
});

// The contract reference implies exported declarations and readonly fields.
function describeTypes(source: string) {
  return source
    .replace(/\/\/.*|\/\*.*?\*\//g, '')
    .replace(/^(?:import|export type \{)[^;]+;/gm, '')
    .replace(/export (?:type|interface) /g, '\n@')
    .replace(/readonly (?=[\w?]+:|\[.+ in )/g, '')
    .replace(/\s+/g, ' ')
    .replace(/ *([{}|:;,=<>()[\]]) */g, '$1')
    .replace(/,([)>])/g, '$1')
    .replace(/;? *@/g, '\n')
    .replace(/;}/g, '}')
    .replaceAll('=|', '=')
    .replaceAll(';', '; ')
    .replaceAll('}|{', '}\n  | {')
    .trim();
}

it.each(['core', 'ui'])('documents the complete %s contract', layer => {
  const read = (path: string) => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
  const source = read('src/' + layer + '/contracts.ts');
  expect(read('docs/DATA_CONTRACTS.md')).toContain(describeTypes(source));
});
