import { expect, it } from 'vitest';
import type { Env, PlanInput, SelectedFile } from '../src/core/contracts';
import { canvas } from '../src/engines/canvas/manifest';
import { createPlanner, largeFile, profiles, scaledSize, noGain } from '../src/core/planner';
import { messages, outputName } from '../src/core/naming';
import { inspectImage, verifyImage } from '../src/core/image';
import { runQueue, diagnostics } from '../src/core/queue';
import { transition } from '../src/core/state';

const env: Env = {
  deviceClass: 'mobile', deviceMemoryGB: null, crossOriginIsolated: false,
  canvasEncode: new Set(['jpeg','webp','png']), audioEncode: new Set(), videoEncode: new Set(),
};
const input: PlanInput = { format: 'png', bytes: 99, probe: {
  detail: {kind:'image'}, completeness: 'partial', encrypted:false, has:['alpha'],
}};
const plan = createPlanner(canvas);
const offers = plan.offers([input],env,new Set());
const file: SelectedFile = { id:'a', name:'private.png', blob:new Blob(),
  sniff:{format:'png',evidence:'magic',extensionMismatch:false}, probe:input.probe };

it('offers direct encodable targets and only actual losses', () => {
  expect(offers.map(o=>o.target).sort()).toEqual(['auto','jpeg','webp']);
  expect(offers.find(o=>o.target==='jpeg')?.jobs[0][0]).toMatchObject({
    drops:['alpha'], downloadBytes:0, prepare:[null],
  });
  expect(offers.find(o=>o.target==='webp')?.jobs[0][0].drops).toEqual([]);
  expect(plan.offers([input], {...env,canvasEncode:new Set(['jpeg'])},new Set()).map(o=>o.target)).toEqual(['jpeg']);
});
it('intersects actions across files with individual shrink targets', () => {
  const mixed = plan.offers([input,{...input,format:'jpeg'}],env,new Set());
  expect(mixed.map(o=>o.target).sort()).toEqual(['auto','webp']);
  expect(mixed.find(o=>o.intent==='shrink')?.jobs.map(j=>j[0].main.to)).toEqual(['png','jpeg']);
});
it.each([null,'pdf','gif'] as const)('rejects unsupported %s', format=>{
  expect(plan.offers([{...input,format}],env,new Set())).toEqual([]);
});
it.each([['mobile',500_000_000],['desktop',2_000_000_000]] as const)('warns strictly above %s limit', (device,n)=>{
  expect(largeFile(device,n)).toBe(false);
  expect(largeFile(device,n+1)).toBe(true);
});
it('preserves aspect ratio without upscaling or zero dimensions',()=>{
  expect(profiles.standard.image).toEqual({maxEdge:2048,quality:80});
  expect(scaledSize(100,50,2048)).toEqual([100,50]);
  expect(scaledSize(1500,3000,2048)).toEqual([1024,2048]);
  expect(scaledSize(1,8000,1280)).toEqual([1,1280]);
  expect([99,100,101].map(n=>noGain(100,n))).toEqual([false,true,true]);
});
it('matches every language key and placeholder including multiplicities',()=>{
  const shape = (dict:Record<string,string>)=>Object.fromEntries(Object.entries(dict)
    .map(([k,v])=>[k,v.match(/\{\w+\}/g)?.sort()??[]]));
  expect(shape(messages.en)).toEqual(shape(messages['zh-TW']));
  expect(messages['zh-TW'].noGain).toBe('沒變小');
});
it('names by locale and avoids collisions and paths',()=>{
  const used = new Set<string>();
  expect(outputName('../a.b.png','jpeg','convert',used)).toBe('a.b.jpg');
  expect(outputName('a.b.png','jpeg','convert',used)).toBe('a.b (2).jpg');
  expect(outputName('x.jpg','jpeg','shrink',used)).toBe('x_縮小.jpg');
  expect(outputName('x.jpg','jpeg','shrink',used,'en-US')).toBe('x_shrunk.jpg');
});
it('trusts magic over extension and refuses extension-only output',()=>{
  const bytes = Uint8Array.of(255,216,255,224);
  expect(inspectImage(bytes,'x.png').sniff).toMatchObject({format:'jpeg',extensionMismatch:true});
  expect(()=>verifyImage(bytes,'png')).toThrow();
  expect(()=>verifyImage(new Uint8Array(),'jpeg')).toThrow();
});
it('snapshots selection, allows soft confirmation and confirms cancellation separately',()=>{
  const files:[SelectedFile]=[file];
  const choice = transition({screen:'home'},{type:'files-added',source:'picker',files},'mobile');
  files.push(file);
  expect(choice).toMatchObject({screen:'choose',files:[file]});
  const big = {...file,blob:{size:500000001} as Blob};
  const confirm = transition({screen:'choose',files:[big],mode:'shared'},
    {type:'choose',offers:[offers[0]]},'mobile');
  expect(confirm).toMatchObject({screen:'confirm',reason:'large-file'});
  const running = transition(confirm,{type:'confirm'},'mobile');
  expect(transition(running,{type:'cancel'},'mobile')).toMatchObject({screen:'running',cancelPrompt:true});
});
it('keeps completed records, reports progress and cancels remaining jobs',async()=>{
  let stop=false;
  const seen:string[]=[];
  const progress:number[]=[];
  const outcomes=await runQueue(['a','b','c'],async id=>({
    fileId:id,status:'done',record:{id,sourceName:'x',createdAt:1,intent:'convert',
      files:[{name:'x.png',bytes:8,format:'png',opfsPath:'a'}]},
  }),()=>stop,{onProgress:p=>progress.push(p.completedCount),onItemDone:o=>{seen.push(o.status);stop=true;}});
  expect(seen).toEqual(['done','cancelled','cancelled']);
  expect(outcomes[0]).toMatchObject({record:{id:'a'}});
  expect(progress.at(-1)).toBe(3);
});
it('redacts messages and maps quota errors without stopping the queue',async()=>{
  const result=await runQueue(['a','b'],async id=>{
    if(id==='a') throw new DOMException('private.jpg','QuotaExceededError');
    return {fileId:id,status:'no-gain'};
  },()=>false,{onProgress(){},onItemDone(){}});
  expect(result).toMatchObject([{status:'failed',failure:{code:'STORAGE_FULL'}},{status:'no-gain'}]);
  expect(diagnostics({code:'INTERNAL',message:'private.jpg'},'mobile','1')).toBe('INTERNAL | mobile | canvas 1');
});

it('does not treat a known non-image header as a JPEG by extension',()=>{
  expect(inspectImage(new TextEncoder().encode('%PDF-1.7'),'scan.jpg').sniff.format).toBeNull();
});
it('does not accept a stale single-file action for a changed selection',()=>{
  const state=transition({screen:'home'},{type:'files-added',source:'picker',files:[file,file]},'mobile');
  expect(transition(state,{type:'choose',offers:[offers[0]]},'mobile')).toBe(state);
});
it('protects pending selection during confirmation and running',()=>{
  const state=transition({screen:'home'},{type:'files-added',source:'picker',files:[file]},'mobile');
  const confirm=transition(state,{type:'choose',offers:[offers.find(o=>o.target==='jpeg')!]},'mobile');
  expect(confirm).toMatchObject({screen:'confirm', reason:'more-loss'});
  const incoming={type:'files-added',source:'share-target',files:[file]} as const;
  expect(transition(confirm,incoming,'mobile')).toBe(confirm);
  const running=transition(confirm,{type:'confirm'},'mobile');
  expect(transition(running,incoming,'mobile')).toBe(running);
});
