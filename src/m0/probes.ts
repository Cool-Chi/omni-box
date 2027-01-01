export function memory() {
  const heap = (performance as Performance & {
    memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number };
  }).memory;
  return heap ? 'JS 堆積 ' + heap.usedJSHeapSize + ' / ' + heap.jsHeapSizeLimit + ' B' : 'JS 記憶體未知';
}

export async function measure(file: File, log: (s: string) => void) {
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started) + ' ms';
  log(file.size + ' B, ' + memory());
  const reader = file.stream().getReader();
  let bytes = 0;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) break;
    bytes += chunk.value.byteLength;
  }
  if (bytes !== file.size) throw Error('Read');
  const read = bytes + ' B, 串流讀取 ' + elapsed();
  log(read);
  if (file.type.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(file.name)) {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    const url = URL.createObjectURL(file);
    try {
      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(Error('Timeout')), 30000);
        video.onloadeddata = () => { clearTimeout(timeout); resolve(); };
        video.onerror = () => { clearTimeout(timeout); reject(Error('Decode')); };
        video.preload = 'auto';
        video.src = url;
      });
      log(read + ', ' + video.videoWidth + 'x' + video.videoHeight + ', 首幀解碼完成, ' +
        (bytes >= 200000000 ? '達 200 MB' : '未達 200 MB') + ', 總計 ' + elapsed() + ', ' + memory());
    } finally {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    }
  } else {
    const bitmap = await createImageBitmap(file);
    try {
      const { width, height } = bitmap;
      const decoded = read + ', ' + width + 'x' + height + ', ' +
        (width * height >= 50000000 ? '達 5000 萬畫素' : '未達 5000 萬畫素') + ', 解碼累計 ' + elapsed();
      log(decoded);
      const scale = Math.min(1, 2048 / Math.max(width, height));
      const canvas = new OffscreenCanvas(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)));
      canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const output = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
      log(decoded + ', 縮放 ' + canvas.width + 'x' + canvas.height + ' ' + output.size + ' B, 總計 ' + elapsed() + ', ' + memory());
    } finally { bitmap.close(); }
  }
}

async function support(test: () => Promise<boolean>) {
  try { return await test() ? '是' : '否'; } catch { return '無法測試'; }
}

export async function capabilities() {
  const device = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const lines = ['crossOriginIsolated = ' + crossOriginIsolated, 'deviceMemory = ' + (device ? device + ' GB' : '未知')];
  for (const format of ['jpeg', 'png', 'webp', 'avif', 'jxl', 'gif', 'bmp', 'tiff']) {
    const type = 'image/' + format;
    lines.push('OffscreenCanvas ' + format + ' ' + await support(async () => {
      const canvas = new OffscreenCanvas(4, 4);
      canvas.getContext('2d')!.fillRect(0, 0, 4, 4);
      const blob = await canvas.convertToBlob({ type });
      return blob.type === type && blob.size > 0;
    }));
  }
  for (const [name, codec] of Object.entries({
    avc: 'avc1.42001f', hevc: 'hvc1.1.6.L93.B0', vp8: 'vp8', vp9: 'vp09.00.31.08', av1: 'av01.0.05M.08',
  })) {
    const config = { codec, width: 1280, height: 720, bitrate: 4000000, framerate: 30 };
    const encode = (hardwareAcceleration: HardwareAcceleration) => support(async () =>
      !!(await VideoEncoder.isConfigSupported({ ...config, hardwareAcceleration })).supported);
    const decode = await support(async () => !!(await VideoDecoder.isConfigSupported({ codec })).supported);
    lines.push(name + ' 系統編碼 ' + await encode('no-preference') + ', 偏好硬體 ' + await encode('prefer-hardware') + ', 解碼 ' + decode);
  }
  for (const [name, codec] of Object.entries({ aac: 'mp4a.40.2', mp3: 'mp3', opus: 'opus', flac: 'flac' })) {
    const config = { codec, sampleRate: 48000, numberOfChannels: 2 };
    lines.push(name + ' 系統編碼 ' + await support(async () =>
      !!(await AudioEncoder.isConfigSupported({ ...config, bitrate: 128000 })).supported) +
      ', 解碼 ' + await support(async () => !!(await AudioDecoder.isConfigSupported(config)).supported));
  }
  return lines.join('\n');
}
