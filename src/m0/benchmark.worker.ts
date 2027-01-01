// Classic worker. UMD core and pthread bootstrap are loaded only from verified blobs.
declare const createFFmpegCore: (options: { mainScriptUrlOrBlob: string }) => Promise<{
  FS: {
    mkdir(path: string): void;
    filesystems: { WORKERFS: unknown };
    mount(type: unknown, options: object, path: string): void;
    readFile(path: string): Uint8Array;
  };
  exec(...args: string[]): number | Promise<number>;
}>;

function sample() {
  const parts: BlobPart[] = ['YUV4MPEG2 W640 H360 F24:1 Ip A1:1 C420jpeg\n'];
  for (let i = 0; i < 72; i++) {
    const frame = new Uint8Array(640 * 360 * 1.5).fill(128);
    for (let j = 0; j < 640 * 360; j++) frame[j] = 16 + ((j % 640 + (j / 640 | 0) + i * 5) % 220);
    parts.push('FRAME\n', frame);
  }
  return new Blob(parts);
}

onmessage = async ({ data: { pack, base, file, cacheName } }) => {
  const start = performance.now();
  let bytes = 0;
  let init = 0;
  let stage = '載入';
  try {
    const urls: Record<string, string> = {};
    const cache = await caches.open(cacheName);
    for (const asset of pack.files) {
      const url = base + pack.dir + '/' + asset.name;
      const cached = navigator.serviceWorker?.controller ? undefined : await cache.match(url);
      const response = cached ?? await fetch(url, { redirect: 'error' });
      if (!response.ok) throw Error('HTTP');
      const buffer = await response.arrayBuffer();
      bytes += buffer.byteLength;
      const hash = await crypto.subtle.digest('SHA-256', buffer);
      if (buffer.byteLength !== asset.bytes ||
          Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('') !== asset.sha256) {
        await cache.delete(url);
        throw Error('SHA-256');
      }
      if (!cached && !await cache.match(url)) await cache.put(url, new Response(buffer));
      urls[asset.name] = URL.createObjectURL(new Blob([buffer], {
        type: asset.name.endsWith('.js') ? 'text/javascript' : 'application/wasm',
      }));
    }
    stage = '初始化';
    const script = urls['ffmpeg-core.js'];
    importScripts(script);
    const config = { wasmURL: urls['ffmpeg-core.wasm'], workerURL: urls['ffmpeg-core.worker.js'] };
    const core = await createFFmpegCore({ mainScriptUrlOrBlob: script + '#' + btoa(JSON.stringify(config)) });
    init = Math.round(performance.now() - start);
    stage = '轉碼';
    const input = file ?? sample();
    const { FS } = core;
    FS.mkdir('/in');
    FS.mount(FS.filesystems.WORKERFS, { blobs: [{ name: 'clip', data: input }] }, '/in');
    const before = performance.now();
    const code = await core.exec('-i', '/in/clip', '-t', '3', '-an', '-vf', 'scale=640:360,fps=24',
      '-pix_fmt', 'yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-threads',
      pack.core === 'core' ? '1' : '2', '/out.mp4');
    const elapsed = Math.round(performance.now() - before);
    if (code !== 0) throw Error('exit ' + code);
    const result = FS.readFile('/out.mp4');
    if (result.length < 12 || String.fromCharCode(...result.slice(4, 8)) !== 'ftyp') throw Error('MP4');
    postMessage('成功, ' + bytes + ' B, 初始化含載入 ' + init + ' ms, 轉碼 ' + elapsed +
      ' ms, 輸入 ' + input.size + ' B, MP4 ' + result.length + ' B');
  } catch (error) {
    const reason = error instanceof Error && /^(HTTP|SHA-256|MP4|exit -?\d+)$/.test(error.message)
      ? error.message : (error as Error).name;
    postMessage(stage + '失敗 ' + reason + ', ' + bytes + ' B, 初始化 ' + (init || '未完成') +
      ', 累計 ' + Math.round(performance.now() - start) + ' ms');
  }
};
export {};
