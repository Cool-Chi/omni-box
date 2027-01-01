import type { ResultFile, ResultRecord, ResultStore } from '../core/contracts';
import { verifyImage } from '../core/image';
import { storage } from './names';

async function root() {
  return (await navigator.storage.getDirectory()).getDirectoryHandle(storage.directory, { create: true });
}

function validId(id: string) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw Error('OUTPUT_MISMATCH');
  return id;
}

async function write(dir: FileSystemDirectoryHandle, name: string, blob: Blob, signal?: AbortSignal) {
  const handle = await dir.getFileHandle(name, { create: true });
  await blob.stream().pipeTo(await handle.createWritable(), { signal });
}

// A record becomes visible only when the last (metadata) stream closes.
export async function commit(source: Parameters<ResultStore['commit']>[0],
  artifacts: Parameters<ResultStore['commit']>[1], signal?: AbortSignal) {
  return navigator.locks.request(storage.directory, async () => {
    const parent = await root();
    const id = crypto.randomUUID();
    const dir = await parent.getDirectoryHandle(id, { create: true });
    try {
      const files: ResultFile[] = [];
      for (const { meta, ref } of artifacts) {
        signal?.throwIfAborted();
        if (ref.kind !== 'blob' || !meta.format || /[/\\]/.test(meta.name)) throw Error('OUTPUT_MISMATCH');
        verifyImage(new Uint8Array(await ref.blob.slice(0, 16).arrayBuffer()), meta.format);
        const key = String(files.length);
        await write(dir, key, ref.blob, signal);
        files.push({ ...meta, bytes: ref.blob.size, opfsPath: id + '/' + key });
      }
      const record: ResultRecord = { id, createdAt: Date.now(), sourceName: source.name, intent: source.intent,
        files: [files[0], ...files.slice(1)] };
      await write(dir, 'record.json', new Blob([JSON.stringify(record)]), signal);
      return record;
    } catch (error) {
      await parent.removeEntry(id, { recursive: true });
      throw error;
    }
  });
}

async function list() {
  return navigator.locks.request(storage.directory, async () => {
    const parent = await root();
    const records: ResultRecord[] = [];
    for await (const [id, handle] of parent.entries()) {
      if (handle.kind !== 'directory' || !/^[a-f0-9-]{36}$/.test(id)) continue;
      const dir = await parent.getDirectoryHandle(id);
      try {
        const file = await (await dir.getFileHandle('record.json')).getFile();
        if (file.size) {
          const record: ResultRecord = JSON.parse(await file.text());
          if (record.id === id) records.push(record);
          continue;
        }
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'NotFoundError')) throw error;
      }
      // A restart may have interrupted a write before the metadata commit.
      await parent.removeEntry(id, { recursive: true });
    }
    return records.sort((a,b) => b.createdAt - a.createdAt);
  });
}

export const results: ResultStore = {
  commit, list,
  async read(file) {
    const [id, key, ...rest] = file.opfsPath.split('/');
    if (!/^\d+$/.test(key) || rest.length) throw Error('OUTPUT_MISMATCH');
    const dir = await (await root()).getDirectoryHandle(validId(id));
    const blob = await (await dir.getFileHandle(key)).getFile();
    return blob.slice(0, blob.size, 'image/' + file.format);
  },
  async remove(id) {
    await navigator.locks.request(storage.directory, async () =>
      (await root()).removeEntry(validId(id), { recursive: true }));
  },
  async clear() {
    await navigator.locks.request(storage.directory, async () => {
      const parent = await root();
      for await (const key of parent.keys()) {
        if (/^[a-f0-9-]{36}$/.test(key)) await parent.removeEntry(key, { recursive: true });
      }
    });
  },
  async usedBytes() {
    return (await list()).flatMap(r => r.files).reduce((n,f) => n + f.bytes, 0);
  },
};
