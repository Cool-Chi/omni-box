import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { version } from '../../package.json';

import { Lab, busy, startLab } from '../m0/lab';

startLab();
function Shell() {
  return (
    <>
      <h1>omni-box M0 實機風險驗證</h1>
      {/Line\//i.test(navigator.userAgent) && <p>請使用外部瀏覽器開啟本頁.</p>}
      <p>版本 v{version}</p>
      <p>crossOriginIsolated = {String(window.crossOriginIsolated)}</p>
      <p>Service Worker 接管 = {String(Boolean(navigator.serviceWorker?.controller))}</p>
      <Lab />
    </>
  );
}

createRoot(document.getElementById('root')!).render(<Shell />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  const firstLoad = !navigator.serviceWorker.controller;
  if (firstLoad) {
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
  }
  const update = registerSW({
    onNeedRefresh: function promptUpdate() {
      if (busy()) { setTimeout(promptUpdate, 3000); return; }
      if (window.confirm('有新版本, 要重新載入嗎?')) void update();
    },
    onRegisterError: error => console.error('Service Worker 註冊失敗', error),
  });
}
