import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, FlaskConical } from 'lucide-react';
import type { createRuntime } from '../app/registry';
import type { Preferences, Text } from './locale';
import { profiles } from '../core/planner';

export type Runtime = Awaited<ReturnType<typeof createRuntime>>;

export function FileName({ name, t }: {name:string; t:Text}) {
  return <details className="filename">
    <summary title={name}><span dir="auto" translate="no">{name}</span>
      <ChevronDown aria-hidden="true"/><span className="sr">{t.details}</span></summary>
    <bdi translate="no">{name}</bdi>
  </details>;
}

export type Prompt = {
  title:string; body:ReactNode; accept:string; dismiss:string;
  onAccept:()=>void; onDismiss:()=>void;
};

export function Modal({ prompt }: {prompt:Prompt|null}) {
  const [shown,setShown] = useState(prompt);
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (prompt) setShown(prompt);
    else if (matchMedia('(prefers-reduced-motion: reduce)').matches) setShown(null);
    else {
      const timer = setTimeout(()=>setShown(null),150);
      return () => clearTimeout(timer);
    }
  },[prompt]);
  const open = !!prompt;
  useLayoutEffect(() => {
    if (!open || !panel.current) return;
    const trigger = document.activeElement;
    const dialog = panel.current;
    dialog.focus();
    return () => {
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({preventScroll:true});
    };
  },[open, !!shown]);
  if (!shown) return null;
  return <div className={'scrim' + (open ? '' : ' exiting')} inert={!open}
    onClick={e=>{if(e.target===e.currentTarget) prompt?.onDismiss();}}>
    <div ref={panel} className="modal" role="dialog" aria-modal="true" aria-labelledby="question"
      aria-describedby="explanation" tabIndex={-1} onKeyDown={e=>{
        if(e.key==='Escape') { e.stopPropagation(); prompt?.onDismiss(); }
        if(e.key!=='Tab') return;
        const [first,last] = e.currentTarget.querySelectorAll('button');
        if(e.shiftKey && (e.target===first || e.target===panel.current)) { e.preventDefault(); last.focus(); }
        if(!e.shiftKey && e.target===last) { e.preventDefault(); first.focus(); }
      }}>
      <h2 id="question">{shown.title}</h2><div id="explanation">{shown.body}</div>
      <div className="actions"><button onClick={shown.onDismiss}>{shown.dismiss}</button>
        <button className="primary" onClick={shown.onAccept}>{shown.accept}</button></div>
    </div>
  </div>;
}

function Segment<T extends string>({ label, options, value, change }: {
  label:string; options:readonly [T,string][]; value:T; change:(v:T)=>void;
}) {
  const index = options.findIndex(([id])=>id===value);
  return <fieldset><legend>{label}</legend><div className="segments">
    <i aria-hidden="true" style={{ width:100/options.length+'%', transform:'translateX('+100*index+'%)' }}/>
    {options.map(([id,text])=><label key={id}>
      <input type="radio" name={label} value={id} checked={value===id} onChange={()=>change(id)}/>
      {text}</label>)}
  </div></fieldset>;
}

export function SettingsPanel({ prefs, change, t }: {
  prefs:Preferences; change:(p:Preferences)=>void; t:Text;
}) {
  return <section className="card settings">
    <Segment label={t.locale} options={[[ 'zh-TW','繁體中文'],['en','English']]}
      value={prefs.locale} change={locale=>change({...prefs,locale})}/>
    <Segment label={t.theme} options={[[ 'system',t.system],['light',t.light],['dark',t.dark]]}
      value={prefs.theme} change={theme=>change({...prefs,theme})}/>
    <Segment label={t.profile} options={[[ 'high',t.high],['standard',t.standard],['smallest',t.smallest]]}
      value={prefs.shrinkProfile} change={shrinkProfile=>change({...prefs,shrinkProfile})}/>
    <p>{t.edge.replace('{size}', String(profiles[prefs.shrinkProfile].image.maxEdge))}</p>
    <a href="?m0=1"><FlaskConical aria-hidden="true"/>{t.lab}</a>
  </section>;
}

export function useAppearance(prefs:Preferences) {
  useEffect(()=>{
    const root=document.documentElement;
    const media=matchMedia('(prefers-color-scheme: dark)');
    function sync() {
      root.dataset.theme = prefs.theme==='system' ? (media.matches?'dark':'light') : prefs.theme;
      document.querySelector('meta[name=theme-color]')?.setAttribute('content',
        getComputedStyle(root).getPropertyValue('--paper').trim());
    }
    root.lang=prefs.locale;
    sync();
    media.addEventListener('change',sync);
    return ()=>media.removeEventListener('change',sync);
  },[prefs.theme,prefs.locale]);
}
