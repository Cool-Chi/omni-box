import { rangeMatches } from './range';
import packs from './assets.json';
import { storage } from '../storage/names';

export const base = new URL(import.meta.env.BASE_URL + 'm0/', location.origin).href;
export const cacheName = storage.engines + ':' + base;
const pack = packs[0];
const asset = pack.files.find(f => f.name.endsWith('.wasm'))!;
const url = base + pack.dir + '/' + asset.name;

export async function download(resume: boolean, signal: AbortSignal, log: (s: string) => void) {
  const cache = await caches.open(cacheName + ':partial');
  if (!resume) await cache.delete(url);
  const previous = resume && await cache.match(url);
  let parts: Blob[] = previous ? [await previous.blob()] : [];
  let offset = parts[0]?.size ?? 0;
  let mode = offset ? '續傳' : '從頭下載';
  try {
    while (offset < asset.bytes) {
      signal.throwIfAborted();
      const end = Math.min(offset + 2 ** 20, asset.bytes) - 1;
      const res = await fetch(url, {
        headers: { Range: 'bytes=' + offset + '-' + end }, cache: 'no-store', signal, redirect: 'error',
      });
      if (res.status === 206) {
        if (!rangeMatches(res.headers.get('Content-Range'), offset, end, asset.bytes))
          throw Error('Content-Range');
        const part = await res.blob();
        if (part.size !== end + 1 - offset) throw Error('Length');
        parts.push(part);
        offset += part.size;
      } else if (res.status === 200 && res.body) {
        mode = '伺服器未分段, 重新下載';
        parts = [];
        offset = 0;
        const reader = res.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          parts.push(new Blob([value]));
          offset += value.length;
          log(mode + ' ' + offset + ' B');
        }
        break;
      } else throw Error('HTTP');
      log(mode + ' ' + offset + ' / ' + asset.bytes + ' B');
      // Leave time for a manual interruption even on localhost.
      await new Promise(resolve => setTimeout(resolve, 120));
    }
    signal.throwIfAborted();
  } catch (error) {
    if (offset) await cache.put(url, new Response(new Blob(parts)));
    if (signal.aborted) return log('已中斷, 已保存 ' + offset + ' B');
    throw error;
  }
  const data = new Blob(parts);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', await data.arrayBuffer()));
  if (data.size !== asset.bytes || Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') !== asset.sha256) {
    await cache.delete(url);
    return log('大小或 SHA-256 核對失敗, 請重新下載');
  }
  await (await caches.open(cacheName)).put(url, new Response(data));
  await cache.delete(url);
  log(mode + '成功 ' + data.size + ' B, SHA-256 通過');
}
