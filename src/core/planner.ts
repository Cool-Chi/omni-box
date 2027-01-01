import type { EngineManifest, Env, JobPlans, Planner, ShrinkProfile, ShrinkProfileId, TargetOffer } from './contracts';

export const profiles: Readonly<Record<ShrinkProfileId, ShrinkProfile>> = {
  standard: { id: 'standard', image: { maxEdge: 2048, quality: 80 }, video: { maxHeight: 720, maxBitrateMbps: 4 } },
  high: { id: 'high', image: { maxEdge: 4096, quality: 90 }, video: { maxHeight: 1080, maxBitrateMbps: 8 } },
  smallest: { id: 'smallest', image: { maxEdge: 1280, quality: 70 }, video: { maxHeight: 480, maxBitrateMbps: 1 } },
};

export function largeFile(device: Env['deviceClass'], bytes: number) {
  return bytes > (device === 'mobile' ? 500_000_000 : 2_000_000_000);
}

export function scaledSize(width: number, height: number, limit: number) {
  const ratio = Math.min(1, limit / Math.max(width, height));
  return [Math.max(1, Math.round(width * ratio)), Math.max(1, Math.round(height * ratio))] as const;
}

export const noGain = (before: number, after: number) => after >= before;

// M1 has one built-in direct route per input/action. No fallback or download.
export function createPlanner(engine: EngineManifest): Planner {
  return {
    offers(inputs, env) {
      if (!inputs.length) return [];
      const enabled = engine.edges.filter(edge => !edge.requires || edge.requires(env));
      const actions = new Set(enabled.map(edge => edge.intent === 'shrink' ? 'auto' : edge.to));
      const offers: TargetOffer[] = [];
      for (const target of actions) {
        const intent = target === 'auto' ? 'shrink' : 'convert';
        const jobs: JobPlans[] = [];
        for (const input of inputs) {
          if (!input.format || input.probe.encrypted === true) break;
          const edge = enabled.find(e => e.intent === intent &&
            e.to === (target === 'auto' ? input.format : target) &&
            (e.from === 'any' || e.from.includes(input.format!)));
          if (!edge) break;
          jobs.push([{
            main: { engine: engine.id, edgeId: edge.id, to: edge.to }, prepare: [null],
            drops: edge.drops.filter(t => input.probe.has.includes(t)),
            certainty: input.probe.completeness === 'partial' ? 'unknown' : 'yes',
            downloadBytes: 0, peakBytes: edge.peakBytes?.(input) ?? input.bytes,
          }]);
        }
        if (jobs.length === inputs.length) offers.push({ intent, target, mode: 'each', jobs: [jobs[0], ...jobs.slice(1)] });
      }
      return offers;
    },
  };
}
