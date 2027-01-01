import { useRef, useState } from 'react';
import { ArrowDownToLine, ArrowRightLeft, FileImage, Minimize2, Plus, X } from 'lucide-react';
import type { Offers, Selection, ScreenState } from './contracts';
import type { TargetOffer } from '../core/contracts';
import { bytes, copy, type Preferences } from './locale';
import { FileName, type Runtime } from './controls';
import { PhotoBox } from './Artwork';
import type { View } from './Results';
import { percent } from './progress';

type Add = (files:File[],source:'picker'|'drop'|'paste')=>void;

export function Picker({view,add,files}:{view:View;add:Add;files?:Selection}) {
  const t=copy[view.locale];
  const input=useRef<HTMLInputElement>(null);
  const [over,setOver]=useState(false);
  return <section className={'card picker'+(files?' filled':'')+(over?' over':'')}
    onDragOver={e=>{
      e.preventDefault();
      if (e.dataTransfer.types.includes('Files')) { e.dataTransfer.dropEffect='copy'; setOver(true); }
    }}
    onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node|null)) setOver(false);}}
    onDrop={e=>{e.preventDefault(); setOver(false); add([...e.dataTransfer.files],'drop');}}>
    <input ref={input} hidden type="file" name="images" multiple accept="image/jpeg,image/png,image/webp"
      aria-label={t.pick} onChange={e=>{
        const selected=[...(e.target.files??[])];
        e.target.value='';
        add(selected,'picker');
      }}/>
    {files ? <>
      <div className="between"><h2>{t.selected} ({files.length})</h2>
        <button onClick={()=>input.current?.click()}><Plus aria-hidden="true"/>{t.add}</button></div>
      {files.map(file=><div key={file.id} className="row">
        <FileImage className="fileicon" aria-hidden="true"/>
        <div className="grow"><FileName name={file.name} t={t}/>
          <small>{file.sniff.format?.toUpperCase()} · {bytes(file.blob.size,view.locale)}</small>
          {file.sniff.extensionMismatch && <p className="warning">{t.mismatch}</p>}
        </div>
      </div>)}
    </> : <>
      <PhotoBox/>
      <h2>{over?t.release:<><span className="desktop">{t.drop}</span><span className="mobile">{t.mobilePick}</span></>}</h2>
      <p>{t.formats}</p>
      <button className="primary pick" onClick={()=>input.current?.click()}>
        <Plus aria-hidden="true"/>{t.pick}</button>
    </>}
  </section>;
}

function PerFile({files,app,start,t}:{files:Selection;app:Runtime;start:(offers:Offers)=>void;t:typeof copy.en}) {
  const [choices,setChoices]=useState<Record<string,number>>({});
  const plans=files.map(f=>f.probe?app.service.plan([{format:f.sniff.format,probe:f.probe,bytes:f.blob.size}]):[]);
  if(plans.some(p=>!p.length)) return <p role="alert">{t.unsupported}</p>;
  const selected=plans.map((p,i)=>p[choices[files[i].id]??0]);
  return <div className="perfile">
    {files.map((f,i)=><label key={f.id}><bdi>{f.name}</bdi>
      <select name={f.id} value={choices[f.id]??0}
        onChange={e=>setChoices({...choices,[f.id]:Number(e.target.value)})}>
        {plans[i].map((o,j)=><option key={o.target} value={j}>
          {o.intent==='shrink'?t.reduce:o.target.toUpperCase()}</option>)}
      </select></label>)}
    <button className="primary" onClick={()=>start([selected[0],...selected.slice(1)])}>{t.start}</button>
  </div>;
}

export function Choices({files,view,prefs}:{files:Selection;view:View;prefs:Preferences}) {
  const {app,locale}=view;
  const t=copy[locale];
  // Preserve the action buttons (and focus target) while the confirmation is open.
  const [plans] = useState(()=>app.offers());
  const [individual,setIndividual]=useState(false);
  function start(offers:Offers) {
    void app.dispatch({type:'choose',offers},prefs.shrinkProfile).catch(()=>view.notify(t.INTERNAL));
  }
  const shrink=plans.find(o=>o.intent==='shrink');
  const formats=plans.filter(o=>o.intent==='convert');
  const perFile=individual || !plans.length;
  return <section className="card choices">
    <h2>{t.choose}</h2>
    {!!plans.length && files.length>1 && <label className="toggle">
      <input type="checkbox" checked={individual} onChange={e=>setIndividual(e.target.checked)}/>{t.separate}
    </label>}
    {perFile ? <PerFile files={files} app={app} start={start} t={t}/> : <>
      {formats.length>0 && <>
        <h3><ArrowRightLeft aria-hidden="true"/>{t.convert}</h3>
        <div className="formats">{formats.map((o:TargetOffer)=>
          <button key={o.target} onClick={()=>start([o])}>{o.target==='webp'?'WebP':o.target.toUpperCase()}</button>)}</div>
      </>}
      {shrink && <button className="shrink secondary" onClick={()=>start([shrink])}>
        <Minimize2 aria-hidden="true"/><span>{t.reduce}<small>{t[prefs.shrinkProfile]} · {t.keep}</small></span>
        <ArrowDownToLine aria-hidden="true"/>
      </button>}
    </>}
    <button className="quiet" onClick={()=>void app.dispatch({type:'back'})}>{t.reset}</button>
  </section>;
}

export function Progress({state,view}:{state:Extract<ScreenState,{screen:'running'}>;view:View}) {
  const t=copy[view.locale];
  const {progress,files}=state;
  const n=percent(progress);
  return <section className="card progress">
    <h2>{t.running}</h2>
    <FileName name={files[progress.currentIndex].name} t={t}/>
    <div className="between"><span role="status">{t.processed.replace('{n}',String(progress.completedCount))
      .replace('{total}',String(progress.total))}</span><strong>{n}%</strong></div>
    <div role="progressbar" aria-label={t.progress} aria-valuenow={n}>
      <i style={{transform:'scaleX('+n/100+')'}}/>
    </div>
    <button onClick={()=>void view.app.dispatch({type:'cancel'})}><X aria-hidden="true"/>{t.stop}</button>
  </section>;
}
