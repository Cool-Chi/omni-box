import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { checkAsset, packs } from './verify-guards.mjs';
import sources from './sources.json' with { type: 'json' };

mkdirSync('.local-plans', { recursive: true });
let downloaded = 0;
let deployed = 0;
for (const { dir, files } of packs) {
  const { source, integrity, license } = sources.archives[dir];
  const response = await fetch(source, { signal: AbortSignal.timeout(55000) });
  if (!response.ok) throw Error(source + ' ' + response.status);
  const archive = Buffer.from(await response.arrayBuffer());
  if ('sha512-' + createHash('sha512').update(archive).digest('base64') !== integrity)
    throw Error('Archive integrity mismatch: ' + dir);
  downloaded += archive.length;
  const path = '.local-plans/' + dir + '.tgz';
  writeFileSync(path, archive);
  mkdirSync('public/m0/' + dir, { recursive: true });
  for (const file of files) {
    const data = execFileSync('tar', ['-xOf', path, 'package/dist/umd/' + file.name],
      { maxBuffer: 40000000, windowsHide: true, timeout: 30000 });
    if (!checkAsset(file, data)) throw Error('SHA-256 or size mismatch: ' + dir + '/' + file.name);
    writeFileSync('public/m0/' + dir + '/' + file.name, data);
    deployed += data.length;
    console.log(dir, license, file.name, data.length, 'SHA-256 OK');
  }
}
console.log({ downloaded, deployed });
