/* 받은 그림 · 받은 곡 (12-25 망령 「4판 제작기, 세션 노트에 업로더에 있는 기능들 이식하자」).
   드롭박스 업로더가 「웹툴로 보내기」로 보낸 것은 이 브라우저의 보관함(웹툴 저장소 /oremas/js/inbox.js · OM_INBOX)에 사흘 동안 남는다.
   같은 사이트라 노트에서도 그대로 꺼내 쓴다 — 보관함 코드는 웹툴 것을 불러 쓴다.
   NT_PICIN.badge(칸, give)  그림 받는 칸 모서리에 「받은 N」 — 누르면 받은 그림이 펼쳐지고, 고른 그림을 그 칸이 받던 길(give) 그대로 넘긴다 (app.js bindDrop 이 부른다)
   NT_PICIN.songs()          받은 곡 [{title, url}] (시노비 장면표의 BGM 칸)
   웹툴 보내기 창의 「세션 노트」 단추(?inbox=1)로 오면 받은 그림을 넣을 항목(인물 등)을 고르는 창을 띄운다 — 고르면 그 항목 고치기 창이 열린다. */
'use strict';
window.NT_PICIN = (() => {
  const zones = new Map(); /* 칸 → give */
  let pop = null;
  const box = () => window.OM_INBOX;
  const pics = () =>
    box()
      ? box()
          .list('image')
          .catch(() => [])
      : Promise.resolve([]);
  const songs = () =>
    box()
      ? box()
          .list('song')
          .catch(() => [])
      : Promise.resolve([]);
  const fileOf = x => new File([x.blob], x.title + '.' + (x.blob.type || 'image/png').split('/')[1], { type: x.blob.type || 'image/png' });

  function closePop() {
    if (!pop) return;
    pop.remove();
    pop = null;
    document.removeEventListener('pointerdown', onOutside, true);
    document.removeEventListener('keydown', onEsc, true);
  }
  function onEsc(e) {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    closePop();
  }
  function onOutside(e) {
    if (pop && !pop.contains(e.target)) closePop();
  }
  /* 칸 이름(얼굴 · 초상 · 스탠딩 …)과 그림 이름 꼬리(_초상 · _스탠딩 …)가 맞는 그림을 앞에 · 굵게 */
  const NAMES = [
    [/얼굴|초상|포트/, /[_ ]*(초상|토큰|포트)$/],
    [/스탠딩|큰 그림|전신/, /[_ ]*스탠딩$/]
  ];
  const zoneName = el => el.dataset.cut || ((el.querySelector('b') || {}).textContent || '').trim();
  const fits = (label, title) => NAMES.some(([zone, tail]) => zone.test(label) && tail.test(title));
  function thumb(x, give, fit) {
    const wrap = document.createElement('span');
    const b = document.createElement('button');
    const im = new Image();
    const drop = document.createElement('button');
    wrap.className = fit ? 'fit' : '';
    b.type = drop.type = 'button';
    b.title = `「${x.title}」을(를) 이 칸에 넣는다`;
    im.alt = x.title;
    im.onload = () => URL.revokeObjectURL(im.src);
    im.src = URL.createObjectURL(x.blob);
    b.append(im, Object.assign(document.createElement('small'), { textContent: x.title }));
    b.onclick = async () => {
      closePop();
      await box().remove(x.id);
      give([fileOf(x)]);
      refresh(); /* 보관함의 알림은 다른 창에만 간다 */
    };
    drop.className = 'drop';
    drop.textContent = '✕';
    drop.title = '이 그림은 보관함에서 빼기';
    drop.setAttribute('aria-label', drop.title);
    drop.onclick = async () => {
      await box().remove(x.id);
      wrap.remove();
      refresh();
      if (pop && !pop.querySelector('span')) closePop();
    };
    wrap.append(b, drop);
    return wrap;
  }
  async function openPop(btn, give) {
    closePop();
    const list = await pics();
    if (!list.length) return refresh();
    const label = zoneName(btn.parentNode);
    const rows = list.map(x => [x, fits(label, x.title)]).sort((a, b) => b[1] - a[1]);
    pop = document.createElement('div');
    pop.className = 'ntinpop';
    pop.append(
      Object.assign(document.createElement('b'), {
        textContent: `받은 그림 ${list.length} — ${label ? '「' + label + '」' : '이 칸'}에 넣을 그림을 골라요`
      }),
      ...rows.map(([x, fit]) => thumb(x, give, fit))
    );
    document.body.append(pop);
    const r = btn.getBoundingClientRect();
    pop.style.top = Math.max(8, Math.min(r.bottom + 6, innerHeight - pop.offsetHeight - 8)) + 'px';
    pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + 'px';
    document.addEventListener('pointerdown', onOutside, true);
    document.addEventListener('keydown', onEsc, true);
    pop.querySelector('button').focus();
  }

  function paint(el, give, n) {
    let b = el.querySelector(':scope > .ntin');
    if (!n) return b && b.remove();
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.className = 'ntin';
      b.title = '받은 그림 — 드롭박스 업로더 · 포트레이트 따기에서 보낸 그림을 이 칸에 넣는다';
      b.onclick = e => {
        e.preventDefault();
        e.stopPropagation();
        openPop(b, give);
      };
      el.appendChild(b);
    }
    b.textContent = '받은 ' + n;
  }
  /* 보관함이 바뀌면(넣었거나 새로 왔거나) 화면에 남아 있는 칸의 숫자를 고친다 */
  async function refresh() {
    const n = (await pics()).length;
    for (const [el, give] of zones) {
      if (el.isConnected) paint(el, give, n);
      else zones.delete(el);
    }
  }
  function badge(el, give) {
    if (!box()) return;
    zones.set(el, give);
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    /* 칸 안을 다시 그리면 단추가 사라지므로(자르기 단추와 같다) 지켜보다가 다시 붙인다 */
    new MutationObserver(() => {
      if (!el.querySelector(':scope > .ntin')) refresh();
    }).observe(el, { childList: true });
    refresh();
  }

  /* 웹툴 보내기 창의 「세션 노트」 단추(?inbox=1)로 왔을 때: 캠페인이 열리면 받은 그림을 누구에게 넣을지 묻는다.
     넣는 일은 그 항목 고치기 창의 그림 칸(「받은 N」)이 한다 — 여기서는 그 창까지 데려다준다 */
  const HELLO_WAIT_MS = 60000;
  function whoHtml(list, ents) {
    const N = window.NT;
    const row = e =>
      `<button type="button" class="ntinwho" data-who="${N.esc(e.id)}"><span class="face" style="${e.face ? `background-image:url('${N.cssu(e.face)}')` : ''}"></span><b>${N.esc(e.title || '(이름 없음)')}</b><small>${N.esc(e.type || '')}</small></button>`;
    return `<div class="mhead"><h2>받은 그림 ${list.length}장 <small class="dim" style="font-size:13px;font-family:var(--body)">누구에게 넣을까요?</small></h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <div class="ntinrow">${list.map((x, i) => `<img alt="${N.esc(x.title)}" title="${N.esc(x.title)}" data-pv="${i}">`).join('')}</div>
   <input type="search" data-nodirty id="ntinFind" placeholder="이름으로 찾기" style="width:100%;margin:10px 0">
   <div class="ntinlist">${ents.map(row).join('')}</div>
   <p class="small dim" style="margin-top:10px">고르면 고치기 창이 열려요. 얼굴 · 큰 그림 칸 모서리의 「받은 ${list.length}」을 눌러 넣어요. 시트 · 지도 같은 다른 그림 칸에서도 똑같이 넣을 수 있어요.</p>`;
  }
  function askWho(list) {
    const N = window.NT;
    const ents = N.list('ents')
      .map(d => Object.assign({ id: d.id }, N.data('ents', d.id)))
      .sort((a, b) => (b.type === '인물') - (a.type === '인물') || String(a.title || '').localeCompare(String(b.title || ''), 'ko'));
    if (!N.gm() || !ents.length || !window.NT_ENTS)
      return N.toast(`받은 그림 ${list.length}장 — 그림 칸 모서리 「받은 ${list.length}」을 눌러 넣어요`);
    const md = N.openModal(whoHtml(list, ents), '');
    md.querySelectorAll('[data-pv]').forEach(im => (im.src = URL.createObjectURL(list[+im.dataset.pv].blob)));
    md.querySelector('#ntinFind').oninput = e => {
      const q = e.target.value.trim().toLowerCase();
      md.querySelectorAll('[data-who]').forEach(b => (b.hidden = !!q && !b.textContent.toLowerCase().includes(q)));
    };
    md.querySelector('.ntinlist').onclick = e => {
      const b = e.target.closest('[data-who]');
      if (!b) return;
      N.closeModal(true);
      window.NT_ENTS.edit(b.dataset.who);
    };
  }
  async function hello() {
    if (!new URLSearchParams(location.search).has('inbox')) return;
    history.replaceState(null, '', location.pathname + location.hash);
    const list = await pics();
    if (!list.length) return setTimeout(() => window.NT && window.NT.toast('받은 그림이 없어요 (보낸 지 사흘이 지났거나 다른 브라우저예요)'), 1500);
    const until = Date.now() + HELLO_WAIT_MS;
    const tick = setInterval(() => {
      const N = window.NT;
      const ready = N && N.ST.camp && !N.ST.opening && N.ST.role;
      if (ready) askWho(list);
      else if (Date.now() > until && N) N.toast(`받은 그림 ${list.length}장 — 캠페인을 열고 그림 칸 모서리 「받은 ${list.length}」을 눌러 넣어요`);
      if (ready || Date.now() > until) clearInterval(tick);
    }, 500);
  }
  if (box()) {
    box().onChange(refresh);
    hello();
  }
  return { badge, songs };
})();
