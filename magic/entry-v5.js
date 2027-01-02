(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const form = $('entry'), progress = $('progress');
  const valid = n => typeof n === 'string' && /^[0-9]{1,12}$/.test(n);
  const home = n => '/' + (n===6?4:n) + '/';
  const marker = ['#hlink', '.rank-block,svg image', '#calculator,.rank-block', '#main:not([hidden])','svg image','.rank-block','#minutes'];
  // No query, form values, links or script are captured in the rank transition.
  let stage=null;
  function captureStage(doc) {
    const feed=doc.getElementById('news-feed');
    if(!doc.getElementById('search-view'))return null;
    return {
      feed:doc.getElementById('search-view').classList.contains('mode-feed'),
      light:doc.documentElement.getAttribute('data-theme')==='light',
      status:doc.getElementById('news-status')?.textContent,
      cards:Array.from(feed?.children||[]).slice(0,10).map(c=>c.cloneNode(true))
    };
  }
  let results=false;
  let resultText='';
  const address=(n,c)=>n===5?home(0)+c+"/rank":n===4?home(0)+c+"/search":home(n)+c+(n===0&&results?"/houdini":"");
  let site, active, staging, version = 0, entryTimer;
  let suspended = document.hidden;
  let consentPrompt = null;

  async function rpc(name, args) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(CONFIG.url + '/rest/v1/rpc/' + name, {
        method:'POST', cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer',
        headers:{apikey:CONFIG.key,'Content-Type':'application/json'},
        body:JSON.stringify(args), signal:controller.signal
      });
      if (!res.ok) throw Error('unavailable');
      return await res.json();
    } finally { clearTimeout(timer); }
  }
  const visit = (n, code, token=null) => rpc('aileen_visit',{p_site:n,p_code:code,p_token:token});

  function discard(s) {
    if (!s) return;
    clearTimeout(s.alarm);
    clearTimeout(s.ticker);
    s.frame.remove();
    s.consentBadge?.remove();
  }
  function reset() {
    version++;
    consentPrompt?.finish('none');
    clearTimeout(entryTimer);
    discard(active);
    discard(staging);
    active = staging = null;stage=null;
    document.body.classList.remove('input');
    delete document.documentElement.dataset.site;
    form.hidden = $('message').hidden = true;
    $('code').value = $('notice').textContent = '';
    progress.hidden = false;
    document.title = '접속';
  }
  function stop(network=false) {
    reset();
    progress.hidden = true;
    $('status').textContent = network ? '연결 오류' : '404';
    document.title = $('detail').textContent = network ?
      '인터넷 연결을 확인해 주세요.' : '페이지를 찾을 수 없습니다.';
    $('retry').hidden = !network;
    $('message').hidden = false;
  }
  function live(s=active) {
    return !!s && performance.now() < s.expires && Date.now() < s.wall;
  }
  function update(s, data, start) {
    if (!data?.open || !data.token || s.token !== data.token) return false;
    const until = start + Number(data.remaining);
    if (!Number.isFinite(until)) return false;
    s.expires = Math.min(s.expires, until);
    s.wall = Math.min(s.wall, Date.now() + s.expires - performance.now());
    if (!live(s)) return false;
    clearTimeout(s.alarm);
    s.alarm = setTimeout(() => {
      if (s === active) stop();
      else if (s === staging) discard(s);
    }, s.expires - performance.now());
    s.state = [0,4].includes(s.site) ? {...data.state,photo:2} : data.state;
    s.holds = /^[0-9]{8}$/.test(data.holds)?data.holds:"03030303";
    if (s.listener) s.listener(s.state);
    return true;
  }
  function reveal(s) {
    if (!suspended && s === active && s.ready && live(s)) {
      progress.hidden = true;
      s.frame.inert = false;
      s.frame.classList.add('ready');
      if(s.consentBadge)s.consentBadge.hidden=false;
    }
  }
  function check(s=active) {
    if (!s || s !== active && s !== staging) return Promise.resolve(false);
    if (!live(s)) {
      if (s === active) stop();
      return Promise.resolve(false);
    }
    if (s.pending) return s.pending;
    clearTimeout(s.ticker);
    const start = performance.now();
    s.pending = visit(s.site,'',s.token).then(data => {
      if (s !== active && s !== staging) return false;
      if (!update(s,data,start)) {
        if (s === active) stop();
        else discard(s);
        return false;
      }
      reveal(s);
      return true;
    }).catch(() => {
      if (s === active) stop(true);
      else discard(s);
      return false;
    }).finally(() => {
      s.pending = null;
      if (!suspended && (s === active || s === staging) && s.frame.isConnected)
        s.ticker = setTimeout(() => check(s), s.site===5 || s.site===4 || s.site===1 || s.site===2 ? 1000 : 2500);
    });
    return s.pending;
  }

  // Keep the new document transparent until its real content has been drawn.
  // Guest stopwatch uses internal route 6. Routes 4 and 5 belong to search results.
  function installHold(s){
    // Keep /1 and /2 working during the Pages cache transition and SQL rollback.
    const oldCard=s.site===1 && !s.frame.contentDocument.querySelector('#trend-svg');
    const selector=['#search-title',oldCard?'svg[role="img"]':'#trend-svg','#trend-svg',null,'svg[role="img"]','#trend-svg','#minutes'][s.site];
    if(!selector)return;
    const d=s.frame.contentDocument, el=d.querySelector(selector);
    if(!el)return;
    const root=document.documentElement;
    if(s.site===6){
      Object.assign(el.style,{touchAction:'manipulation',userSelect:'none',webkitTouchCallout:'none'});
      let pending=false;
      el.addEventListener('click',async e=>{
        e.preventDefault();
        e.stopPropagation();
        if(pending||!live(s)||active!==s||!s.frame.isConnected||document.hidden)return;
        pending=true;
        try{
          const exit=document.fullscreenElement||document.webkitFullscreenElement;
          const fn=exit?(document.exitFullscreen||document.webkitExitFullscreen):(root.requestFullscreen||root.webkitRequestFullscreen);
          if(fn)await fn.call(exit?document:root);
        }catch(err){console.warn('Fullscreen unavailable',err.name)}
        finally{pending=false}
      });
      return;
    }
    let held=null, timer, ignoreUntil=0;
    const cancel=()=>{clearTimeout(timer);held=null};
    const full=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
    const current=()=>live(s)&&active===s&&s.frame.isConnected&&!document.hidden;
    function change(h,release){
      if(h!==held||h.done||!current()||full()!==h.exit)return;
      // Touch generates transient activation on pointerup, mouse on pointerdown.
      if(!h.exit&&!release&&h.touch&&!navigator.userActivation?.isActive)return;
      h.done=true;
      try{
        const action=h.exit?(document.exitFullscreen||document.webkitExitFullscreen):(root.requestFullscreen||root.webkitRequestFullscreen);
        if(action)Promise.resolve(action.call(h.exit?document:root)).catch(()=>{if(!release&&held===h)h.done=false});
      }catch{if(!release)h.done=false}
    }
    Object.assign(el.style,{userSelect:'none',webkitUserSelect:'none',webkitTouchCallout:'none',touchAction:'pan-y pinch-zoom'});
    if(s.site===0)el.style.width='fit-content';
    for(const name of ['contextmenu','dragstart','selectstart'])el.addEventListener(name,e=>e.preventDefault());
    d.addEventListener('pointerdown',e=>{
      cancel();
      if(!current()||!e.isPrimary||e.button!==0||!el.contains(e.target))return;
      const exit=full(),slot=[0,oldCard?1:2,2,-1,1,2,3][s.site]*2+Number(exit);
      const ms=(Number(s.holds[slot])+1)*500;
      const h=held={exit,ms,id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp,touch:e.pointerType!=='mouse'};
      timer=setTimeout(()=>change(h,false),ms);
    },true);
    d.addEventListener('pointermove',e=>{
      if(held&&held.id===e.pointerId&&Math.hypot(e.clientX-held.x,e.clientY-held.y)>13)cancel();
    },true);
    d.addEventListener('pointerup',e=>{
      const h=held;
      if(!h||h.id!==e.pointerId)return;
      if(h.done||e.timeStamp-h.t>=h.ms){
        ignoreUntil=performance.now()+400;
        change(h,true);
      }
      cancel();
    },true);
    el.addEventListener('click',e=>{if(performance.now()<ignoreUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
    d.addEventListener('pointercancel',cancel,true);
    d.addEventListener('visibilitychange',cancel);
    s.frame.contentWindow.addEventListener('blur',cancel);
  }

  function waitForView(s) {
    return new Promise((resolve, reject) => {
      const started = performance.now();
      function inspect() {
        if (!s.frame.isConnected || !live(s)) return resolve(false);
        if (s.frame.contentDocument?.querySelector(marker[s.site])) {
          requestAnimationFrame(() => resolve(s.frame.isConnected && live(s)));
        } else if (performance.now() - started > 15000) {
          reject(Error('view unavailable'));
        } else requestAnimationFrame(inspect);
      }
      requestAnimationFrame(inspect);
    });
  }
  // Explicit, non-persistent consent before the search document is shown.
  function requestSearchConsent() {
    consentPrompt?.finish('none');
    return new Promise(resolve=>{
      const dialog=document.createElement('dialog');
      dialog.setAttribute('aria-label','Search Sharing Consent');
      dialog.lang='en-US';
      dialog.classList.add('search-sharing-consent');
      const backdropStyle=document.createElement('style');
      backdropStyle.textContent='dialog.search-sharing-consent::backdrop{background:transparent;}';
      document.head.append(backdropStyle);
      dialog.style.cssText='box-sizing:border-box;width:min(92vw,440px);max-height:calc(100dvh - 28px);overflow:auto;position:fixed;inset:auto 0 calc(12px + env(safe-area-inset-bottom, 0px));margin:0 auto;padding:20px;border:1px solid #d0d4dc;border-radius:18px;background:#fff;color:#202124;font:16px/1.55 system-ui,sans-serif;box-shadow:0 10px 40px #0005';
      const title=document.createElement('h2');
      title.textContent='Search Sharing';
      title.style.cssText='font-size:21px;margin:0 0 12px';
      const info=document.createElement('p');
      info.textContent='This search page is part of a magic performance and is not an official Google search page. If you agree to share your search terms, the terms you enter here will be sent to the performer’s app and stored on a server where the performer can view them. No automatic deletion period has been specified.';
      const details=document.createElement('p');
      details.textContent='If you choose search activity alerts only, the performer will receive an alert when you search, but not your search terms. You can also search without sharing anything. Your choice applies only to this screen, and you can stop sharing at any time. Please do not enter personal information or passwords.';
      const buttons=document.createElement('div');
      buttons.style.cssText='display:grid;gap:10px;margin-top:20px';
      let settled=false;
      const prompt={finish(mode){
        if(settled)return;
        settled=true;
        if(consentPrompt===prompt)consentPrompt=null;
        if(dialog.open)dialog.close();
        dialog.remove();
        backdropStyle.remove();
        resolve(mode);
      }};
      consentPrompt=prompt;
      for(const [mode,label,accessible] of [['shared','Share & Save','Agree to share and store search terms'],['event','Alerts Only','Allow search activity alerts only'],['none',"Don't Share",'Search without sharing']]){
        const b=document.createElement('button');
        b.type='button';
        b.textContent=label;
        b.setAttribute('aria-label',accessible);
        b.style.cssText='min-height:48px;padding:10px 12px;border:1px solid #687078;border-radius:10px;background:#fff;color:#202124;font:600 15px system-ui,sans-serif;cursor:pointer';
        b.addEventListener('click',e=>{if(e.isTrusted)prompt.finish(mode)});
        buttons.append(b);
      }
      dialog.addEventListener('cancel',e=>{e.preventDefault();prompt.finish('none')});
      dialog.append(title,info,details,buttons);
      document.body.append(dialog);
      try{dialog.showModal()}catch{prompt.finish('none')}
    });
  }
  function showConsentStatus(s){
    const b=document.createElement('label');
    const check=document.createElement('input'), caption=document.createElement('span');
    check.type='checkbox';
    check.style.cssText='width:18px;height:18px;vertical-align:middle;margin:0 6px 0 0';
    b.append(check,caption);
    b.style.cssText='position:fixed;z-index:2147483647;bottom:calc(8px + env(safe-area-inset-bottom, 0px));left:50%;transform:translateX(-50%);min-height:34px;padding:6px 12px;max-width:90vw;border:1px solid #687078;border-radius:20px;background:#fff;color:#202124;font:600 12px system-ui,sans-serif;box-shadow:0 1px 5px #0003';
    const update=()=>{
      caption.textContent=s.shareMode==='shared'?'Sharing Search Terms':s.shareMode==='event'?'Sharing Activity Alerts Only':'Search Sharing Off';
      check.checked=s.shareMode!=='none';
      check.disabled=s.shareMode==='none';
    };
    check.addEventListener('change',()=>{if(active===s&&!check.checked)s.shareMode='none';update()});
    update();
    b.hidden=true;
    s.consentBadge=b;
    document.body.append(b);
  }
  async function openView(n, code, fromSearch=false) {
    const id = ++version, start = performance.now();
    clearTimeout(entryTimer);
    progress.hidden = false;
    $('enter').disabled = true;
    try {
      const data = await visit(n,code);
      if (id !== version || !data?.page || !data.open || (fromSearch && !live())) return false;
      const shareMode='none';
      const frame = document.createElement('iframe');
      frame.title = '화면';
      frame.referrerPolicy = 'no-referrer';
      frame.allowFullscreen = true;
      frame.inert = true;
      const s = {site:n, code, token:data.token, frame, expires:Infinity, wall:Infinity, shareMode};
      if (fromSearch && data.token!==active?.token) return false;
      if (!update(s,data,start)) return false;
      if (fromSearch) staging = s;
      else active = s;
      frame.srcdoc = data.page;
      document.body.append(frame);
      s.ticker = setTimeout(() => check(s),1000);
      if (!await waitForView(s) || id !== version) return false;
      if (s.pending && !await s.pending) return false;
      if (!live(s) || id !== version || (fromSearch && !live())) return false;
      if (fromSearch) {
        history.pushState(null,'',address(n,code));
        discard(active);
        active = s;
        staging = null;
      } else {
        history.replaceState(null,'',address(n,code));
      }
      site = n;
      document.documentElement.dataset.site = String(n);
      document.body.classList.remove('input');
      form.hidden = true;
      $('code').value = '';
      if(n===0){
        // Show the page underneath the modal without enabling its input.
        progress.hidden=true;
        frame.style.opacity='1';
        frame.style.filter='blur(6px)';
        frame.style.pointerEvents='none';
        frame.inert=true;
        s.shareMode=await requestSearchConsent();
        if(id!==version || active!==s || !live(s))return false;
        frame.style.removeProperty('opacity');
        frame.style.removeProperty('filter');
        frame.style.removeProperty('pointer-events');
      }
      installHold(s);
      if(n===0){
        // The page prevents submission for both magic routes and empty input.
        const doc=frame.contentDocument;
        const search=doc.getElementById('search-form');
        const input=doc.getElementById('query');
        showConsentStatus(s);
        search?.addEventListener('submit',event=>{
          if(!event.isTrusted || event.defaultPrevented || active!==s || !live(s) || s.shareMode==='none')return;
          const term=input?.value.trim();
          if(!term)return;
          const payload={session:s.token};
          if(s.shareMode==='shared' && Array.from(term).length<=200)payload.shared=term;
          fetch(CONFIG.url+'/functions/v1/aileen-event',{
            method:'POST',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',keepalive:true,
            headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)
          }).catch(()=>{});
        });
      }
      frame.id = 'view';
      s.ready = true;
      reveal(s);
      if(n===0 && !results && !frame.inert){
        frame.contentDocument.getElementById('query')?.focus({preventScroll:true});
      }
      return true;
    } catch (err) {
      if (id === version && !fromSearch) stop(true);
      if (fromSearch) throw err;
      return false;
    } finally {
      if (id === version) {
        discard(staging);
        staging = null;
        if (!fromSearch && !active?.ready) stop();
        else progress.hidden = true;
      }
    }
  }

  // Request only the input form for bare URLs. Full URLs skip this round trip.
  async function showEntry(id) {
    clearTimeout(entryTimer);
    try {
      const data = await visit(site,'');
      if (id !== version) return;
      if (!data?.entry) return stop();
      $('prefix').textContent = 'gqqgle.top' + home(site);
      $('quit').hidden = site !== 3;
      progress.hidden = true;
      $('enter').disabled = false;
      form.hidden = false;
      document.body.classList.add('input');
      if (!suspended) entryTimer = setTimeout(() => showEntry(id), 2500);
    } catch { if (id === version) stop(true); }
  }
  function route() {
    reset();
    const path = location.pathname.replace(/\/index\.html$/, '/');
    const child=/^\/0\/([0-9]{1,12})\/(card|search|houdini|rank)\/?$/.exec(path);
    results=child?.[2]==='houdini';
    if(child){
      site=results?0:child[2]==='rank'?5:4;
      document.documentElement.dataset.site=results?'0':site===5?'2':'1';
      openView(site,child[1]);return;
    }
    const match = /^\/([0-4])(?:\/([0-9]{1,12}))?\/?$/.exec(path === '/' ? '/0/' : path);
    if (!match) return stop();
    site = match[1]==='4'?6:Number(match[1]);
    document.documentElement.dataset.site = String(site);
    const direct = match[2] || location.search.slice(1) || location.hash.slice(1);
    if (!direct) showEntry(version);
    else if (valid(direct)) openView(site,direct);
    else stop();
  }
  window.aileen = Object.freeze({
    async canSendSearchAlert(){return false;},
    // Older guest documents still call this callback. Do not push stopwatch numbers.
    async watchStop(){},
    live:()=>live(), check:()=>check(), get code(){return active?.code || '';},
    leave() {
      history.replaceState(null,'',home(site));
      route();
    },
    stageView:()=>stage,
    async goRank() {
      if(site!==0 || !live() || staging || active.changing)return false;
      const session=active;
      session.changing=true;
      try{
        if(!await check(session)||active!==session)return false;
        stage=captureStage(session.frame.contentDocument);
        return await openView(5,session.code,true);
      }finally{session.changing=false;}
    },
    async goCard() {
      if (site !== 0 || !live() || staging) return false;
      const session=active;
      if (!await check(session) || active!==session) return false;
      return openView(4,session.code,true);
    },
    get result(){return results ? resultText || '마술사 후디니' : '';},
    setResult(query,replace=false){
      if(site!==0||!live())return;
      results=true;
      resultText=query;
      history[replace?'replaceState':'pushState'](null,'',address(0,active.code));
    },
    home(){ if(site===0 && live()){results=false;history.replaceState(null,'',home(0)+active.code);} },
    google(query,tab){
      const suffix={isch:'&udm=2',vid:'&udm=7',shop:'&udm=28',short:'&udm=39',nws:'&tbm=nws',more:'&udm=14',tools:'&tbs=qdr:y'}[tab]||'';
      if(site===0 && live() && query)location.assign('https://www.google.com/search?q='+encodeURIComponent(query)+suffix);
    },
    subscribe(fn) {
      const s = staging || active;
      if (!live(s)) return;
      s.listener = fn;
      fn(s.state);
    }
  });
  form.onsubmit = e => {
    e.preventDefault();
    if ($('enter').disabled) return;
    const code = $('code').value.trim();
    if (!valid(code)) { $('notice').textContent='숫자 1~12자리를 입력해 주세요.'; return; }
    $('notice').textContent = '';
    openView(site,code);
  };
  $('quit').onclick = () => {location.hash='close'; window.close();};
  $('retry').onclick = route;
  function pause() {
    suspended = true;
    clearTimeout(entryTimer);
    for (const s of [active,staging]) if (s) {
      clearTimeout(s.ticker);
      s.frame.inert = true;
      s.frame.classList.remove('ready');
      if(s.consentBadge)s.consentBadge.hidden=true;
    }
  }
  function resume() {
    if (document.hidden || !suspended) return;
    suspended = false;
    if (active) check();
    else if (!form.hidden && !$('enter').disabled) showEntry(version);
    if (staging) check(staging);
  }
  document.addEventListener('visibilitychange', () => document.hidden ? pause() : resume());
  window.addEventListener('pagehide',pause);
  window.addEventListener('pageshow',resume);
  window.addEventListener('popstate',()=>{ if (location.hash !== '#close') route(); });
  window.addEventListener('offline',()=>{ if (active || !form.hidden) stop(true); });
  route();
})();
