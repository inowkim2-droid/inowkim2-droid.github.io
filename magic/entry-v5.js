(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const form = $('entry'), progress = $('progress');
  const valid = n => typeof n === 'string' && /^[0-9]{1,12}$/.test(n);
  const home = n => '/' + (n===6?4:n) + '/';
  const marker = ['#hlink', 'svg image', '.rank-block', '#main:not([hidden])','svg image','.rank-block','#minutes'];
  let results=false;
  const cardQ=()=>encodeURIComponent((history.state&&history.state.query)||new URLSearchParams(location.search).get("q")||"google");
  const address=(n,c)=>n===5?home(0)+c+"/rank":n===4?home(0)+c+"/search?q="+cardQ()+"&ie=UTF-8":home(n)+c+(n===0&&results?"/houdini":"");
  let site, active, staging, version = 0, entryTimer;
  let suspended = document.hidden;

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

  function allowsSearchAlert(state, query) {
    if (state?.search_alerts !== true) return false;
    if (query == null) return true;
    const key = v => String(v).normalize('NFC').replace(/\s+/gu, '').toLowerCase();
    const value = key(query);
    return !!value && ![state.keywords, state.rank_keywords].some(list =>
      String(list || '').split('\n').some(term => key(term) === value));
  }
  async function canSendSearchAlert(query) {
    const session=active;
    if(!session || session.site!==0 || !live(session))return false;
    try {
      const data=await visit(0,session.code,session.token);
      return active===session && live(session) && data?.open===true &&
        data.token===session.token && allowsSearchAlert(data.state,query);
    }catch{return false;}
  }

  function discard(s) {
    if (!s) return;
    clearTimeout(s.alarm);
    clearTimeout(s.ticker);
    s.frame.remove();
  }
  function reset() {
    version++;
    clearTimeout(entryTimer);
    discard(active);
    discard(staging);
    active = staging = null;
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
    s.state = data.state;
    s.holds = /^[0-9]{8}$/.test(data.holds)?data.holds:"03030303";
    if (s.listener) s.listener(s.state);
    return true;
  }
  function reveal(s) {
    if (!suspended && s === active && s.ready && live(s)) {
      progress.hidden = true;
      s.frame.inert = false;
      s.frame.classList.add('ready');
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
    const selector=['#search-title','svg[role="img"]','#trend-svg',null,'svg[role="img"]','#trend-svg','#minutes'][s.site];
    if(!selector)return;
    const d=s.frame.contentDocument, el=d.querySelector(selector);
    if(!el)return;
    const root=document.documentElement;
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
      const exit=full(),slot=[0,1,2,-1,1,2,3][s.site]*2+Number(exit);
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
  async function openView(n, code, fromSearch=false) {
    const id = ++version, start = performance.now();
    clearTimeout(entryTimer);
    progress.hidden = false;
    $('enter').disabled = true;
    try {
      const data = await visit(n,code);
      if (id !== version || !data?.page || !data.open || (fromSearch && !live())) return false;
      const frame = document.createElement('iframe');
      frame.title = '화면';
      frame.referrerPolicy = 'no-referrer';
      frame.allowFullscreen = true;
      frame.inert = true;
      const s = {site:n, code, token:data.token, frame, expires:Infinity, wall:Infinity};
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
        history.replaceState(history.state,'',address(n,code));
      }
      site = n;
      document.documentElement.dataset.site = String(n);
      document.body.classList.remove('input');
      form.hidden = true;
      $('code').value = '';
      installHold(s);
      frame.id = 'view';
      s.ready = true;
      reveal(s);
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
    canSendSearchAlert,
    async watchStop(time){
      const s=active;
      if(s?.site!==6||!live(s)||!/^\d{2,}:\d{2}\.\d{2}$/.test(time)||!await check(s)||active!==s)return;
      await fetch(CONFIG.url+'/functions/v1/aileen-push',{method:'POST',referrerPolicy:'no-referrer',
        headers:{apikey:CONFIG.key,Authorization:'Bearer '+CONFIG.key,'Content-Type':'application/json'},
        body:JSON.stringify({code:s.code,time})});
    },
    live:()=>live(), check:()=>check(), get code(){return active?.code || '';},
    leave() {
      history.replaceState(null,'',home(site));
      route();
    },
    async goRank() {
      if(site!==0 || !live() || staging || active.changing)return false;
      const session=active;
      session.changing=true;
      try{
        if(!await check(session)||active!==session)return false;
        return await openView(5,session.code,true);
      }finally{session.changing=false;}
    },
    async goCard() {
      if (site !== 0 || !live() || staging) return false;
      const session=active;
      if (!await check(session) || active!==session) return false;
      return openView(4,session.code,true);
    },
    get result(){return results ? history.state?.query || '마술사 후디니' : '';},
    setResult(query,replace=false){
      if(site!==0||!live())return;
      results=true;
      history[replace?'replaceState':'pushState']({query},'',address(0,active.code));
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

