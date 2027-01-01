import type { BatchItemOutcome, ConversionFailure, Env, Orchestrator } from './contracts';

export function failure(error: unknown): ConversionFailure {
  const message = error instanceof Error ? error.message : '';
  const name = error instanceof Error ? error.name : '';
  const code = name === 'QuotaExceededError' ? 'STORAGE_FULL' : name === 'AbortError' ? 'ABORTED' :
    /out of memory|allocation failed/i.test(message) ? 'OUT_OF_MEMORY' :
    name === 'InvalidStateError' || name === 'EncodingError' ? 'CORRUPT_INPUT' :
    (['UNSUPPORTED_INPUT','UNSUPPORTED_CODEC','CORRUPT_INPUT','ENCRYPTED','OUT_OF_MEMORY',
      'STORAGE_FULL','ENGINE_LOAD_FAILED','OUTPUT_MISMATCH','ABORTED'] as const).find(c => message === c) ?? 'INTERNAL';
  return { code, message: code };
}

export function diagnostics(error: ConversionFailure, device: Env['deviceClass'], version: string) {
  return [error.code, device, 'canvas ' + version].join(' | ');
}

export async function runQueue(ids: readonly string[],
  execute: (id: string, progress: (ratio: number | null) => void, index: number) => Promise<BatchItemOutcome>,
  stopped: () => boolean, callbacks: Parameters<Orchestrator['runBatch']>[2]) {
  const outcomes: BatchItemOutcome[] = [];
  for (const [currentIndex, fileId] of ids.entries()) {
    const progress = (itemRatio: number | null) => callbacks.onProgress({
      currentIndex, total: ids.length, itemRatio, completedCount: outcomes.length,
    });
    let outcome: BatchItemOutcome;
    progress(null);
    try {
      outcome = stopped() ? { fileId, status: 'cancelled' } : await execute(fileId, progress, currentIndex);
    } catch (error) {
      outcome = stopped() ? { fileId, status: 'cancelled' } : { fileId, status: 'failed', failure: failure(error) };
    }
    outcomes.push(outcome);
    callbacks.onItemDone(outcome);
    progress(1);
  }
  return Object.freeze(outcomes);
}
