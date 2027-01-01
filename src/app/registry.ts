import type { Env, Orchestrator, PlanInput, SelectedFile, ShrinkProfileId } from '../core/contracts';
import { inspectImage } from '../core/image';
import { outputName } from '../core/naming';
import { createPlanner, noGain, profiles } from '../core/planner';
import { diagnostics, runQueue } from '../core/queue';
import { transition, type Action, type Intake } from '../core/state';
import { canvas } from '../engines/canvas/manifest';
import { tracked } from '../pwa/handoff';
import { commit, results } from '../storage/results';
import type { ScreenState } from '../ui/contracts';
import { capabilities, convert } from './worker';

function input(file: SelectedFile): PlanInput {
  if (!file.probe) throw Error('UNSUPPORTED_INPUT');
  return { format: file.sniff.format, bytes: file.blob.size, probe: file.probe };
}

function orchestrator(env: Env, selection: () => readonly SelectedFile[]): Orchestrator {
  const planner = createPlanner(canvas);
  let active: AbortController | undefined;
  return {
    async sniffAndProbe(files) {
      const selected = await Promise.all(files.map(async blob => {
        const bytes = new Uint8Array(await blob.slice(0, 65536).arrayBuffer());
        return Object.freeze({ id: crypto.randomUUID(), name: blob.name, blob, ...inspectImage(bytes, blob.name) });
      }));
      return Object.freeze(selected);
    },
    plan: inputs => planner.offers(inputs, env, new Set()),
    buildDiagnostics: error => diagnostics(error, env.deviceClass, canvas.version),
    async cancelCurrent() { active?.abort(); },
    async runBatch(offers, profile, callbacks) {
      if (active) throw Error('Batch in progress');
      const files = selection();
      const controller = active = new AbortController();
      const { signal } = controller;
      const used = new Set<string>();
      try {
        return await tracked(startupError => runQueue(files.map(f => f.id), async (fileId, progress, i) => {
          if (startupError) throw startupError;
          const file = files[i];
          const offer = offers.length === 1 ? offers[0] : offers[i];
          const job = offer?.jobs[offers.length === 1 ? i : 0]?.[0];
          if (!job || (offer.intent !== 'shrink' && offer.intent !== 'convert')) throw Error('UNSUPPORTED_INPUT');
          const { edgeId, to } = job.main;
          const name = outputName(file.name, to, offer.intent, used, navigator.language);
          const settings = offer.intent === 'shrink' ? profiles[profile].image : { quality: 85, maxEdge: Infinity };
          const artifact = await convert(env, {
            edgeId, target: to, inputs: [{ ...input(file), blob: file.blob, name: file.name }],
            options: { name, ...settings },
          }, signal, progress);
          if (offer.intent === 'shrink' && noGain(file.blob.size, artifact.ref.blob.size))
            return { fileId, status: 'no-gain' };
          const record = await commit({ name: file.name, intent: offer.intent }, [artifact], signal);
          return { fileId, status: 'done', record };
        }, () => signal.aborted, callbacks));
      } finally { active = undefined; }
    },
  };
}

export async function createRuntime() {
  const env = await capabilities();
  let state: ReturnType<typeof transition> = { screen: 'home' };
  const service = orchestrator(env, () => 'files' in state ? state.files : []);
  const listeners = new Set<() => void>();
  function apply(event: Action) {
    state = transition(state, event, env.deviceClass);
    listeners.forEach(fn => fn());
  }
  return {
    service, results,
    get state(): ScreenState { return state; },
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    offers() { return state.screen === 'choose' ? service.plan(state.files.map(input)) : []; },
    async add(files: readonly File[], source: Intake['source']) {
      if (!files.length) return false;
      const selected = await service.sniffAndProbe(files);
      if (state.screen !== 'home' && state.screen !== 'choose') return false;
      apply({ type: 'files-added', source, files: [selected[0], ...selected.slice(1)] });
      return true;
    },
    async dispatch(event: Exclude<Action, Intake | { type: 'progress' | 'settled' }>, profile: ShrinkProfileId = 'standard') {
      if (state.screen === 'running' && event.type === 'confirm' && state.cancelPrompt)
        return service.cancelCurrent();
      const previous = state.screen;
      apply(event);
      const current = state as ReturnType<typeof transition>;
      if (previous === 'running' || current.screen !== 'running') return;
      const outcomes = await service.runBatch(current.offers, profile, {
        onProgress: progress => apply({ type: 'progress', progress }), onItemDone() {},
      });
      apply({ type: 'settled', outcomes });
    },
  };
}
