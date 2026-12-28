(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const form = $('entry'), progress = $('progress');
  const valid = n => typeof n === 'string' && /^[0-9]{1,12}$/.test(n);
  const home = n => '/' + n + '/';
  const marker = ['#query', 'svg image', '.rank-block', '#main:not([hidden])'];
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
        s.ticker = setTimeout(() => check(s), s.site===1 || s.site===2 ? 1000 : 2500);
    });
    return s.pending;
  }

  // Keep the new document transparent until its real content has been drawn.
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
        history.pushState(null,'',home(n)+code);
        discard(active);
        active = s;
        staging = null;
      } else {
        history.replaceState(null,'',home(n)+code);
      }
      site = n;
      document.documentElement.dataset.site = String(n);
      document.body.classList.remove('input');
      form.hidden = true;
      $('code').value = '';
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
    const match = /^\/([0-3])(?:\/([0-9]{1,12}))?\/?$/.exec(path === '/' ? '/0/' : path);
    if (!match) return stop();
    site = Number(match[1]);
    document.documentElement.dataset.site = String(site);
    const direct = match[2] || location.search.slice(1) || location.hash.slice(1);
    if (!direct) showEntry(version);
    else if (valid(direct)) openView(site,direct);
    else stop();
  }
  window.aileen = Object.freeze({
    live:()=>live(), check:()=>check(), get code(){return active?.code || '';},
    leave() {
      history.replaceState(null,'',home(site));
      route();
    },
    async goCard() {
      if (site !== 0 || !live() || staging) return false;
      const id = version;
      const data = await rpc('aileen_card_link',{p_token:active.token});
      if (id !== version || !live() || !valid(data?.number)) return false;
      return openView(1,data.number,true);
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
