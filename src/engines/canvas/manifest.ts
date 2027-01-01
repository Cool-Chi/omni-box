import type { ConversionEdge, EngineManifest } from '../../core/contracts';

export const formats = ['jpeg', 'png', 'webp'] as const;
export const canvas: EngineManifest = {
  id: 'canvas', version: '1', license: 'Browser API', assets: [], probes: formats,
  edges: formats.flatMap((to): ConversionEdge[] => {
    const common = {
      to, input: 'one', output: 'one', speedRank: 1,
      requires: (env) => env.canvasEncode.has(to),
      fidelity: to === 'png' ? 'lossless' : 'lossy',
      drops: to === 'jpeg' ? ['alpha', 'animation'] : ['animation'],
    } satisfies Partial<ConversionEdge>;
    return [
      { ...common, id: 'convert-' + to, intent: 'convert', from: formats.filter(f => f !== to) },
      { ...common, id: 'shrink-' + to, intent: 'shrink', from: [to], fidelity: 'lossy' },
    ];
  }),
};
