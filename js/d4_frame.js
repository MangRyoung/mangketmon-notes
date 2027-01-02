/* ---------- 4판 제작기를 세션 노트 안에서 열기 (12-16 망령 「세션 노트에서 캐릭터 시트나 조우 판 수정도 가능한거겠지?」) ----------
   화면을 덮는 창 안에 제작기 화면 하나(&embed=1)를 띄운다. 받는 쪽은 제작기 js/app/20_from_notes.js.
   · 제작기가 저장 · 삭제하면 {d4e:'saved'|'deleted', kind, id} 를 보낸다 → 그 종류를 맡은 화면(on)이 다시 읽는다. 지우면 창도 닫는다
   · 닫을 때 제작기의 D4ENotes.unsaved() 로 저장 안 한 것을 묻는다 */
'use strict';
(() => {
  const N = () => window.NT;
  const D = () => window.NT_D4;
  const { $ } = window.NT;
  let box = null; /* 창 틀 — 한 번 만들고 숨겼다 보였다 한다(액자를 옮기거나 지우면 제작기를 처음부터 다시 부른다) */
  let win = null; /* 지금 열린 일 {o, touched} — 닫혀 있으면 null */
  const W = { ready: false, direct: false, want: '', slow: 0 };
  const listeners = {};
  const on = (kind, fn) => (listeners[kind] = fn);
  const frameEl = () => $('iframe', box);
  /* t: 제작기를 막 고쳤을 때 브라우저가 들고 있던 옛 화면이 뜨지 않게 10분마다 새 주소 */
  const srcOf = q => D().URL4 + q + '&embed=1&t=' + Math.floor(Date.now() / 600000);

  /* 12-18 망령 「판 고치기는 새로운 창으로 날아가버리고 · 이 창에서 고칠 수 있어야지」 · 「포켓몬 세션 노트 제작기처럼」 · 「위화감 없는 수정창」:
     포켓몬 고치기 창(js/mon_ed.js)처럼 노트 위에 뜨는 창 하나. 제작기는 노트 색(css/d4_maker_skin.css)을 입혀 띄운다. 다른 탭으로 가면 닫힌다(app.js go).
     12-18 「제작기를 불러오면서 로딩이 생겨버리잖아」: 4판 탭에 들어오면 warm() 으로 제작기를 숨긴 채 한 번 띄워 두고(?warm=1),
     열 때는 {d4n:'open', q} 만 보낸다 — 제작기가 새로 부르지 않고 그 화면을 펴고 {d4e:'opened'} 로 답한다 */
  function build() {
    if (box) return;
    box = document.createElement('div');
    box.className = 'd4win';
    box.hidden = true;
    box.setAttribute('role', 'dialog');
    box.innerHTML = `<div class="d4win-box"><header><h2 data-title></h2><span class="sp"></span><a class="btn sm ghost" data-tab target="_blank" rel="noopener" title="제작기를 따로 열어요">새 탭 ↗</a><button type="button" class="btn sm pri" data-close>닫기</button></header><div class="d4win-b"><iframe title="4판 제작기"></iframe><div class="d4win-wait" data-wait>시트를 여는 중…</div></div></div>`;
    document.body.appendChild(box);
    frameEl().onload = () => skin(frameEl());
    box.addEventListener('click', e => e.target === box && close());
    $('[data-close]', box).onclick = close;
    load('?warm=1');
  }
  function load(q) {
    W.ready = false;
    W.direct = q !== '?warm=1';
    frameEl().src = srcOf(q);
  }
  /* 01-02 망령 「4판 테마는 없애고 테마는 다섯으로」: 제작기 창도 지금 고른 노트 테마의 색을 따른다. 액자 칸에는 늘 「화면에 보일 색」이 들어 있다
     (밝은 테마는 액자를 한 번 더 뒤집는다 — css/d4.css · css/themes.css). 칼데아에는 따로 없는 값은 뒤의 것으로 */
  const INKS = ['bg', 'panel', 'panel2', 'line', 'line2', 'fg', 'fg2', 'mute', 'red', 'yel', 'yel2', 'ok'];
  const KIT = {
    'acc-ink': ['--t-accInk', '#04121f'],
    'acc-text': ['--t-accText', '#5fd2ff'],
    field: ['--t-field', '#08111f'],
    r: ['--t-r', '2px'],
    head: ['--t-head', "'IBM Plex Sans KR'"]
  };
  function paint(fr) {
    try {
      const html = fr.contentDocument.documentElement;
      const now = getComputedStyle(fr);
      const val = name => now.getPropertyValue(name).trim();
      for (const name of INKS) html.style.setProperty('--nt-' + name, val('--' + name));
      for (const [name, [from, spare]] of Object.entries(KIT)) html.style.setProperty('--nt-' + name, val(from) || spare);
      html.classList.toggle('nt-dark', !document.documentElement.hasAttribute('data-lt'));
    } catch (e) {}
  }
  /* 제작기와 노트는 같은 주소(mangryoung.github.io)라 액자 안에 노트의 덧칠 css 를 넣을 수 있다 */
  function skin(fr) {
    try {
      const doc = fr.contentDocument;
      const link = doc.createElement('link');
      link.rel = 'stylesheet';
      link.href = new URL('css/d4_maker_skin.css?v=5', location.href).href;
      doc.head.appendChild(link);
      doc.documentElement.classList.add('in-notes');
      paint(fr);
    } catch (e) {}
  }

  /* o = {title, q 제작기 주소 뒤(?…), saved(id, 종류, 여러 개를 한 번에 넣었으면 개수) 저장할 때마다, gone 지우면 닫기} */
  function open(o) {
    build();
    win = { o, touched: new Set() };
    $('[data-title]', box).textContent = o.title;
    $('[data-tab]', box).href = D().URL4 + o.q;
    box.setAttribute('aria-label', o.title);
    $('[data-wait]', box).hidden = false;
    box.hidden = false;
    paint(frameEl());
    document.body.classList.add('d4win-open');
    $('[data-close]', box).focus();
    if (W.direct) load('?warm=1');
    W.want = o.q;
    if (W.ready) send();
    /* 제작기가 예전 판이거나 데이터를 못 읽어 「ready」 가 오지 않으면, 예전처럼 그 주소로 바로 연다 */
    clearTimeout(W.slow);
    W.slow = setTimeout(() => W.want && load(W.want), 15000);
  }
  function send() {
    frameEl().contentWindow.postMessage({ d4n: 'open', q: W.want }, location.origin);
  }
  function shown() {
    W.want = '';
    clearTimeout(W.slow);
    $('[data-wait]', box).hidden = true;
  }
  /* 미리 띄운 제작기의 「다 읽었어요」 · 「폈어요」. 예전처럼 주소로 바로 연 창은 「다 읽었어요」 에서 바로 보인다 */
  function fromFrame(m) {
    if (m.d4e === 'ready' && !W.direct) {
      W.ready = true;
      if (W.want) send();
    } else if (m.d4e === 'ready' || (m.d4e === 'opened' && m.q === W.want)) shown();
  }

  async function unsaved() {
    try {
      const w = frameEl().contentWindow;
      return w.D4ENotes ? await w.D4ENotes.unsaved() : '';
    } catch (e) {
      return '';
    }
  }
  async function close() {
    if (!win) return;
    const left = await unsaved();
    if (left && !(await N().confirmBox(left + '\n그대로 닫을까요?', '닫기'))) return;
    /* 묻는 사이에 제작기가 마저 저장했으면 그 알림(메시지)은 한 박자 늦게 온다. 먼저 닫으면 카드가 옛 값으로 남는다 */
    await new Promise(r => setTimeout(r, 50));
    shut();
  }
  function shut() {
    if (!win) return;
    const kinds = win.touched;
    box.hidden = true;
    win = null;
    W.want = '';
    clearTimeout(W.slow);
    document.body.classList.remove('d4win-open');
    kinds.forEach(k => listeners[k] && listeners[k]());
  }
  window.addEventListener('message', e => {
    const m = e.data;
    if (!box || e.origin !== location.origin || !m || e.source !== frameEl().contentWindow) return;
    if (m.d4e === 'ready' || m.d4e === 'opened') return fromFrame(m);
    if (!win || !['saved', 'deleted'].includes(m.d4e)) return;
    win.touched.add(m.kind);
    if (m.d4e === 'deleted') {
      if (win.o.gone && listeners[m.kind]) shut();
      return;
    }
    if (win.o.saved) win.o.saved(m.id, m.kind, m.n);
  });
  document.addEventListener(
    'keydown',
    e => {
      if (!win || $('.modalbg')) return;
      if (e.key === 'Escape') close();
      /* 창이 떠 있는 동안 노트의 단축키(1 ~ 8 · F …)가 뒤에서 돌지 않게 */
      e.stopImmediatePropagation();
    },
    true
  );
  /* 12-19 망령 「물론 제작기 창으로 보내버리면 안되는거 알지?」: 창은 띄우지 않고 숨겨 둔 제작기에게 일만 시킨다(같은 주소라 그 창의 D4ENotes 를 바로 부른다).
     아르마 끼고 빼기 · 고치는 칸(js/d4_arma.js). 제작기가 룰 데이터를 다 읽을 때까지 기다린다 */
  async function api() {
    build();
    for (let i = 0; i < 160; i++) {
      try {
        const w = frameEl().contentWindow;
        if (w.D4ENotes && w.D4ENotes.arma && w.D4EApp && w.D4EApp.db && w.D4EApp.db()) return w.D4ENotes;
      } catch (e) {}
      await new Promise(r => setTimeout(r, 250));
    }
    throw new Error('제작기를 읽지 못했어요. 잠시 뒤에 다시 해 주세요.');
  }
  window.NT_D4F = { open, on, warm: build, close, api };
})();
