import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

import { createHash } from 'node:crypto';
import packs from '../src/m0/assets.json' with { type: 'json' };

export { packs };
export function checkAsset(file, data) {
  return data.length === file.bytes && createHash('sha256').update(data).digest('hex') === file.sha256;
}

export function verifyAssets(root) {
  const paths = new Set();
  for (const { dir, files } of packs) {
    for (const file of files) {
      const path = 'm0/' + dir + '/' + file.name;
      if (!checkAsset(file, readFileSync(root + '/' + path))) throw Error('Invalid asset: ' + path);
      paths.add(path);
    }
  }
  return paths;
}

function files(root) {
  return readdirSync(root, { recursive: true }).map(file => file.replaceAll('\\', '/'));
}

function imports(file, code) {
  const sources = [];
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier) sources.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && (
      node.expression.kind === ts.SyntaxKind.ImportKeyword ||
      node.expression.getText() === 'require' || node.expression.getText().startsWith('import.meta.glob')
    )) {
      const arg = node.arguments[0];
      sources.push(!node.expression.getText().startsWith('import.meta.glob') && arg && ts.isStringLiteralLike(arg) ? arg.text : '');
    } else if (ts.isImportTypeNode(node)) {
      sources.push(node.argument.literal?.text ?? '');
    } else if (ts.isExternalModuleReference(node)) {
      sources.push(node.expression.text);
    }
    ts.forEachChild(node, visit);
  }
  visit(ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true));
  return sources;
}

export function checkModules(modules) {
  const errors = [];
  const graph = new Map();
  for (const [file, code] of Object.entries(modules)) {
    const edges = [];
    graph.set(file, edges);
    const core = file.startsWith('core/');
    const manifest = file.endsWith('/manifest.ts');
    const worker = !manifest && /^(workers|engines)\//.test(file);
    for (const spec of imports(file, code)) {
      const reject = () => errors.push(file + ' -> ' + (spec || 'nonliteral import'));
      if (!spec.startsWith('.') && !spec.startsWith('/src/')) {
        if (!worker && (core || manifest || !/^(react(?:-dom)?(?:\/.*)?|lucide-react|virtual:pwa-register)$/.test(spec))) reject();
        if (worker && (!spec || /^(?:https?:)?\/\//.test(spec))) reject();
        continue;
      }
      const path = spec.startsWith('/src/') ? posix.normalize(spec.slice(5)) : posix.join(posix.dirname(file), spec);
      const stem = path.split('?')[0].replace(/\.[cm]?[jt]sx?$/, '');
      const target = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.mts', '/index.ts', '/index.tsx']
        .map(ext => stem + ext).find(name => Object.hasOwn(modules, name));
      if (target) edges.push(target);
      if ((core && !stem.startsWith('core/')) ||
          (manifest && !stem.startsWith('core/')) ||
          (!worker && (/^workers\//.test(stem) ||
            (stem.startsWith('engines/') && !/^engines\/[^/]+\/manifest(?:\.ts)?$/.test(path)) ||
            (stem.startsWith('../') && stem !== '../package.json')))) reject();
    }
  }
  const seen = new Set();
  const active = new Set();
  function visit(file) {
    if (active.has(file)) errors.push('cycle: ' + [...active, file].join(' -> '));
    if (seen.has(file)) return;
    seen.add(file);
    active.add(file);
    graph.get(file).forEach(visit);
    active.delete(file);
  }
  graph.forEach((_, file) => visit(file));
  return errors;
}

export function checkOutput(file, code) {
  if (file === 'sw.js') {
    const entries = [...code.matchAll(/"url"\s*:\s*"([^"]+)"/g)].map(match => match[1]);
    if (!entries.includes('index.html') || !entries.includes('manifest.webmanifest') ||
        !entries.some(url => url.startsWith('assets/index-')) ||
        entries.some(url => !/^(index\.html|manifest\.webmanifest|icon-(?:192|512)\.png|assets\/[\w.-]+\.(js|css))$/.test(url)) ||
        code.includes('__WB_MANIFEST')) return ['invalid shell precache'];
  }
  // React embeds diagnostic links and XML namespaces, neither loads a resource.
  const literals = code.replaceAll('https://react.dev/errors/', '')
    .replace(/http:\/\/www\.w3\.org\/(?:2000\/svg|1998\/Math\/MathML|1999\/xlink|XML\/1998\/namespace)/g, '');
  return /https?:\/\/|(?:["'\x60(=]\s*)\/\/[\w.-]+/i.test(literals)
    ? [file + ': external resource'] : [];
}

export function checkEntrances(manifest, base) {
  const errors = [];
  const share = manifest.share_target;
  if (share?.action !== base + 'share' || share.method !== 'POST' || share.enctype !== 'multipart/form-data' ||
      !share.params?.files?.some(f => f.name === 'files' && f.accept?.includes('image/*')))
    errors.push('manifest: share_target');
  const handler = manifest.file_handlers?.[0];
  if (handler?.action !== base || !['jpg', 'jpeg', 'png', 'webp'].every(ext =>
    handler.accept?.['image/' + (ext === 'jpg' ? 'jpeg' : ext)]?.includes('.' + ext)))
    errors.push('manifest: file_handlers');
  const mode = manifest.launch_handler?.client_mode;
  if ((Array.isArray(mode) ? mode[0] : mode) !== 'focus-existing') errors.push('manifest: launch_handler');
  return errors;
}

export function verifyOutput(root, base) {
  const errors = [];
  const assets = verifyAssets(root);
  for (const file of files(root)) {
    if (assets.has(file)) continue; // Exact upstream bytes, including Emscripten diagnostic links.
    if (file.startsWith('m0/') && statSync(root + '/' + file).isFile())
      errors.push(file + ': unlisted asset');
    if (/\.(wasm|woff2?|otf|ttf)$/i.test(file)) errors.push(file + ': unexpected heavy asset');
    if (/\.(html|[cm]?js|css|webmanifest|json|svg)$/i.test(file)) {
      errors.push(...checkOutput(file, readFileSync(root + '/' + file, 'utf8')));
    }
  }
  const manifest = JSON.parse(readFileSync(root + '/manifest.webmanifest', 'utf8'));
  for (const key of ['id', 'start_url', 'scope']) {
    if (manifest[key] !== (base ?? manifest.scope)) errors.push('manifest: ' + key);
  }
  errors.push(...checkEntrances(manifest, base ?? manifest.scope));
  for (const name of ['NOTICE.txt', 'GPL-2.0.txt', 'icon-192.png', 'icon-512.png']) {
    if (!existsSync(root + '/' + name)) errors.push('Missing ' + name);
  }
  if (!existsSync(root + '/sw.js')) errors.push('missing service worker');
  if (errors.length) throw Error(errors.join('\n'));
  console.log('Verified shell output: ' + manifest.scope);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  verifyAssets('public');
  const modules = files('src').filter(file => /\.[cm]?[jt]sx?$/.test(file))
    .map(file => [file, readFileSync('src/' + file, 'utf8')]);
  const errors = checkModules(Object.fromEntries(modules));
  if (errors.length) throw Error(errors.join('\n'));
  console.log('Source: 0 violations, 0 cycles');
  if (existsSync('dist')) verifyOutput('dist');
}
