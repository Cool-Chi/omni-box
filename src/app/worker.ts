import type { ConvertRequest, Env, FromWorker, ImageFormat, ProducedArtifact, ToWorker } from '../core/contracts';
import { verifyImage } from '../core/image';

function spawn() {
  return new Worker(new URL('../workers/canvas.worker.ts', import.meta.url), { type: 'module' });
}

export async function capabilities(): Promise<Env> {
  const worker = spawn();
  const canvasEncode = await new Promise<Set<ImageFormat>>(resolve => {
    const timer = setTimeout(() => finish([]), 10000);
    function finish(formats: ImageFormat[]) {
      clearTimeout(timer);
      worker.terminate();
      resolve(new Set(formats));
    }
    worker.onmessage = e => finish(e.data);
    worker.onerror = () => finish([]);
    worker.postMessage({ type: 'capabilities' });
  });
  return {
    deviceClass: /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
    deviceMemoryGB: (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null,
    crossOriginIsolated, canvasEncode, videoEncode: new Set(), audioEncode: new Set(),
  };
}

export async function convert(env: Env, request: ConvertRequest, signal: AbortSignal,
  progress: (ratio: number | null) => void, timeout = 120000) {
  signal.throwIfAborted();
  const worker = spawn();
  const jobId = crypto.randomUUID();
  const send = (data: ToWorker) => worker.postMessage(data);
  const artifact = await new Promise<ProducedArtifact>((resolve, reject) => {
    let pending: ProducedArtifact | undefined;
    let grace: ReturnType<typeof setTimeout> | undefined;
    const deadline = setTimeout(abort, timeout);
    function finish(code?: string) {
      clearTimeout(deadline);
      clearTimeout(grace);
      signal.removeEventListener('abort', abort);
      worker.terminate();
      if (grace || signal.aborted) reject(Error('ABORTED'));
      else if (code || !pending) reject(Error(code ?? 'OUTPUT_MISMATCH'));
      else resolve(pending);
    }
    function abort() {
      if (grace) return;
      grace = setTimeout(() => finish('ABORTED'), 250);
      send({ type: 'abort', jobId });
    }
    signal.addEventListener('abort', abort, { once: true });
    worker.onerror = worker.onmessageerror = () => finish('ENGINE_LOAD_FAILED');
    worker.onmessage = ({ data }: MessageEvent<FromWorker>) => {
      if (data.jobId !== jobId) return;
      switch (data.type) {
        case 'progress': progress(data.progress.ratio); break;
        case 'artifact':
          if (pending) return finish('OUTPUT_MISMATCH');
          pending = data;
          break;
        case 'failed': finish(data.failure.code); break;
        case 'done': finish(); break;
      }
    };
    try {
      send({ type: 'convert', jobId, engine: 'canvas', baseUrl: import.meta.env.BASE_URL, env, request });
    } catch { finish('ENGINE_LOAD_FAILED'); }
  });
  signal.throwIfAborted();
  if (artifact.ref.kind !== 'blob' || artifact.meta.format !== request.target ||
      artifact.meta.name !== request.options.name) throw Error('OUTPUT_MISMATCH');
  const blob = artifact.ref.blob;
  verifyImage(new Uint8Array(await blob.slice(0, 16).arrayBuffer()), request.target);
  signal.throwIfAborted();
  return { meta: artifact.meta, ref: artifact.ref };
}
