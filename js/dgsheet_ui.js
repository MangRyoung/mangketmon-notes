/* ---------- 시트 「던전」 탭 (11-28 망령 「시트 칸에 던전 탭도 만들어놔 거기 애들 데이터 보기 편하게」) ----------
   시트 탭 작은 탭 「던전」 — GM 만. 위 칩으로 노트 던전(kind 'dgs')을 고르면, 그 던전의 조우 방마다 야생 포켓몬 카드를 늘어놓는다.
   카드는 던전 한 장 요약 「⚔ 조우」 탭과 같은 것(NT_DG.encHTML) — 제작기에서 받은 던전이면 방에 이어 둔 제작기 트레이너의 시트 카드로.
   고른 던전은 이 브라우저에 기억(nt_dgsh_sel). 11-28 망령 「던전 탭에서 왜 편집은 못함?」: 카드 칸을 누르면 고치기(시트와 같은 mon_ed) · ✎ 고치기 · 소지품 단추. */
'use strict';
(() => {
  const N = () => window.NT;
  const { esc } = window.NT;
  const SEL_KEY = 'nt_dgsh_sel';
  const mkrOf = {}; /* 던전 id → 방 id · 제작기 트레이너 id 표 (한 번 받으면 이 화면을 다시 그려도 그대로) */
  let loading = '';
  /* 12-05: 사본(w)이 없어도 제작기 트레이너를 이은 방은 지금 시트로 센다 (NT_DG.encRooms) */
  const encRooms = d =>
    Object.values(NT_DG.encRooms ? NT_DG.encRooms(d, mkrOf[d && d.id] || {}) : (d && d.r) || {}).filter(
      r => r && r.w && Array.isArray(r.w.mons) && r.w.mons.length
    );
  const monCount = d => encRooms(d).reduce((a, r) => a + r.w.mons.length, 0);
  function selected(D) {
    let s = '';
    try {
      s = localStorage.getItem(SEL_KEY) || '';
    } catch (e) {}
    return D.find(d => d.id === s) || D.find(d => monCount(d)) || D[0] || null;
  }
  /* 12-01 망령 「던전쪽 안쓰는건 지우고 싶어도 왜 못 지워」: 시나리오 사건(던전 · 덧붙인 던전 · 화)에 이어진 곳을 찾는다 — 안 이은 던전만 이 탭에서 지운다 */
  function usedBy(id) {
    const out = [];
    for (const a of N().list('arcs')) {
      const inArc = a.dg === id || (a.dgx || []).includes(id);
      const ep = (a.eps || []).find(e => e && e.dg === id);
      if (inArc || ep) out.push(a.name || '(사건)');
    }
    return out;
  }
  function chips(D, cur) {
    return `<div class="dgsh-chips">${D.map(d => {
      const n = monCount(d);
      const idle = usedBy(d.id).length ? '' : ' · 안 씀';
      return `<button type="button" class="btn sm${cur && d.id === cur.id ? ' on' : ''}" data-dgsh="${esc(d.id)}" title="${esc(d.a || '')}">⛩ ${esc(d.n || '(던전)')} <small class="dim">${n ? n + '체' : '조우 없음'}${idle}</small></button>`;
    }).join('')}</div>`;
  }
  async function delDg(cur) {
    const U = usedBy(cur.id);
    if (U.length) return N().toast(`「${U.join(' · ')}」에 이어져 있어요 — 시나리오에서 먼저 떼고 지워요`);
    if (!(await N().confirmBox(`던전 「${cur.n || ''}」 를 지울까요? (웹툴에 보낸 던전은 웹툴에 그대로 남아요)`, '지우기'))) return;
    await N().del('dgs', cur.id);
    try {
      localStorage.removeItem(SEL_KEY);
    } catch (e) {}
    N().toast('던전을 지웠어요');
    N().render();
  }
  function render(el) {
    if (!N().gm()) {
      el.innerHTML = `<div class="toolbar"><h2>던전</h2></div><div class="empty">던전 포켓몬 시트는 GM만 봐요.</div>`;
      return;
    }
    const D = N()
      .list('dgs')
      .slice()
      .sort((a, b) => String(a.n || '').localeCompare(String(b.n || ''), 'ko'));
    const cur = selected(D);
    const wait = cur && !mkrOf[cur.id] && cur.src && cur.src.from === 'maker';
    el.innerHTML = `<div class="toolbar"><h2>던전</h2><span class="note">노트 던전 ${D.length}개${cur ? ` · 조우 방 ${encRooms(cur).length} · 포켓몬 ${monCount(cur)}체` : ''}</span><span class="sp"></span>${cur ? `<button class="btn sm" data-dgsh-card title="던전 한 장 요약 창 (PNG · 디스코드로 보내기)">▤ 한 장 요약</button><button class="btn sm ghost" data-dgsh-del title="시나리오 사건에 안 이은 던전만 지워요">🗑 지우기</button>` : ''}</div>
   ${D.length ? chips(D, cur) : ''}
   <div class="dgsh-wrap" data-dgsh-wrap>${
     cur
       ? (wait ? '<div class="dim small" style="padding:6px 2px">제작기 시트를 불러오는 중…</div>' : '') +
         NT_DG.encHTML(cur, true, mkrOf[cur.id] || {}, { ed: 1 })
       : '<div class="empty">노트에 던전이 없어요 — 지도 장소 · 시나리오 「던전」에서 먼저 만들어요.</div>'
   }</div>`;
    bind(el, cur);
    if (cur && !mkrOf[cur.id] && loading !== cur.id) loadMkr(cur);
  }
  /* 받는 사이 화면이 다시 그려지면(el 이 바뀜) 옛 el 은 떨어져 있다 — 지금 이 탭이 떠 있으면 앱 전체를 다시 그린다 */
  async function loadMkr(d) {
    loading = d.id;
    try {
      mkrOf[d.id] = await NT_DG.encMkr(d);
    } catch (e) {
      mkrOf[d.id] = {};
    }
    loading = '';
    if (document.querySelector('[data-dgsh-wrap]')) N().render();
  }
  function bind(el, cur) {
    el.querySelectorAll('[data-dgsh]').forEach(
      b =>
        (b.onclick = () => {
          try {
            localStorage.setItem(SEL_KEY, b.dataset.dgsh);
          } catch (e) {}
          render(el);
        })
    );
    const cb = el.querySelector('[data-dgsh-card]');
    if (cb && cur) cb.onclick = () => NT_DG.openCard(cur.id);
    const db = el.querySelector('[data-dgsh-del]');
    if (db && cur) db.onclick = () => delDg(cur);
  }
  N().MOD.dgsh = { render };
})();
