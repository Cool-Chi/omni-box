import { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { version } from '../../package.json';
import { Lab, busy, startLab } from '../m0/lab';
import type { Arrival } from '../m0/share';
import { createRuntime } from './registry';
import { interrupted, listen } from '../pwa/handoff';
import { App, type Receipt } from '../ui/App';
import { preferences, copy } from '../ui/locale';

const isLab = new URLSearchParams(location.search).get('m0') === '1';
const firstLoad = import.meta.env.PROD && 'serviceWorker' in navigator && !navigator.serviceWorker.controller;
const root = createRoot(document.getElementById('root')!);
const runtime = createRuntime();
let receipt: Receipt = {};
let refresh = () => {};
function subscribe(fn: () => void) {
  refresh = fn;
  return () => { refresh = () => {}; };
}
function updateReceipt(fields: Receipt) {
  receipt = { ...receipt, ...fields };
  refresh();
}

function connect(received?:(entries:Arrival[])=>void, failed?:()=>void) {
  let active = false;
  const ready = runtime.then(async app => {
    if (firstLoad) return false;
    if (await interrupted()) updateReceipt({ interrupted:true });
    void navigator.storage.persist?.().catch(() => false);
    app.subscribe(() => {
      const wasActive = active;
      active = app.state.screen !== 'home' && app.state.screen !== 'choose';
      if (wasActive && !active) poll();
      if (app.state.screen === 'home') updateReceipt({count:0});
    });
    return true;
  });
  const poll = listen(async (files, source) => {
    if (active || !await (await runtime).add(files, source)) return false;
    received?.(files.map(({ name, size }) => ({
      name, size, source: source === 'file-handler' ? 'Windows 開檔' : '系統分享',
    })));
    updateReceipt({count:files.length, failed:false});
    return true;
  }, () => { failed?.(); updateReceipt({failed:true}); }, ready);
}

function Shell({app}:{app:Awaited<typeof runtime>}) {
  const status = useSyncExternalStore(subscribe, () => receipt);
  if (!isLab) return <App app={app} receipt={status}/>;
  return <>
    <a href="./">回到 omni-box</a>
    <h1>omni-box M0 實機風險驗證</h1>
    {/Line\//i.test(navigator.userAgent) && <p>請使用外部瀏覽器開啟本頁.</p>}
    <p>版本 v{version}</p>
    <p>crossOriginIsolated = {String(window.crossOriginIsolated)}</p>
    <p>Service Worker 接管 = {String(Boolean(navigator.serviceWorker?.controller))}</p>
    {status.interrupted && <p role="status">{copy['zh-TW'].interrupted}</p>}
    <Lab />
  </>;
}

if (isLab) startLab(connect);
else connect();
void runtime.then(app=>root.render(<Shell app={app}/>),()=>root.render(<p role="alert">{copy[preferences().locale].unavailable}</p>));

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  if (firstLoad) {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  }
  const update = registerSW({
    onNeedRefresh: async function promptUpdate() {
      if (busy() || (!isLab && (await runtime).state.screen !== 'home')) { setTimeout(promptUpdate, 3000); return; }
      if (window.confirm(copy[preferences().locale].update)) void update();
    },
    onRegisterError: error => console.error('Service Worker 註冊失敗', error),
  });
}
