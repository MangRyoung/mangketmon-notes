/* ---------- 4판 제작기를 세션 노트 안에서 열기 (12-16 망령 「세션 노트에서 캐릭터 시트나 조우 판 수정도 가능한거겠지?」) ----------
   화면을 덮는 창 안에 제작기 화면 하나(&embed=1)를 띄운다. 받는 쪽은 제작기 js/app/20_from_notes.js.
   · 제작기가 저장 · 삭제하면 {d4e:'saved'|'deleted', kind, id} 를 보낸다 → 그 종류를 맡은 화면(on)이 다시 읽는다. 지우면 창도 닫는다
   · 닫을 때 제작기의 D4ENotes.unsaved() 로 저장 안 한 것을 묻는다 */
'use strict';
(() => {
  const N = () => window.NT;
  const D = () => window.NT_D4;
  const { $, esc } = window.NT;
  let win = null;
  const listeners = {};
  const on = (kind, fn) => (listeners[kind] = fn);

  /* o = {title, q 제작기 주소 뒤(?…), saved(id) 저장할 때마다}
     12-18 망령 「판 고치기는 새로운 창으로 날아가버리고 · 이 창에서 고칠 수 있어야지」 · 「포켓몬 세션 노트 제작기처럼」 · 「위화감 없는 수정창」:
     포켓몬 고치기 창(js/mon_ed.js)처럼 노트 위에 뜨는 창 하나. 제작기가 다 뜨고 노트 색(css/d4_maker_skin.css)을 입을 때까지 노트 쪽 「여는 중」으로 가린다.
     다른 탭으로 가면 닫힌다(app.js go) */
  function open(o) {
    if (win) win.remove();
    win = document.createElement('div');
    win.className = 'd4win';
    win.setAttribute('role', 'dialog');
    win.setAttribute('aria-label', o.title);
    win._o = o;
    win._touched = new Set();
    /* t: 제작기를 막 고쳤을 때 브라우저가 들고 있던 옛 화면이 뜨지 않게 10분마다 새 주소 */
    const src = D().URL4 + o.q + '&embed=1&t=' + Math.floor(Date.now() / 600000);
    win.innerHTML = `<div class="d4win-box"><header><h2>${esc(o.title)}</h2><span class="sp"></span><a class="btn sm ghost" href="${esc(D().URL4 + o.q)}" target="_blank" rel="noopener" title="제작기를 따로 열어요">새 탭 ↗</a><button type="button" class="btn sm pri" data-close>닫기</button></header><div class="d4win-b"><iframe title="${esc(o.title)}" src="${esc(src)}"></iframe><div class="d4win-wait" data-wait>시트를 여는 중…</div></div></div>`;
    document.body.appendChild(win);
    document.body.classList.add('d4win-open');
    const fr = $('iframe', win);
    fr.onload = () => skin(fr).then(() => $('[data-wait]', win) && ($('[data-wait]', win).hidden = true));
    win.addEventListener('click', e => e.target === win && close());
    $('[data-close]', win).onclick = close;
    $('[data-close]', win).focus();
  }
  /* 제작기와 노트는 같은 주소(mangryoung.github.io)라 액자 안에 노트의 덧칠 css 를 넣을 수 있다. 못 넣거나 늦으면 1.5초 뒤 그냥 보인다 */
  function skin(fr) {
    return new Promise(done => {
      setTimeout(done, 1500);
      try {
        const doc = fr.contentDocument;
        const link = doc.createElement('link');
        link.rel = 'stylesheet';
        link.href = new URL('css/d4_maker_skin.css?v=1', location.href).href;
        link.onload = link.onerror = done;
        doc.head.appendChild(link);
        doc.documentElement.classList.add('in-notes');
      } catch (e) {
        done();
      }
    });
  }
  async function unsaved() {
    try {
      const w = $('iframe', win).contentWindow;
      return w.D4ENotes ? await w.D4ENotes.unsaved() : '';
    } catch (e) {
      return '';
    }
  }
  async function close() {
    const left = await unsaved();
    if (left && !(await N().confirmBox(left + '\n그대로 닫을까요?', '닫기'))) return;
    /* 묻는 사이에 제작기가 마저 저장했으면 그 알림(메시지)은 한 박자 늦게 온다. 먼저 닫으면 카드가 옛 값으로 남는다 */
    await new Promise(r => setTimeout(r, 50));
    shut();
  }
  function shut() {
    if (!win) return;
    const kinds = win._touched;
    win.remove();
    win = null;
    document.body.classList.remove('d4win-open');
    kinds.forEach(k => listeners[k] && listeners[k]());
  }
  window.addEventListener('message', async e => {
    const m = e.data;
    if (!win || e.origin !== location.origin || !m || !['saved', 'deleted'].includes(m.d4e)) return;
    win._touched.add(m.kind);
    if (m.d4e === 'deleted') {
      if (win._o.gone && listeners[m.kind]) shut();
      return;
    }
    if (win._o.saved) win._o.saved(m.id, m.kind);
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
  window.NT_D4F = { open, on, close: () => win && close() };
})();
