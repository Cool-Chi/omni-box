import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ArrowLeft, Box, Settings, ShieldCheck } from 'lucide-react';
import { copy, preferences, preferenceKey, type Preferences } from './locale';
import { Modal, SettingsPanel, useAppearance, type Prompt, type Runtime } from './controls';
import { Recent, Results } from './Results';
import { Choices, Picker, Progress } from './Workspace';
import './app.css';

export type Receipt = { interrupted?:boolean; count?:number; failed?:boolean };

export function App({app,receipt}:{app:Runtime;receipt:Receipt}) {
  const state=useSyncExternalStore(app.subscribe,()=>app.state);
  const [prefs,setPrefs]=useState(preferences);
  useAppearance(prefs);
  const t=copy[prefs.locale];
  const [message,notify]=useState('');
  const [clear,setClear]=useState(false);
  const [revision,refresh]=useState(0);
  const view={app,locale:prefs.locale,notify};
  const heading=useRef<HTMLHeadingElement>(null);
  const {screen}=state;
  const home=screen==='home';
  const selecting=screen==='choose' || screen==='confirm';
  const cancel=screen==='running' && state.cancelPrompt;
  const section=selecting?'choose':screen;
  const previous=useRef(section);
  const back=useCallback(()=>{
    if(clear) setClear(false);
    else void app.dispatch({type:'back'});
  },[app,clear]);

  useLayoutEffect(()=>{
    if(previous.current!==section) {
      previous.current=section;
      heading.current?.focus();
      notify('');
    }
  },[section]);

  useEffect(()=>{
    if(!message) return;
    const timer=setTimeout(()=>notify(''),6000);
    return ()=>clearTimeout(timer);
  },[message]);

  useEffect(()=>{
    if((!home || clear) && !history.state?.omni) history.pushState({omni:true},'');
    if(home && !clear && history.state?.omni) history.back();
    function pop() {
      if (home && !clear) return;
      back();
      if (app.state.screen!=='home') history.pushState({omni:true},'');
    }
    function key(e:KeyboardEvent) {
      if(e.key==='Escape' && !e.defaultPrevented && (!home || clear)) back();
    }
    window.addEventListener('popstate',pop);
    window.addEventListener('keydown',key);
    return ()=>{
      window.removeEventListener('popstate',pop);
      window.removeEventListener('keydown',key);
    };
  },[app,back,home,clear]);

  const add=useCallback(async (files:File[], source:'picker'|'drop'|'paste')=>{
    if(!files.length) return;
    try {
      if(!await app.add(files,source)) notify(t.failed);
    } catch { notify(t.failed); }
  },[app,t]);

  useEffect(()=>{
    function paste(event:ClipboardEvent) {
      if (event.clipboardData?.files.length) void add([...event.clipboardData.files],'paste');
    }
    function preventNavigation(event:DragEvent) {
      if (event.dataTransfer?.types.includes('Files')) event.preventDefault();
    }
    if(!clear && (home || screen==='choose')) window.addEventListener('paste',paste);
    window.addEventListener('drop',preventNavigation);
    window.addEventListener('dragover',preventNavigation);
    return ()=>{
      window.removeEventListener('paste',paste);
      window.removeEventListener('drop',preventNavigation);
      window.removeEventListener('dragover',preventNavigation);
    };
  },[add,home,screen,clear]);

  function change(p:Preferences) {
    setPrefs(p);
    notify('');
    try { localStorage.setItem(preferenceKey,JSON.stringify(p)); }
    catch { notify(copy[p.locale].preferences); }
  }

  let prompt:Prompt|null=null;
  const confirm=()=>void app.dispatch({type:'confirm'},prefs.shrinkProfile).catch(()=>notify(t.INTERNAL));
  if (state.screen==='confirm') {
    const losses=state.offers.flatMap(o=>o.jobs.flatMap(j=>j[0].drops));
    const large=state.reason==='large-file';
    prompt={title:large?t.large:t.confirm, accept:t.proceed,dismiss:t.back,onDismiss:back,onAccept:confirm,
      body:<>{large && <p>{t.limits}</p>}{losses.includes('alpha') && <p>{t.alpha}</p>}
        {losses.includes('animation') && <p>{t.animation}</p>}</>};
  } else if(cancel) {
    prompt={title:t.stopTitle,body:<p>{t.stopHelp}</p>,accept:t.stop,dismiss:t.resume,onDismiss:back,onAccept:confirm};
  } else if(clear) {
    prompt={title:t.clearTitle,body:<p>{t.clearHelp}</p>,accept:t.clear,dismiss:t.cancel,onDismiss:back,
      onAccept:()=>{
        setClear(false);
        void app.results.clear().then(()=>refresh(n=>n+1),()=>notify(t.readError));
      }};
  }

  return <div className="converter" data-screen={screen}>
    <a className="skip" inert={!!prompt} href="#content" onClick={event=>{
      event.preventDefault();
      heading.current?.focus();
    }}>{t.skip}</a>
    <header inert={!!prompt}>
      <div className="brand" translate="no"><Box aria-hidden="true"/>omni-box</div>
      {home ? <button className="quiet" onClick={()=>void app.dispatch({type:'open-settings'})}>
        <Settings aria-hidden="true"/>{t.settings}</button> :
        <button className="quiet" onClick={back}><ArrowLeft aria-hidden="true"/>{screen==='result'?t.home:t.back}</button>}
    </header>
    <div className="notices" role="status" aria-live="polite">
      {/Line\//i.test(navigator.userAgent) && <p>{t.external}</p>}
      {receipt.interrupted && <p>{t.interrupted}</p>}
      {receipt.failed && <p>{t.failed}</p>}
      {!!receipt.count && selecting && <p>{t.received.replace('{count}',String(receipt.count))}</p>}
    </div>
    <div className="toast" role="status" aria-live="polite">{message}</div>
    <div className="intro">
      <div><h1 id="content" ref={heading} tabIndex={-1}>{screen==='settings'?t.settings:t.title}</h1>
        {home && <p>{t.subtitle}</p>}</div>
      {screen!=='settings' && <span className="privacy"><ShieldCheck aria-hidden="true"/>{t.privacy}</span>}
    </div>
    <div className="host">
      <div className={home || selecting?'columns':'single'} inert={!!prompt}>
        {(home || selecting) && <Picker view={view} add={add} files={selecting?state.files:undefined}/>}
        {home && <Recent view={view} clear={()=>setClear(true)} revision={revision}/>}
        {selecting && <Choices key={state.files.map(f=>f.id).join()} files={state.files} view={view} prefs={prefs}/>}
        {state.screen==='running' && <Progress state={state} view={view}/>}
        {state.screen==='result' && <Results files={state.files} outcomes={state.outcomes} view={view}/>}
        {screen==='settings' && <SettingsPanel prefs={prefs} change={change} t={t}/>}
      </div>
      <Modal prompt={prompt}/>
    </div>
  </div>;
}
