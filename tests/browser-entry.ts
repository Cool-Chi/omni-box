import { createRuntime } from '../src/app/registry';
import { results } from '../src/storage/results';
import { drain, interrupted, tracked } from '../src/pwa/handoff';
import { capabilities, convert } from '../src/app/worker';
import { enqueue } from '../src/pwa/inbox';

function check(value: unknown, message: string): asserts value {
  if (!value) throw Error(message);
}

async function exercise() {
  const scope = new URL('./', location.href).href;
  await navigator.serviceWorker.register(scope + 'sw.js');
  await navigator.serviceWorker.ready;
  if (!navigator.serviceWorker.controller)
    await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, {once:true}));
  const runtime = await createRuntime();
  const surface = new OffscreenCanvas(3000, 1500);
  surface.getContext('2d')!.clearRect(0,0,3000,1500);
  const original = await surface.convertToBlob();
  const file = new File([original], 'alpha.png', {type:'image/png'});
  await runtime.add([file], 'picker');
  for (const target of ['jpeg','webp','auto','png']) {
    const offer = runtime.offers().find(o => o.target === target);
    check(offer, 'missing ' + target);
    await runtime.dispatch({type:'choose', offers:[offer]});
    if (runtime.state.screen === 'confirm') await runtime.dispatch({type:'confirm'});
    const state = runtime.state;
    check(state.screen === 'result', 'no result');
    const outcome = state.outcomes[0];
    check(outcome.status === 'done', JSON.stringify(outcome));
    const output = outcome.record.files[0];
    const data = await results.read(output);
    const bitmap = await createImageBitmap(data);
    check(output.format === (target === 'auto' ? 'png' : target), 'wrong format');
    check(bitmap.width === (target === 'auto' ? 2048 : 3000), 'dimensions');
    if (target === 'jpeg') {
      const ctx = new OffscreenCanvas(1,1).getContext('2d')!;
      ctx.drawImage(bitmap,0,0);
      check(ctx.getImageData(0,0,1,1).data.every(v=>v===255), 'white background');
    }
    bitmap.close();
    if (target === 'auto') {
      await runtime.dispatch({type:'back'});
      await runtime.add([new File([data],'small.png')], 'picker');
      await runtime.dispatch({type:'choose', offers:[runtime.offers().find(o=>o.target==='auto')!]});
      const repeat = runtime.state;
      check(repeat.screen === 'result' && repeat.outcomes[0].status === 'no-gain', 'no gain');
    }
    if (target === 'webp') {
      await runtime.dispatch({type:'again'});
    } else if (target === 'auto') {
      const jpeg = (await results.list()).find(r=>r.files[0].format==='jpeg')!;
      await runtime.dispatch({type:'back'});
      await runtime.add([new File([await results.read(jpeg.files[0])],'photo.jpg')], 'picker');
    } else await runtime.dispatch({type:'again'});
  }
  check((await results.list()).length === 4 && await results.usedBytes() > 0, 'recent results');
  await results.clear();
  check(!(await results.list()).length, 'clear');
  await runtime.dispatch({type:'back'});
  await runtime.add([file, file, file], 'picker');
  let cancelled = false;
  const stop = runtime.subscribe(() => {
    const s = runtime.state;
    if (s.screen === 'running' && s.progress.currentIndex === 1 && s.progress.itemRatio === 0.35 && !cancelled) {
      cancelled = true;
      void runtime.dispatch({type:'cancel'});
      void runtime.dispatch({type:'confirm'});
    }
  });
  await runtime.dispatch({type:'choose', offers:[runtime.offers().find(o=>o.target==='webp')!]});
  stop();
  const cancelledBatch = runtime.state;
  check(cancelledBatch.screen === 'result' &&
    cancelledBatch.outcomes.map(o=>o.status).join() === 'done,cancelled,cancelled', 'cancel in flight');
  check((await results.list()).length === 1, 'retain only the completed item');
  const env = await capabilities();
  const timeout = await convert(env, {
    inputs:[{name:file.name,blob:file,format:'png',bytes:file.size,probe:cancelledBatch.files[0].probe!}],
    edgeId:'convert-webp',target:'webp',options:{name:'x.webp',quality:85,maxEdge:2048},
  }, new AbortController().signal, ()=>{}, 0).then(()=>'', e=>e.message);
  check(timeout === 'ABORTED', 'worker timeout');
  await tracked(async () => check(!await interrupted(), 'live task reported as interrupted'));
  // Exercise a real storage failure before the worker starts, on this isolated test origin.
  await runtime.dispatch({type:'back'});
  await runtime.add([file], 'picker');
  const filler = 'omni-box-test-quota';
  let available = 0;
  for (let step = 2 ** 23; step; step = Math.floor(step / 2)) {
    try {
      localStorage.setItem(filler, 'x'.repeat(available + step));
      available += step;
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'QuotaExceededError')) throw error;
    }
  }
  try {
    await runtime.dispatch({type:'choose', offers:[runtime.offers().find(o=>o.target==='webp')!]});
    const state = runtime.state;
    check(state.screen === 'result' && state.outcomes[0].status === 'failed' &&
      state.outcomes[0].failure.code === 'STORAGE_FULL', 'quota failure');
  } finally {
    localStorage.removeItem(filler);
  }
  await enqueue(scope, [file], 'file-handler');
  let count = 0;
  await Promise.all([1,2].map(()=>drain(scope, async (files, source) => {
    check(source === 'file-handler' && files.length === 1, 'file handler');
    count++;
    return true;
  })));
  check(count === 1, 'duplicate delivery');
  const body = new FormData();
  body.append('files', file);
  const reply = await fetch(scope+'share', {method:'POST', body});
  check(reply.url.endsWith('?share=received'), 'SW receipt');
  let pending = false;
  await drain(scope, async files => {
    pending = true;
    check(files[0].name === file.name && files[0].size === file.size, 'share bytes');
    return false;
  });
  check(pending, 'missing share');
  // Navigate while a real task still owns the lock. The next document must recover.
  await new Promise<void>(started => {
    void tracked(() => new Promise<void>(() => started()));
  });
  return 'ok';
}
Object.assign(window, {check:exercise});
