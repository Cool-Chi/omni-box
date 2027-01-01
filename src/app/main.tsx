import { useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { version } from '../../package.json';

import { Lab, busy, startLab } from '../m0/lab';
import { createRuntime } from './registry';
import { interrupted, listen } from '../pwa/handoff';
import { language, messages } from '../core/naming';

const copy = messages[language(navigator.language)];
const firstLoad = import.meta.env.PROD && 'serviceWorker' in navigator && !navigator.serviceWorker.controller;
const runtime = createRuntime();
let active = false;
let notice = '';
let previous = '';
let refresh = () => {};
function subscribe(fn: () => void) {
  refresh = fn;
  return () => { refresh = () => {}; };
}
startLab((received, failed) => {
  const ready = runtime.then(async app => {
    // The first uncontrolled document will be replaced by the SW takeover reload.
    if (firstLoad) return false;
    if (await interrupted()) { previous = copy.interrupted; refresh(); }
    void navigator.storage.persist?.().catch(() => false);
    app.subscribe(() => {
      const wasActive = active;
      active = app.state.screen !== 'home' && app.state.screen !== 'choose';
      if (wasActive && !active) poll();
    });
    return true;
  });
  const poll = listen(async (files, source) => {
    if (active || !await (await runtime).add(files, source)) return false;
    received(files.map(({ name, size }) => ({
      name, size, source: source === 'file-handler' ? 'Windows 開檔' : '系統分享',
    })));
    notice = copy.received.replace('{count}', String(files.length));
    refresh();
    return true;
  }, () => { failed(); notice = copy.failed; refresh(); }, ready);
});
function Shell() {
  const status = useSyncExternalStore(subscribe, () => [previous, notice].filter(Boolean).join(' '));
  return (
    <>
      <h1>omni-box M0 實機風險驗證</h1>
      {/Line\//i.test(navigator.userAgent) && <p>請使用外部瀏覽器開啟本頁.</p>}
      <p>版本 v{version}</p>
      <p>crossOriginIsolated = {String(window.crossOriginIsolated)}</p>
      <p>Service Worker 接管 = {String(Boolean(navigator.serviceWorker?.controller))}</p>
      {status && <p role="status">{status}</p>}
      <Lab />
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Shell />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {

  if (firstLoad) {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  }
  const update = registerSW({
    onNeedRefresh: async function promptUpdate() {
      if (busy() || (await runtime).state.screen !== 'home') { setTimeout(promptUpdate, 3000); return; }
      if (window.confirm('有新版本, 要重新載入嗎?')) void update();
    },
    onRegisterError: error => console.error('Service Worker 註冊失敗', error),
  });
}
