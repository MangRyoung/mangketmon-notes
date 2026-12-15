/* ---------- D&D 4판 조우 장부 (GM · 12-16 망령 「세션 노트 4판 버전 — 제작기랑 연동되도록」) ----------
   화면 d4enc: 제작기 조우 판에서 만든 조우를 폴더째 보여 주고, 끝낸 조우를 표시하면 경험치가 쌓인다. 조우 자체는 제작기에서 고친다(카드의 「조우 판 열기」).
   · 캠페인 설정 data.d4fold = 이 캠페인이 쓰는 제작기 조우 폴더
   · sec 'd4enc' {done:{조우 id: 끝낸 때}, lv 시작 레벨} — GM 만
   · 카드의 「장소」 · 「화」는 지도와 도안에서 이은 것(js/enc_link.js)을 거꾸로 찾은 것 */
'use strict';
(() => {
  const N = () => window.NT;
  const D = () => window.NT_D4;
  const { $, esc } = window.NT;
  const M = { at: 0, list: [], folds: {}, pics: {}, loading: false, err: '' };
  const FRESH = 60000;
  const DIFF = { '쉬움': 'easy', '보통': 'std', '어려움': 'hard', '매우 위험': 'dead' };
  /* 4판 플레이어 핸드북의 레벨별 누적 경험치 (1 ~ 30레벨) */
  const LEVEL_XP = [
    0, 1000, 2250, 3750, 5500, 7500, 10000, 13000, 16500, 20500, 26000, 32000, 39000, 47000, 57000, 69000, 83000, 99000, 119000, 143000, 175000,
    210000, 255000, 310000, 375000, 450000, 550000, 675000, 825000, 1000000
  ];
  const ko = (a, b) => String(a || '').localeCompare(String(b || ''), 'ko', { numeric: true });
  const foldId = () => ((N().ST.campInfo || {}).data || {}).d4fold || '';
  const book = () => N().data('sec', 'd4enc') || {};

  async function load() {
    M.loading = true;
    try {
      const DB = N().DBS();
      const [list, folds] = await Promise.all([DB.d4Encs(), DB.makerDocs('dnd4e_encfold')]);
      M.list = list;
      M.folds = Object.fromEntries(folds.map(f => [f.id, f.data]));
      M.err = '';
    } catch (e) {
      M.err = e.message;
    }
    M.at = Date.now();
    M.loading = false;
    N().render();
  }
  function ensure() {
    if (!M.loading && Date.now() - M.at > FRESH) load();
  }
  /* 작은 그림은 보이는 조우 것만 한 번 받는다 */
  async function loadPics(L) {
    const ids = L.map(e => e.id).filter(id => !(id in M.pics));
    if (!ids.length) return;
    ids.forEach(id => (M.pics[id] = ''));
    try {
      for (const r of await N().DBS().d4EncPics(ids)) M.pics[r.id] = r.th || '';
      N().render();
    } catch (e) {
      console.warn('조우 그림', e);
    }
  }

  /* ----- 폴더 ----- */
  function pathOf(id) {
    const out = [];
    for (let f = M.folds[id], at = id, i = 0; f && i < 9; at = f.p, f = M.folds[at], i++) out.unshift([at, f.n]);
    return out;
  }
  const inside = (e, top) => !top || pathOf(e.f).some(([id]) => id === top);
  function groups() {
    const top = foldId();
    const G = {};
    for (const e of M.list.filter(x => inside(x, top))) {
      const path = pathOf(e.f);
      const from = top ? path.findIndex(([id]) => id === top) + 1 : 0;
      const name = path
        .slice(from)
        .map(x => x[1])
        .join(' › ');
      (G[name] = G[name] || []).push(e);
    }
    return Object.keys(G)
      .sort(ko)
      .map(n => [n || '폴더 밖', G[n].sort((a, b) => ko(a.n, b.n))]);
  }

  /* ----- 이은 곳 거꾸로 찾기: 조우 id → [{kind, id, n}] ----- */
  function links() {
    const out = {};
    const put = (rows, at) => (rows || []).forEach(r => (out[r.id] = out[r.id] || []).push(at));
    for (const s of N().list('spots')) put((N().data('sec', 'spot:' + s.id) || {}).enc, { v: 'map', id: s.id, n: s.name || '장소' });
    for (const m of N().list('maps')) for (const z of (N().data('sec', 'map:' + m.id) || {}).zones || []) put(z.enc, { v: 'map', n: z.n || '구역' });
    for (const a of N().list('arcs')) for (const e of a.eps || []) put(e.enc, { v: 'blue', n: e.title || '화' });
    return out;
  }

  /* ----- 경험치 ----- */
  const xpOf = e => (e.sum || {}).xp || 0;
  function progress(all) {
    const done = book().done || {};
    const won = all.filter(e => done[e.id]);
    const heads = N().list('pc').length || +(won[0] || all[0] || {}).pn || 4;
    const total = won.reduce((n, e) => n + xpOf(e), 0);
    const start = +book().lv || Math.min(...all.map(e => +e.plv || 30), 30);
    const own = LEVEL_XP[start - 1] + Math.floor(total / heads);
    const level = LEVEL_XP.filter(x => x <= own).length;
    const from = LEVEL_XP[level - 1];
    const next = LEVEL_XP[level] || from;
    return {
      won: won.length,
      heads,
      total,
      each: Math.floor(total / heads),
      start,
      level,
      left: Math.max(0, next - own),
      pct: next > from ? ((own - from) / (next - from)) * 100 : 100
    };
  }
  function xpHtml(all) {
    if (!all.length) return '';
    const p = progress(all);
    const opts = LEVEL_XP.map((_, i) => `<option ${i + 1 === p.start ? 'selected' : ''}>${i + 1}</option>`).join('');
    return `<section class="d4box d4xp"><h3>경험치</h3><div class="d4xpr"><span class="d4xlv">${p.level}<small>레벨</small></span><div class="d4xbar"><div class="d4gauge" role="img" aria-label="다음 레벨까지 ${p.left} XP"><i style="width:${p.pct}%"></i></div><p class="small">끝낸 조우 <b>${p.won}</b>개 · 모두 ${p.total.toLocaleString()} XP · ${p.heads}명이 나눠 한 사람 <b>${p.each.toLocaleString()}</b> · 다음 레벨까지 ${p.left.toLocaleString()}</p></div><label class="lbl">시작 레벨<select data-lv>${opts}</select></label></div></section>`;
  }

  /* ----- 카드 ----- */
  function foes(e) {
    const L = (e.sum || {}).ms || [];
    if (!L.length) return '<p class="dim small">제작기에서 한 번 저장하면 몬스터가 보여요.</p>';
    const line = m =>
      `<li class="k-${esc(String(m.k || '').toLowerCase())}"><b>${esc(m.n)}</b>${m.c > 1 ? ` ×${m.c}` : ''}<small>${m.prop ? '판 위의 물체' : `${m.lv}레벨 ${esc(m.r)}`}</small></li>`;
    return `<ul>${L.slice()
      .sort((a, b) => a.prop - b.prop)
      .map(line)
      .join('')}</ul>`;
  }
  function card(e, at) {
    const s = e.sum || {};
    const done = !!(book().done || {})[e.id];
    const th = M.pics[e.id];
    return `<article class="d4en ${done ? 'done' : ''}"><div class="th">${th ? `<img src="${esc(th)}" alt="" loading="lazy">` : '<span>맵 없음</span>'}${s.lab ? `<em class="df ${DIFF[s.lab]}">${s.lab}</em>` : ''}</div><div class="bd"><h4>${esc(e.n || '이름 없는 조우')}</h4><p class="small">일행 ${e.pn || 4}명 · ${e.plv || 1}레벨${s.lv ? ` · 조우 레벨 ${s.lv}` : ''}${s.xp ? ` · ${s.xp.toLocaleString()} XP` : ''}</p>${foes(e)}
   ${(at || []).length ? `<p class="at">${at.map(x => `<button type="button" class="linkbtn" data-go="${x.v}" ${x.id ? `data-spot="${esc(x.id)}"` : ''}>${x.v === 'map' ? '📍' : '📜'} ${esc(x.n)}</button>`).join('')}</p>` : ''}
   <div class="ac"><a class="btn sm pri" href="${esc(D().URL4)}?enc=${encodeURIComponent(e.id)}" target="_blank" rel="noopener">조우 판 열기</a><label class="chk"><input type="checkbox" data-done="${esc(e.id)}" ${done ? 'checked' : ''}> 끝냄</label></div></div></article>`;
  }
  function foldSelect() {
    const all = Object.keys(M.folds)
      .map(id => [
        id,
        pathOf(id)
          .map(x => x[1])
          .join(' › ')
      ])
      .sort((a, b) => ko(a[1], b[1]));
    return `<label class="d4fold">폴더 <select data-fold><option value="">전체</option>${all.map(([id, n]) => `<option value="${esc(id)}" ${id === foldId() ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  }
  function render(el) {
    ensure();
    const G = groups();
    const all = G.flatMap(x => x[1]);
    const at = links();
    const body = !M.at
      ? '<div class="empty">제작기에서 조우를 읽는 중이에요.</div>'
      : all.length
        ? G.map(
            ([n, L]) =>
              `<section class="d4eg"><h3>${esc(n)} <small>${L.length}</small></h3><div class="d4ens">${L.map(e => card(e, at[e.id])).join('')}</div></section>`
          ).join('')
        : '<div class="empty">이 폴더에는 조우가 없어요. 제작기 「몬스터 → 조우 판」에서 만들면 여기에 떠요.</div>';
    el.innerHTML = `<div class="toolbar"><h2>조우</h2><span class="note">${all.length}개 · GM만 보여요</span><span class="sp"></span>${foldSelect()}<button type="button" class="btn sm ghost" data-re title="제작기에서 다시 읽어요">↻</button></div>${M.err ? `<p class="small">조우를 읽지 못했어요: ${esc(M.err)}</p>` : ''}${xpHtml(all)}${body}`;
    wire(el);
    if (M.at) loadPics(all);
  }
  async function saveBook(change) {
    const d = N().clone(book());
    change(d);
    await N().put('sec', 'd4enc', d, 'gm');
    N().render();
  }
  function wire(el) {
    el.addEventListener('change', async e => {
      const t = e.target;
      if (t.matches('[data-fold]')) {
        await N().campPatch({ d4fold: t.value });
        N().render();
      } else if (t.matches('[data-lv]')) {
        saveBook(d => (d.lv = +t.value));
      } else if (t.dataset.done) {
        saveBook(d => {
          d.done = d.done || {};
          if (t.checked) d.done[t.dataset.done] = Date.now();
          else delete d.done[t.dataset.done];
        });
      }
    });
    $('[data-re]', el).onclick = load;
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-go]');
      if (!b) return;
      if (b.dataset.spot) NT_MAP.select(b.dataset.spot);
      N().go(b.dataset.go);
    });
  }
  N().MOD.d4enc = { render };
})();
