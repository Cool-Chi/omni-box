import type { EngineAdapter } from '../../core/contracts';
import { scaledSize } from '../../core/planner';
import { canvas } from './manifest';

export function createAdapter(): EngineAdapter {
  return {
    async init() {},
    async dispose() {},
    async convert({ inputs: [input], target, edgeId, options }, ctx) {
      const edge = canvas.edges.find(e => e.id === edgeId && e.to === target);
      if (!edge || !input.format || edge.from === 'any' || !edge.from.includes(input.format))
        throw Error('UNSUPPORTED_INPUT');
      if (!edge.requires?.(ctx.env)) throw Error('UNSUPPORTED_CODEC');
      ctx.signal.throwIfAborted();
      const bitmap = await createImageBitmap(input.blob, { imageOrientation: 'from-image' });
      try {
        ctx.signal.throwIfAborted();
        ctx.progress({ ratio: 0.35 });
        const [width, height] = scaledSize(bitmap.width, bitmap.height, Number(options.maxEdge));
        const surface = new OffscreenCanvas(width, height);
        const draw = surface.getContext('2d', { colorSpace: 'srgb' });
        if (!draw) throw Error('OUT_OF_MEMORY');
        if (target === 'jpeg') {
          draw.fillStyle = '#fff';
          draw.fillRect(0, 0, width, height);
        }
        draw.imageSmoothingQuality = 'high';
        draw.drawImage(bitmap, 0, 0, width, height);
        ctx.progress({ ratio: 0.65 });
        ctx.signal.throwIfAborted();
        const type = 'image/' + target;
        const data = await surface.convertToBlob({ type, quality: Number(options.quality) / 100 });
        ctx.signal.throwIfAborted();
        if (data.type !== type || target === 'files') throw Error('OUTPUT_MISMATCH');
        await ctx.output.put({ name: String(options.name), format: target }, data);
      } finally {
        bitmap.close();
      }
    },
  };
}
