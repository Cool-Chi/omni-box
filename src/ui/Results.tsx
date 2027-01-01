import { useEffect, useState } from 'react';
import { Archive, Check, CircleAlert, Copy, Download, History, Image, Repeat2, Share2, Trash2 } from 'lucide-react';
import type { BatchItemOutcome, ConversionFailure, ResultFile, ResultRecord } from '../core/contracts';
import type { Selection } from './contracts';
import { bytes, copy, type Locale } from './locale';
import { FileName, type Runtime } from './controls';

export interface View {
  app: Runtime; locale: Locale; notify:(message:string)=>void;
}

function Export({ files, view, batch=false }: {files:readonly ResultFile[]; view:View; batch?:boolean}) {
  const {app,locale,notify}=view;
  const t=copy[locale];
  const [busy,setBusy]=useState(false);
  const shareable = typeof navigator.share==='function' && typeof navigator.canShare==='function';
  async function send(share:boolean) {
    if (busy) return;
    setBusy(true);
    try {
      const outputs = await Promise.all(files.map(async f=>{
        const blob=await app.results.read(f);
        return new File([blob],f.name,{type:blob.type});
      }));
      if (share && navigator.canShare({files:outputs})) {
        await navigator.share({files:outputs});
      } else {
        for (const file of outputs) {
          const link=document.createElement('a');
          link.download=file.name;
          link.href=URL.createObjectURL(file);
          link.hidden=true;
          document.body.append(link);
          link.click();
          link.remove();
          setTimeout(()=>URL.revokeObjectURL(link.href),30000);
        }
      }
    } catch(error) {
      if (!(error instanceof DOMException && error.name==='AbortError')) notify(t.exportError);
    } finally { setBusy(false); }
  }
  const label = batch ? t.downloadAll : t.download;
  return <div className="exports">
    {shareable && <button className={batch?'primary':''} disabled={busy}
      aria-label={batch?t.all:t.share+' '+files[0].name} onClick={()=>void send(true)}>
      <Share2 aria-hidden="true"/>{batch && t.all}</button>}
    <button disabled={busy} className={batch && !shareable?'primary':''}
      aria-label={batch?label:label+' '+files[0].name} title={label} onClick={()=>void send(false)}>
      <Download aria-hidden="true"/>{batch && !shareable && label}</button>
  </div>;
}

function Product({record,view}:{record:ResultRecord;view:View}) {
  const t=copy[view.locale];
  return record.files.map(file=><div className="row" key={file.opfsPath}>
    <Image className="fileicon" aria-hidden="true"/>
    <div className="grow"><FileName name={file.name} t={t}/>
      <small>{file.format?.toUpperCase()} · {bytes(file.bytes,view.locale)}</small></div>
    <Export files={[file]} view={view}/>
  </div>);
}

export function Recent({view,clear,revision}:{view:View;clear:()=>void;revision:number}) {
  const {app,locale}=view;
  const t=copy[locale];
  const [records,setRecords]=useState<readonly ResultRecord[]|null>(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    let live=true;
    void app.results.list().then(rows=>{if(live) setRecords(rows);},()=>{if(live) setFailed(true);});
    return ()=>{live=false;};
  },[app,revision]);
  return <section className="card recent">
    <div className="between"><h2><History aria-hidden="true"/>{t.recent}</h2>
      {!!records?.length && <button className="quiet" onClick={clear}><Trash2 aria-hidden="true"/>{t.clear}</button>}
    </div>
    {failed && <p role="alert">{t.readError}</p>}
    {records?.length===0 && <div className="empty">
      <Archive aria-hidden="true"/><strong>{t.empty}</strong><p>{t.emptyHelp}</p>
    </div>}
    {records?.map(record=><Product key={record.id} record={record} view={view}/>)}
  </section>;
}

function Failure({failure,view}:{failure:ConversionFailure;view:View}) {
  const [manual,setManual]=useState('');
  const t=copy[view.locale];
  async function copyText() {
    const text=view.app.service.buildDiagnostics(failure);
    try { await navigator.clipboard.writeText(text); view.notify(t.copied); }
    catch { setManual(text); }
  }
  return <>
    <p className="warning"><CircleAlert aria-hidden="true"/>{t[failure.code]}</p>
    <button onClick={()=>void copyText()}><Copy aria-hidden="true"/>{t.copy}</button>
    {manual && <p role="status">{t.manual} <code>{manual}</code></p>}
  </>;
}

export function Results({files,outcomes,view}:{files:Selection; outcomes:readonly BatchItemOutcome[];view:View}) {
  const t=copy[view.locale];
  const labels={done:t.done,'no-gain':t.noGain,failed:t.error,cancelled:t.cancelled};
  const outputs=outcomes.flatMap(o=>o.status==='done'?o.record.files:[]);
  return <section className="card results">
    <h2>{outputs.length>0 && <Check className="finished" aria-hidden="true"/>}{t.summary}</h2>
    <dl className="totals">{Object.entries(labels).map(([key,label])=>
      <div key={key}><dt>{label}</dt><dd>{outcomes.filter(o=>o.status===key).length}</dd></div>)}</dl>
    <div className="actions">
      {!!outputs.length && <Export files={outputs} batch view={view}/>}
      <button className="secondary" onClick={()=>void view.app.dispatch({type:'again'})}>
        <Repeat2 aria-hidden="true"/>{t.again}</button>
    </div>
    {outcomes.map((o,i)=>o.status==='done'?<Product key={o.fileId} record={o.record} view={view}/>:
      <article className="issue" key={o.fileId}>
        <FileName name={files[i].name} t={t}/><strong>{labels[o.status]}</strong>
        {o.status==='no-gain' && <p>{t.noGainHelp}</p>}
        {o.status==='failed' && <Failure failure={o.failure} view={view}/>}
      </article>)}
  </section>;
}
