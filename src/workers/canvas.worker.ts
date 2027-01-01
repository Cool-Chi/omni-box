import type { EngineLoaders, FromWorker, ToWorker } from '../core/contracts';
import { failure } from '../core/queue';
import { formats } from '../engines/canvas/manifest';

const loaders = {
  canvas: () => import('../engines/canvas/adapter'),
} satisfies Pick<EngineLoaders, 'canvas'>;

const controller = new AbortController();
const send = (message: FromWorker) => self.postMessage(message);

self.onmessage = async ({ data }: MessageEvent<ToWorker | { type: 'capabilities' }>) => {
  if (data.type === 'capabilities') {
    const supported = [];
    for (const format of formats) {
      try {
        const surface = new OffscreenCanvas(1, 1);
        const type = 'image/' + format;
        if (surface.getContext('2d') && (await surface.convertToBlob({ type })).type === type)
          supported.push(format);
      } catch { /* Encoder unavailable. */ }
    }
    self.postMessage(supported);
    return;
  }
  const { jobId } = data;
  if (data.type === 'abort') return controller.abort();
  if (data.type !== 'convert') return;
  try {
    const module = await loaders.canvas().catch(() => { throw Error('ENGINE_LOAD_FAILED'); });
    const adapter = module.createAdapter();
    try {
      await adapter.init(data.baseUrl, data.env);
      await adapter.convert(data.request, {
        env: data.env, signal: controller.signal,
        progress: progress => send({ type: 'progress', jobId, progress }),
        warn: warning => send({ type: 'warning', jobId, warning }),
        output: {
          async put(meta, blob) { send({ type: 'artifact', jobId, meta, ref: { kind: 'blob', blob } }); },
          async stream() { throw Error('UNSUPPORTED_CODEC'); },
        },
      });
    } finally { await adapter.dispose(); }
    controller.signal.throwIfAborted();
    send({ type: 'done', jobId });
  } catch (error) {
    send({ type: 'failed', jobId, failure: failure(error) });
  }
};
