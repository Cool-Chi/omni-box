import { storage } from '../storage/names';
import { enqueue, inbox, type Source } from './inbox';

const marker = storage.settings + ':running:' + import.meta.env.BASE_URL;

function markRunning(active: boolean) {
  if (active) localStorage.setItem(marker, '1');
  else localStorage.removeItem(marker);
}

export function interrupted() {
  return navigator.locks.request(marker, { ifAvailable: true }, lock => {
    if (!lock || !localStorage.getItem(marker)) return false;
    markRunning(false);
    return true;
  });
}

export function tracked<T>(run: (startupError?: unknown) => Promise<T>) {
  return navigator.locks.request(marker, async () => {
    try { markRunning(true); }
    catch (error) { return run(error); }
    try { return await run(); }
    finally { markRunning(false); }
  });
}

type Accept = (files: File[], source: Source) => Promise<boolean>;

export function drain(scope: string, accept: Accept) {
  return navigator.locks.request(inbox + ':' + scope, async () => {
    const cache = await caches.open(inbox);
    for (const key of await cache.keys()) {
      if (!key.url.startsWith(scope + 'inbox/')) continue;
      const response = await cache.match(key);
      if (!response) continue;
      const source = response.headers.get('X-Source') === 'file-handler' ? 'file-handler' : 'share-target';
      const files = (await response.formData()).getAll('files').filter((f): f is File => typeof f !== 'string');
      if (!files.length || !await accept(files, source)) break;
      await cache.delete(key);
    }
  });
}

export function listen(accept: Accept, failed: () => void, ready: Promise<boolean>) {
  const scope = new URL(import.meta.env.BASE_URL, location.origin).href;
  const poll = () => void ready.then(ok => ok ? drain(scope, accept) : undefined).catch(failed);
  navigator.serviceWorker?.addEventListener('message', ({ data }) => {
    if (data?.type === 'omni-box-share' && data.scope === scope) poll();
  });
  type Queue = { setConsumer(fn: (params: { files: FileSystemFileHandle[]; targetURL?: string }) => void): void };
  (window as Window & { launchQueue?: Queue }).launchQueue?.setConsumer(({ files, targetURL }) => {
    if (targetURL && new URL(targetURL).searchParams.get('share') === 'failed') failed();
    if (!files.length) return poll();
    void Promise.all(files.map(f => f.getFile())).then(items =>
      enqueue(scope, items, 'file-handler')).then(poll).catch(failed);
  });
  if (location.search === '?share=failed') failed();
  poll();
  return poll;
}
