import { receive } from './pwa/inbox';
import { isolationHeaders } from './pwa/isolation';
import { storage } from './storage/names';

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: { url: string; revision: string | null }[];
};

const scope = self.registration.scope;
const entries = self.__WB_MANIFEST;
const shell = new Set(entries.map(entry => new URL(entry.url, scope).href));
const index = new URL('index.html', scope).href;
const prefix = `${storage.shell}:${scope}:`;

// A waiting update must never replace the active shell.
const cacheName = crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(entries)))
  .then(hash => prefix + Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join(''));

self.addEventListener('install', event => {
  event.waitUntil(cacheName.then(async name => {
    const cache = await caches.open(name);
    await cache.addAll([...shell].map(url => new Request(url, { cache: 'reload' })));
  }));
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil(cacheName.then(async active => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== active) await caches.delete(key);
    }
    await self.clients.claim();
  }));
});

async function serve(url: string) {
  const cache = await caches.open(await cacheName);
  const response = await cache.match(url) ?? await fetch(url);
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(isolationHeaders)) headers.set(key, value);
  return new Response(response.body, {
    status: response.status, statusText: response.statusText, headers,
  });
}

self.addEventListener('fetch', event => {
  if (event.request.method === 'POST' && event.request.url === scope + 'share') {
    event.respondWith((async () => {
      try {
        await receive(event.request, scope);
        // Navigations hand off via redirect or launchQueue. The outgoing page must not acknowledge.
        if (event.request.mode !== 'navigate') {
          for (const client of await self.clients.matchAll({ type: 'window' })) {
            if (client.url.startsWith(scope)) client.postMessage({ type: 'omni-box-share', scope });
          }
        }
        return Response.redirect(scope + '?share=received', 303);
      } catch {
        return Response.redirect(scope + '?share=failed', 303);
      }
    })());
    return;
  }
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  const engineBase = scope + 'm0/';
  if (url.href.startsWith(engineBase) && !event.request.headers.has('Range')) {
    event.respondWith((async () => {
      const engines = await caches.open(storage.engines + ':' + engineBase);
      return await engines.match(event.request) ?? fetch(event.request);
    })());
    return;
  }
  url.search = '';
  const key = url.href === scope ? index : url.href;
  if (shell.has(key)) event.respondWith(serve(key));
});
