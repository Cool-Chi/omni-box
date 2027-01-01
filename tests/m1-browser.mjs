import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { build, preview } from 'vite';
import { checkUI } from './ui-browser.mjs';

const base = JSON.parse(readFileSync('dist/manifest.webmanifest')).scope;
const bundle = await build({
  configFile: false, base, publicDir: false, logLevel: 'error',
  build: { write: false, rollupOptions: { input: 'tests/browser-entry.ts' } },
});
const server = await preview({
  configFile: false, base, preview: { host: '127.0.0.1', port: 0, open: false },
  plugins: [{ name: 'browser-fixture', configurePreviewServer(server) {
    server.middlewares.use((req, res, next) => {
      if (req.url === base + 'fixture') return res.writeHead(200, {'Content-Type':'text/html'})
        .end('<link rel="icon" href="./icon-192.png"><title>fixture</title>');
      const chunk = bundle.output.find(o => base + o.fileName === req.url);
      if (!chunk) return next();
      res.writeHead(200, {'Content-Type':'application/javascript'}).end(chunk.code ?? chunk.source);
    });
  }}],
});
const url = 'http://127.0.0.1:' + server.httpServer.address().port + base;
const browser = spawn(process.argv[2], [
  '--headless', '--no-first-run', '--disable-background-networking', '--remote-debugging-port=0',
  '--user-data-dir=' + resolve('.local-plans/m1-browser'), 'about:blank',
], { windowsHide: true });
const timer = setTimeout(() => { browser.kill(); process.exit(1); }, 45000);
try {
  let port;
  for await (const data of browser.stderr) {
    port = String(data).match(/DevTools listening on ws:\/\/127.0.0.1:(\d+)/)?.[1];
    if (port) break;
  }
  const pages = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  const ws = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
  await once(ws, 'open');
  let id = 0;
  const calls = new Map();
  const errors = [];
  ws.onmessage = ({data}) => {
    const m = JSON.parse(data);
    if (m.method === 'Runtime.exceptionThrown' ||
        (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') ||
        (m.method === 'Log.entryAdded' && m.params.entry.level === 'error'))
      errors.push(m.params);
    calls.get(m.id)?.(m.result);
    calls.delete(m.id);
  };
  const send = (method, params = {}) => new Promise(done => {
    calls.set(++id, done);
    ws.send(JSON.stringify({ id, method, params }));
  });
  async function run(expression) {
    const r = await send('Runtime.evaluate', {expression, awaitPromise:true, returnByValue:true});
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  }
  async function until(expr) {
    for (let n = 0; n < 100; n++) {
      await wait(100);
      if (await run(expr)) return;
    }
    throw Error('Timed out: ' + expr);
  }
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Page.navigate', {url: url + 'fixture'});
  await until("document.title === 'fixture'");
  const entry = bundle.output.find(o => o.isEntry).fileName;
  assert.equal(await run("import('./" + entry + "').then(() => window.check())"), 'ok');
  await send('Page.navigate', {url});
  await until("document.body?.innerText.includes('上次轉換') && document.body.innerText.includes('已收到 1 個檔案')");
  assert.equal(await run("caches.open('omni-box-db-inbox').then(async c => (await c.keys()).length)"), 0);
  assert.equal(await run(`navigator.storage.getDirectory().then(async root=>{
    const dir = await root.getDirectoryHandle('omni-box-results');
    let n=0;
    for await(const handle of dir.values()) if(handle.kind==='directory') n++;
    return n;
  })`), 1);
  await send('Page.reload');
  await until("document.readyState === 'complete' && !document.body.innerText.includes('上次轉換') && !!document.querySelector('h1')");
  assert.equal(await run("!!document.querySelector('input[type=file][multiple]') && !document.body.innerText.includes('M0')"), true);
  assert.equal(await run("document.body.innerText.includes('已收到 1 個檔案')"), false);
  await run(`(() => {
    const form = document.createElement('form');
    form.action = './share';
    form.method = 'post';
    form.enctype = 'multipart/form-data';
    form.onformdata = event => {
      for (const name of ['a.png','b.png'])
        event.formData.append('files', new File([new Uint8Array([1,2,3])], name));
    };
    document.body.append(form);
    form.requestSubmit();
  })()`);
  await until("location.search === '?share=received' && document.body?.innerText.includes('已收到 2 個檔案')");
  console.log('PASS Canvas, queue, OPFS, SW share, restart and acknowledgement');
  await checkUI({run,send,until,url});
  assert.deepEqual(errors, []);
  await send('Browser.close');
  ws.close();
} finally {
  clearTimeout(timer);
  browser.kill();
  await server.close();
}
