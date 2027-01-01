import { useSyncExternalStore } from 'react';
import { storage } from '../storage/names';
import packs from './assets.json';
import { base, cacheName, download } from './download';
import { measure, capabilities } from './probes';
import { listen, type Arrival } from './share';

import { makeReport, titles } from './report';
const results = titles.map(() => '尚未測試');
const running = new Set<number>();
const arrivals: Arrival[] = [];
let revision = 0;
let refresh = () => {};
function subscribe(fn: () => void) {
  refresh = fn;
  return () => { refresh = () => {}; };
}
function change() { revision++; refresh(); }
function log(i: number, text: string) { results[i] = text; change(); }
const marker = (i: number) => storage.settings + ':m0:' + base + i;
function remember(i: number, value?: string) {
  try {
    if (value) sessionStorage.setItem(marker(i), value);
    else sessionStorage.removeItem(marker(i));
  } catch { /* Private browsing may block storage. */ }
}
export const busy = () => running.size > 0;
async function run(i: number, task: () => Promise<void>) {
  if (running.has(i)) return;
  running.add(i);
  change();
  try { await task(); }
  catch (error) {
    const name = (error as Error).name;
    const reason = name === 'QuotaExceededError' ? 'STORAGE_FULL' :
      /out of memory|allocation failed/i.test(String(error)) ? 'OOM' : name;
    log(i, results[i] + '\n失敗 ' + reason);
  } finally {
    remember(i);
    running.delete(i);
    change();
  }
}

let during = 0;
let source = '未指定';
function received(files: Arrival[]) {
  arrivals.push(...files);
  if (running.has(1)) during += files.length;
  log(3, '已收到 ' + arrivals.length + ' 個檔案');
}

function background() {
  during = 0;
  const worker = new Worker(new URL('./background.worker.ts', import.meta.url));
  let hidden = 0;
  let since = 0;
  let switches = 0;
  function visibility() {
    if (document.hidden) { since = Date.now(); switches++; }
    else if (since) { hidden += Date.now() - since; since = 0; }
  }
  document.addEventListener('visibilitychange', visibility);
  return new Promise<void>(resolve => {
    function finish(text: string) {
      clearTimeout(timeout);
      worker.terminate();
      document.removeEventListener('visibilitychange', visibility);
      log(1, text);
      resolve();
    }
    const timeout = setTimeout(() => finish(results[1] + '\n逾時, 未確認存活'), 120000);
    worker.onerror = () => finish(results[1] + '\nWorker 失敗');
    worker.onmessage = ({ data: { elapsed, gap, done, value } }) => {
      const away = hidden + (since ? Date.now() - since : 0);
      const text = elapsed / 1000 + ' s, 背景 ' + switches + ' 次共 ' + away / 1000 +
        ' s, 心跳延遲累計 ' + gap / 1000 + ' s, 運算值 ' + value +
        (during ? ', 任務中收到 ' + during + ' 個檔案' : ', 未測再次分享');
      if (done) finish('存活完成, ' + text);
      else { remember(1, text); log(1, text); }
    };
    remember(1, 'Worker 啟動');
    log(1, 'Worker 啟動');
    worker.postMessage(null);
  });
}

let clip: File | undefined;
const scores = new Map<string, string>();
function benchmark(pack: typeof packs[number]) {
  const record = (value: string) => {
    scores.set(pack.dir, value);
    log(4, [...scores].map(([key, score]) => key + ' ' + score).join('\n'));
  };
  if (pack.core === 'core-mt' && !crossOriginIsolated) {
    record('未隔離, 請改測單執行緒');
    return Promise.resolve();
  }
  record('執行中');
  const worker = new Worker(new URL('./benchmark.worker.ts', import.meta.url));
  return new Promise<void>(resolve => {
    function finish(text: string) {
      clearTimeout(timeout);
      worker.terminate();
      record(text);
      resolve();
    }
    const timeout = setTimeout(() => finish('逾時失敗'), 180000);
    worker.onerror = () => finish('Worker 失敗');
    worker.onmessage = e => finish(e.data);
    worker.postMessage({ pack, base, file: clip, cacheName });
  });
}

let controller: AbortController | undefined;
let space = '持久儲存未測試';
let progress = '下載未測試';
const updateStorage = () => log(5, space + '\n' + progress);
async function persist() {
  const granted = await navigator.storage.persist();
  const { usage, quota } = await navigator.storage.estimate();
  space = 'persist = ' + granted + ', 估計剩餘 ' + (quota != null && usage != null ? quota - usage + ' B' : '未知');
  updateStorage();
}
async function transfer(resume: boolean) {
  controller = new AbortController();
  const previous = resume ? progress + '\n' : '';
  progress = previous + '下載中';
  updateStorage();
  try {
    await download(resume, controller.signal, value => { progress = previous + value; updateStorage(); });
  } finally { controller = undefined; }
}

let message = '';
let manual = '';
async function copy() {
  const device = ['OS / 瀏覽器 ' + navigator.userAgent, '螢幕 ' + screen.width + 'x' + screen.height + ', DPR ' + devicePixelRatio,
    'crossOriginIsolated = ' + crossOriginIsolated].join('\n');
  const report = makeReport(device, results, running, arrivals, source);
  try { await navigator.clipboard.writeText(report); message = '已複製'; manual = ''; }
  catch { message = '剪貼簿不可用, 請手動複製'; manual = report; }
  change();
}
function inspect() { return run(2, async () => log(2, await capabilities())); }
export function startLab(register: typeof listen = listen) {
  for (const i of [0, 1]) {
    try {
      const last = sessionStorage.getItem(marker(i));
      if (last) log(i, last + '\n上次未完成, 可能重載或崩潰, OOM 未確認');
    } catch { /* No recovery marker available. */ }
  }
  register(received, () => log(3, '領取失敗'));
  void inspect();
}

export function Lab() {
  useSyncExternalStore(subscribe, () => revision);
  const button = <div><button onClick={copy}>一鍵複製 M0 實測報告</button> {message}
    {manual && <textarea readOnly value={manual} onFocus={e => e.target.select()} />}</div>;
  const controls = [
    <><p>選取 200 MB 以上影片或 5000 萬畫素以上照片. 可能造成分頁崩潰, 請先儲存其他工作.</p>
      <input type="file" style={{ maxWidth: '100%' }} accept="image/*,video/*" disabled={running.has(0)} onChange={e => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (!file) return;
        void run(0, async () => {
          const previous = results[0] === '尚未測試' ? '' : results[0] + '\n';
          await measure(file, text => { remember(0, previous + text); log(0, previous + text); });
          log(0, results[0] + ', 完成, 未觀察到崩潰或 OOM');
        });
      }} /></>,
    <><p>開始後切換 App, 鎖定螢幕再返回, 並從相簿分享檔案. 心跳延遲含排程誤差.</p>
      <button disabled={running.has(1)} onClick={() => run(1, background)}>啟動 60 秒 Worker</button></>,
    <><p>WebCodecs 查詢設定支援度. 偏好硬體不保證實際使用硬體.</p>
      <button disabled={running.has(2)} onClick={inspect}>重新體檢</button></>,
    <><p>安裝 PWA 後由相簿或 LINE 分享, 或在 Windows 選擇開啟檔案的應用程式.
      launchQueue = {String('launchQueue' in window)}. 報告不含檔名.</p>
      <label>本輪分享來源 (手動註記) <select value={source} onChange={e => {
        source = e.target.value;
        change();
      }}>{['未指定', '相簿', 'LINE', '其他'].map(x => <option key={x}>{x}</option>)}</select></label>
      {arrivals.map((a, i) => <div key={i}>{a.source} {a.name} ({a.size} B)</div>)}</>,
    <><p>預設使用本機生成的 3 秒短片, 也可自選. 轉為 640x360 H.264, 24 fps, 最多 3 秒, 無音訊.
      每組首次載入約 33 MB. <a href={import.meta.env.BASE_URL + 'NOTICE.txt'}>授權聲明</a></p>
      <input type="file" style={{ maxWidth: '100%' }} accept="video/*" disabled={running.has(4)} onChange={e => {
        clip = e.target.files?.[0]; scores.clear(); log(4, clip ? '自選短片' : '內建短片');
      }} />
      {packs.map(pack => <button key={pack.dir} disabled={running.has(4)}
        onClick={() => run(4, () => benchmark(pack))}>{pack.dir}</button>)}
      <button disabled={running.has(4)} onClick={() => run(4, async () => {
        for (const pack of packs) await benchmark(pack);
      })}>依序跑四組</button></>,
    <><button disabled={running.has(5)} onClick={() => run(5, persist)}>要求持久儲存並估算空間</button>
      <button disabled={running.has(5)} onClick={() => run(5, () => transfer(false))}>下載測試 (32 MB)</button>
      <button disabled={!controller} onClick={() => controller?.abort()}>模擬中斷</button>
      <button disabled={running.has(5)} onClick={() => run(5, () => transfer(true))}>續傳／恢復</button></>,
  ];
  return <>{button}{titles.map((title, i) => <fieldset key={title} style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
    <legend>{i + 1}. {title}</legend>{controls[i]}
    {results[i].split('\n').map((line, n) => <div key={n}>{line}</div>)}
  </fieldset>)}{button}</>;
}
