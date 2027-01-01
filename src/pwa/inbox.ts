import { storage } from '../storage/names';

export const inbox = storage.database + '-inbox';
export type Source = 'share-target' | 'file-handler';

export async function receive(request: Request, scope: string) {
  const body = await request.formData();
  const files = body.getAll('files').filter((f): f is File => typeof f !== 'string');
  if (!files.length) throw Error('UNSUPPORTED_INPUT');
  await enqueue(scope, files, 'share-target');
}

export async function enqueue(scope: string, files: File[], source: Source) {
  const body = new FormData();
  for (const file of files) body.append('files', file);
  const cache = await caches.open(inbox);
  await cache.put(scope + 'inbox/' + crypto.randomUUID(), new Response(body, {
    headers: { 'X-Source': source },
  }));
}
