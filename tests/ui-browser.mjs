import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';

export async function checkUI({run,send,until,url}) {
  const activate = selector=>run(`(() => {
    const el=document.querySelector(${JSON.stringify(selector)});
    if (!el) throw Error('Missing ' + ${JSON.stringify(selector)});
    el.focus();
    el.click();
  })()`);
  const screen = name=>until(`!!document.querySelector('[data-screen="${name}"]')`);
  async function layout(name, width) {
    const issues = await run(`(() => {
      const nodes=[...document.querySelectorAll('.converter :is(button,a,summary,select,label)')];
      const problems=[];
      if (document.documentElement.scrollWidth>innerWidth) problems.push('page overflow');
      const style=getComputedStyle(document.documentElement);
      function luminance(key) {
        const hex=style.getPropertyValue('--'+key).trim().slice(1);
        const full=hex.length===3?[...hex].map(x=>x+x).join(''):hex;
        return full.match(/../g).map(s=>parseInt(s,16)/255)
          .map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
          .reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
      }
      function contrast(a,b,minimum=4.5) {
        const [lo,hi]=[luminance(a),luminance(b)].sort((x,y)=>x-y);
        if((hi+.05)/(lo+.05)<minimum) problems.push('contrast '+a+' '+b);
      }
      for (const background of ['mint','paper','surface']) {
        for (const key of ['ink','muted','pine','warning']) contrast(key,background);
        contrast('ring',background,3);
      }
      contrast('pine','on-pine');
      for (const el of nodes) {
        const r=el.getBoundingClientRect();
        if (!r.width || el.classList.contains('skip') || el.closest('[inert]')) continue;
        if (r.left < -1 || r.right > innerWidth+1 || r.height < 44 || r.width < 44)
          problems.push([el.outerHTML.slice(0,95),r.width,r.height,r.left]);
        if(!el.textContent.trim() && !el.ariaLabel) problems.push('unlabelled '+el.outerHTML);
      }
      return problems;
    })()`);
    assert.deepEqual(issues,[],name+' '+width+' '+JSON.stringify(issues));
    if (process.argv.includes('--screens')) {
      const image=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
      writeFileSync('.local-plans/ui-'+name+width+'.png',Buffer.from(image.data,'base64'));
    }
  }
  await send('Page.navigate',{url:url+'?m0=1'});
  await until("document.querySelector('h1')?.textContent.includes('M0') && document.body.innerText.includes('crossOriginIsolated')");
  for (const width of [390,1280]) {
    await send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width===390});
    await send('Emulation.setEmulatedMedia',{features:[
      {name:'prefers-reduced-motion',value:'reduce'},
      {name:'prefers-color-scheme',value:'light'},
    ]});
    await send('Page.navigate',{url});
    await screen('home');
    await until("!!document.querySelector('.recent .row,.empty')");
    if (await run("!!document.querySelector('.recent .quiet')")) {
      await activate('.recent .quiet');
      await until("!!document.querySelector('[role=dialog]')");
      await activate('.modal .primary');
      await until("!!document.querySelector('.empty')");
    }
    await layout('home',width);
    assert.deepEqual(await run(`Array.from(document.querySelectorAll('a[href],button:not(:disabled)'))
      .filter(el=>el.tabIndex>=0).map(el=>el.className)`), ['skip','quiet','primary pick']);
    await send('DOM.enable');
    await send('CSS.enable');
    const {root}=await send('DOM.getDocument');
    const {nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector:'.pick'});
    await send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:['focus-visible']});
    assert.equal(await run(`(() => {
      const pick=document.querySelector('.pick');
      pick.focus();
      const style=getComputedStyle(pick);
      return document.activeElement===pick && style.outlineStyle==='solid' && parseFloat(style.outlineWidth)>=3;
    })()`),true,'visible focus ring');
    await send('CSS.forcePseudoState',{nodeId,forcedPseudoClasses:[]});
    assert.equal(await run("document.querySelector('.columns').children[0].offsetTop === document.querySelector('.columns').children[1].offsetTop"),width===1280);
    await activate('header button');
    await screen('settings');
    await activate('input[value=en]');
    await until("document.documentElement.lang==='en'");
    await activate('input[value=dark]');
    await until("document.documentElement.dataset.theme==='dark'");
    assert.equal(await run("document.querySelector('h1').textContent"),'Settings');
    assert.equal(await run("getComputedStyle(document.querySelector('.segments i')).transitionDuration"),'0s');
    await layout('settings',width);
    await send('Page.reload');
    await until("document.querySelector('h1')?.textContent==='Image converter'");
    assert.equal(await run("document.documentElement.dataset.theme"),'dark');
    await layout('dark',width);
    if (width===1280) {
      await send('Emulation.setEmulatedMedia',{features:[
        {name:'prefers-reduced-motion',value:'no-preference'},
        {name:'prefers-color-scheme',value:'light'},
      ]});
    }
    await activate('header button');
    await screen('settings');
    await activate('input[value=zh-TW]');
    await activate('input[value=system]');
    await activate('header button');
    await screen('home');
    await until("!history.state?.omni");
    await run(`(async()=>{
      const canvas=new OffscreenCanvas(1600,1000);
      canvas.getContext('2d').clearRect(0,0,1600,1000);
      const file = new File([await canvas.convertToBlob()], '長檔名'.repeat(70)+'.png',{type:'image/png'});
      const transfer = new DataTransfer();
      transfer.items.add(file);
      const input=document.querySelector('input[type=file]');
      input.files=transfer.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
      window.steps=[];
      new MutationObserver(()=>window.steps.push(document.querySelector('.converter').dataset.screen))
        .observe(document.querySelector('.converter'),{attributeFilter:['data-screen']});
    })()`);
    await screen('choose');
    await activate('.filename summary');
    assert.equal(await run("document.querySelector('.filename[open] bdi').textContent"),'長檔名'.repeat(70)+'.png');
    await layout('choose',width);
    await activate('.filename summary');
    await activate('.formats button');
    await screen('confirm');
    await until("!!document.querySelector('[role=dialog]')");
    await layout('confirm',width);
    assert.equal(await run("document.activeElement.role"),'dialog');
    await activate('.modal button');
    await screen('choose');
    await until("!document.querySelector('[role=dialog]')");
    assert.equal(await run("document.activeElement===document.querySelector('.formats button')"),true,'return focus');
    await activate('.formats button');
    await until("!!document.querySelector('.modal .primary')");
    await activate('.modal .primary');
    await screen('result');
    assert.equal(await run("window.steps.includes('running')"),true);
    assert.equal(await run("document.querySelector('.totals dd').textContent"),'1');
    await layout('result',width);
    await run(`(() => {
      window.exportCheck=null;
      document.addEventListener('click',async function intercept(event){
        const link=event.target;
        if (!(link instanceof HTMLAnchorElement) || !link.download) return;
        event.preventDefault();
        document.removeEventListener('click',intercept,true);
        const response=await fetch(link.href);
        window.exportCheck={name:link.download, size:(await response.blob()).size};
      },true);
    })()`);
    await activate('.results .row .exports button:last-child');
    await until("!!window.exportCheck");
    assert.equal(await run("window.exportCheck.name.endsWith('.jpg') && window.exportCheck.size>0"),true);
    await activate('.results .secondary');
    await screen('choose');
    await activate('header button');
    await screen('home');
    await until("!!document.querySelector('.recent .row')");
    await layout('recent',width);
    await run(`(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(['broken'],'broken.png',{type:'image/png'}));
      document.querySelector('.picker').dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,bubbles:true}));
    })()`);
    await screen('choose');
    await activate('.formats button');
    await screen('result');
    await until("!!document.querySelector('.issue button')");
    await layout('failed',width);
    await activate('.issue button');
    await until("!!document.querySelector('.toast:not(:empty),.issue code')");
    assert.equal(await run("document.querySelector('.toast').textContent==='已複製診斷' || !!document.querySelector('.issue code')"),true);
    await activate('header button');
    await screen('home');
    await until("!history.state?.omni");
    await run(`(async()=>{
      const canvas=new OffscreenCanvas(2400,1800);
      canvas.getContext('2d').fillRect(0,0,2400,1800);
      const blob=await canvas.convertToBlob(), transfer=new DataTransfer();
      for (let i=0;i<3;i++) transfer.items.add(new File([blob],i+'.png',{type:'image/png'}));
      document.querySelector('.picker').dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,bubbles:true}));
    })()`);
    await screen('choose');
    await run(`(() => {
      const observer=new MutationObserver(()=>{
        const bar=document.querySelector('[role=progressbar]');
        if (!bar) return;
        observer.disconnect();
        window.startProgress=Number(bar.ariaValueNow);
        document.querySelector('.progress button').click();
        const prompt=new MutationObserver(()=>{
          const stop=document.querySelector('.modal .primary');
          if (!stop) return;
          prompt.disconnect();
          stop.click();
        });
        prompt.observe(document.querySelector('.host'),{childList:true,subtree:true});
      });
      observer.observe(document.querySelector('.host'),{childList:true,subtree:true});
      document.querySelector('.formats button:last-child').click();
    })()`);
    await screen('result');
    assert.equal(await run("window.startProgress < 100 && Number(document.querySelector('.totals div:last-child dd').textContent)>0"),true,'cancelled');
    await activate('header button');
    await screen('home');
  }
  console.log('PASS M0 route, 390px and 1280px UI, locale, theme, motion, focus, files and outcomes');
}
