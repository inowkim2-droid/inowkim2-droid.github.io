(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const route = /^\/([0-3])(?:\/([0-9]{1,12}))?\/?$/.exec(location.pathname);
  if (!route) return;
  const site = Number(route[1]), home = '/' + site + '/';
  const direct = route[2] || location.search.slice(1) || location.hash.slice(1);
  const valid = n => /^[0-9]{1,12}$/.test(n);
  let token = null, code = '', expires = 0, wall = 0, current, listener;
  let busy = false, generation = 0, alarm, ticker, pending;
  const frame = $('view'), form = $('entry');
  function path(s) { history.replaceState(null, '', home + s); }
  function live() {
    return !!token && performance.now() < expires && Date.now() < wall;
  }
  function leave(message='') {
    generation++;
    clearTimeout(alarm); clearTimeout(ticker);
    token = listener = pending = current = null;
    busy = false;
    frame.hidden = true;
    frame.removeAttribute('srcdoc');
    frame.src = 'about:blank';
    path('');
    form.hidden = false; $('code').value = '';
    $('enter').disabled = false; $('notice').textContent = message;
    if ($('agree')) $('agree').checked = false;
  }
  function closed() { leave('사이트가 닫혔습니다.'); }
  async function call(number, session) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(CONFIG.url + '/rest/v1/rpc/aileen_visit', {
        method:'POST', cache:'no-store', credentials:'omit', referrerPolicy:'no-referrer',
        headers: {apikey:CONFIG.key,'Content-Type':'application/json'},
        body: JSON.stringify({p_site:site,p_code:number,p_token:session}), signal:controller.signal
      });
      if (!res.ok) throw Error('unavailable');
      return await res.json();
    } finally { clearTimeout(timeout); }
  }
  function apply(data, start) {
    const left = Number(data.remaining) - (performance.now() - start);
    if (!data.open || !data.token || !Number.isFinite(left) || left <= 0 ||
        (token && data.token !== token)) return false;
    token = data.token;
    const limit = performance.now() + left;
    expires = expires ? Math.min(expires,limit) : limit;
    wall = Date.now() + (expires - performance.now());
    clearTimeout(alarm);
    alarm = setTimeout(closed, Math.max(0, expires - performance.now()));
    current = data.state;
    if (listener) listener(current);
    return true;
  }
  function check() {
    if (!token) return Promise.resolve(false);
    if (!live()) { closed(); return Promise.resolve(false); }
    if (pending) return pending;
    const id = generation, start = performance.now();
    clearTimeout(ticker);
    pending = call('',token).then(data => {
      if (id !== generation) return false;
      if (!apply(data,start)) { closed(); return false; }
      if (!document.hidden) frame.hidden = false;
      return true;
    }).catch(() => {
      if (id === generation) leave('연결을 확인하고 다시 열어 주세요.');
      return false;
    }).finally(() => {
      if (id === generation) {
        pending = null;
        ticker = setTimeout(check, site===1 || site===2 ? 1000 : 2500);
      }
    });
    return pending;
  }
  async function enter(number) {
    if (busy || token) return;
    if (!valid(number)) { $('notice').textContent='숫자 1~12자리를 입력해 주세요.'; return; }
    const id = ++generation, start = performance.now();
    busy = true; $('enter').disabled=true; $('notice').textContent='확인 중…';
    try {
      const data = await call(number,null);
      if (id !== generation) return;
      expires = 0;
      if (!data.page || !apply(data,start)) { leave('닫힌 주소이거나 번호가 맞지 않습니다.'); return; }
      code = number; path(code);
      form.hidden = true;
      frame.srcdoc = data.page;
      frame.hidden = document.hidden;
      ticker = setTimeout(check,1000);
    } catch {
      if (id === generation) leave('연결을 확인하고 다시 열어 주세요.');
    }
  }
  window.aileen = Object.freeze({
    live,check,leave:()=>leave(),get code(){return code;},
    async goCard() {
      if (site!==0 || !live()) return false;
      const id = generation;
      const r = await fetch(CONFIG.url+'/rest/v1/rpc/aileen_card_link',{
        method:'POST',cache:'no-store',referrerPolicy:'no-referrer',
        headers:{apikey:CONFIG.key,'Content-Type':'application/json'},
        body:JSON.stringify({p_token:token})
      });
      if (!r.ok) throw Error('network');
      const data = await r.json();
      if (id!==generation || !live() || !data || !valid(data.number)) return false;
      location.assign('/1/#'+data.number);
      return true;
    },
    subscribe(fn){listener=fn;if(live()) fn(current);}
  });
  form.onsubmit = e => { e.preventDefault(); enter($('code').value.trim()); };
  if ($('quit')) $('quit').onclick = () => {location.hash='close'; window.close();};
  document.addEventListener('visibilitychange', () => {
    if (!token) return;
    frame.hidden = true;
    if (!document.hidden) check();
  });
  window.addEventListener('pagehide',()=>{ frame.hidden=true; });
  window.addEventListener('pageshow',e=>{ if (e.persisted && token) check(); });
  window.addEventListener('offline',()=>{ if(token) leave('인터넷 연결이 끊어졌습니다.'); });
  if (valid(direct)) {
    path(direct); $('code').value = direct;
    if (site!==0) enter(direct);
  } else path('');
})();
