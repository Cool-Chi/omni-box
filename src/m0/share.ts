import { storage } from '../storage/names';

export const inbox = storage.database + '-m0-inbox';
export type Arrival = { source: string; name: string; size: number };

export async function receive(request: Request, scope: string) {
  const body = await request.formData();
  const files = body.getAll('files').filter((f): f is File => typeof f !== 'string');
  if (!files.length) throw Error('Empty share');
  const url = new URL('inbox/' + crypto.randomUUID(), scope).href;
  const cache = await caches.open(inbox);
  await cache.put(url, new Response(body, { headers: { 'X-Received': String(Date.now()) } }));
  return { url, entries: files.map(({ name, size }) => ({ name, size, source: '系統分享' })) };
}

export function listen(onArrival: (entries: Arrival[]) => void, failed: () => void) {
  const scope = new URL(import.meta.env.BASE_URL, location.origin).href;
  const seen = new Set<string>();
  function deliver(key: string, entries: Arrival[]) {
    if (seen.has(key)) return;
    seen.add(key);
    onArrival(entries);
  }
  navigator.serviceWorker?.addEventListener('message', ({ data }) => {
    if (data?.url?.startsWith(scope + 'inbox/')) {
      deliver(data.url, data.entries);
      void drain().catch(failed);
    }
  });
  async function drain() {
    const cache = await caches.open(inbox);
    for (const key of await cache.keys()) {
      if (!key.url.startsWith(scope + 'inbox/')) continue;
      const response = await cache.match(key);
      if (!response) continue;
      if (!seen.has(key.url) && Date.now() - Number(response.headers.get('X-Received')) < 300000) {
        const files = (await response.formData()).getAll('files');
        deliver(key.url, files.flatMap(file => typeof file === 'string' ? [] :
          [{ source: '系統分享', name: file.name, size: file.size }]));
      }
      await cache.delete(key);
    }
  }
  if ('caches' in window) void drain().catch(failed);
  if (location.search === '?share=failed') failed();
  type Queue = { setConsumer(fn: (params: { files: FileSystemFileHandle[] }) => void): void };
  (window as Window & { launchQueue?: Queue }).launchQueue?.setConsumer(({ files }) => {
    for (const handle of files) {
      void handle.getFile().then(({ name, size }) =>
        onArrival([{ name, size, source: 'Windows 開檔' }])).catch(failed);
    }
  });
}
