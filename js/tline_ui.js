/* ---------- 시나리오 탭 「타임라인」 — 캠페인 안 날짜로 늘어놓은 연표 ----------
   12-09 망령 「시나리오 탭에 타임라인을 만들고 이걸 PL들이 볼 수 있고 수정할 수 있게 · 갠플 로그 연동도 되게 · 공개 비공개도 적어놓고」
   (PL 제안: 프롤로그 · 정식 세션의 캠페인 안 날짜를 적어 두고, 갠플을 할 때 그 갠플의 날짜를 정해 두고 싶다)
   tl 문서 (id 'tl_…' · PL 도 쓰고 지운다 — supabase/patch_2026-12-09_타임라인.sql):
     {type('main' | 'pro' | 'solo' | 'ev'), date(캠페인 안 날짜 글 — 숫자를 읽어 차례를 세운다), sub(시간대 글), title, who('A · B'), body, log(로그 탭의 로그 id), order, _by}
   공개 범위(vis): 모두(pub) · GM만(gm) · 한 사람에게만(pl:<좌석>) — PL 은 모두 / 나에게만 */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, esc } = window.NT;
  const TYPES = [
    ['main', '정식 세션'],
    ['pro', '프롤로그'],
    ['solo', '갠플'],
    ['ev', '사건']
  ];
  const typeName = k => (TYPES.find(t => t[0] === k) || TYPES[3])[1];
  const LAY_K = 'nt_tllay';
  const U = { type: '', who: '', lay: '', zoom: '' };
  /* 12-09 망령 「타임라인이니 선표로 배치하는 게 가독성이 낫지 않겠어?」: 기본은 선표(가로 선 위아래로 엇갈린 카드) — 좁은 화면은 목록이 기본, 고른 것은 이 브라우저에 */
  function layGet() {
    if (U.lay) return U.lay;
    try {
      U.lay = localStorage.getItem(LAY_K) || '';
    } catch (e) {}
    return U.lay || (innerWidth < 700 ? 'list' : 'line');
  }
  function laySet(v) {
    U.lay = v;
    try {
      localStorage.setItem(LAY_K, v);
    } catch (e) {}
  }
  const canWrite = () => N().gm() || !!N().me();
  /* 날짜 글에서 숫자를 차례로 읽는다: 「1888.10.03」 「1888년 10월 3일」 → [1888, 10, 3]. 숫자가 없으면 날짜 미정(맨 뒤) */
  const dateKey = s => (String(s || '').match(/\d+/g) || []).slice(0, 3).map(Number);
  function cmp(a, b) {
    const x = dateKey(a.date),
      y = dateKey(b.date);
    if (!x.length !== !y.length) return x.length ? -1 : 1;
    for (let i = 0; i < 3; i++) {
      const d = (x[i] ?? 0) - (y[i] ?? 0);
      if (d) return d;
    }
    return (a.order || 0) - (b.order || 0) || String(a.id).localeCompare(String(b.id));
  }
  const all = () => N().list('tl').sort(cmp);
  const whoList = s =>
    String(s || '')
      .split(/[·,/]/)
      .map(x => x.trim())
      .filter(Boolean);
  const shown = () => all().filter(x => (!U.type || (x.type || 'ev') === U.type) && (!U.who || whoList(x.who).includes(U.who)));
  const logsMod = () => N().MOD.logs;
  const logRows = () => (logsMod() && logsMod().rows ? logsMod().rows() : []);
  const logOf = id => logRows().find(r => r.id === id);
  const visText = v => (v === 'pub' || !v ? '👥 공개' : v === 'gm' ? '🔒 GM만' : '👤 ' + (N().seatName(v.slice(3)) || 'PL') + '만');
  /* 12-09 망령 「할거 해」(검토 1 · 2): 「지금」 = 캠페인 설정 tlNow(GM 이 정하는 캠페인의 현재 날짜 — 선표에 깃발 · 새 줄 기본 날짜) ·
    세션 잇기 = 줄의 sess(일정 탭 세션 id) — 줄에 「📅 1화」 칩, 일정 탭 세션 보기에 캠페인 날짜 */
  const nowDate = () => String(((N().ST.campInfo || {}).data || {}).tlNow || '').trim();
  const sessRows = () =>
    N()
      .list('plan')
      .filter(x => x.t === 'sess')
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  const sessName = d => ((d.label || '') + ' ' + (d.what || '')).trim() || '세션';
  async function setNow() {
    if (!N().gm()) return;
    const v = await N().promptBox('캠페인의 「지금」 날짜', nowDate(), '예: 1788.09.25 (비우면 표시 안 함)');
    if (v == null) return;
    await N().campPatch({ tlNow: v.trim() || null });
    N().render();
  }
  function entryHtml(x) {
    const lg = x.log && logOf(x.log);
    const ss = x.sess && N().data('plan', x.sess);
    const vis = x._vis || 'pub';
    const ft = [
      ss ? `<button type="button" class="btn xs" data-tlsess="${esc(x.sess)}" title="일정 탭의 세션 보기">📅 ${esc(sessName(ss))}</button>` : '',
      x.log ? `<button type="button" class="btn xs" data-tllog="${esc(x.log)}">📜 ${esc((lg && lg.title) || x.logT || '이어 둔 로그')}</button>` : ''
    ].join('');
    return `<article class="tl-it t-${esc(x.type || 'ev')} ${vis === 'pub' ? '' : 'priv'}" data-tl="${esc(x.id)}" tabindex="0" ${canWrite() ? `draggable="true" title="눌러서 고치기 · 끌어서 다른 날짜로${x._by ? ' · 적은 사람 ' + esc(x._by) : ''}"` : ''}>
   <div class="tl-hd"><span class="tl-type">${esc(typeName(x.type))}</span>${x.sub ? `<span class="tl-sub">${esc(x.sub)}</span>` : ''}<span class="sp"></span><span class="tl-vis ${vis === 'pub' ? 'pub' : 'priv'}" title="공개 범위">${esc(visText(vis))}</span></div>
   <h3 class="tl-t">${esc(x.title || '(제목 없음)')}</h3>
   ${x.who ? `<div class="tl-who">${whoList(x.who).map(esc).join(' · ')}</div>` : ''}
   ${x.body ? `<p class="tl-body">${esc(x.body)}</p>` : ''}
   ${ft ? `<div class="tl-ft">${ft}</div>` : ''}</article>`;
  }
  /* 12-09 망령 「기간별로 볼 수 있게 확대 축소도」: 묶는 단위 — 일(날짜 그대로) · 월 · 연. 월 · 연은 한 줄짜리 작은 카드로 줄여 보여 준다 */
  const ZOOMS = [
    ['y', '연', 1],
    ['m', '월', 2],
    ['d', '일', 3]
  ];
  const ZOOM_K = 'nt_tlzoom';
  function zoomGet() {
    if (!U.zoom)
      try {
        U.zoom = localStorage.getItem(ZOOM_K) || '';
      } catch (e) {}
    return ZOOMS.find(z => z[0] === U.zoom) || ZOOMS[2];
  }
  function zoomSet(v) {
    U.zoom = v;
    try {
      localStorage.setItem(ZOOM_K, v);
    } catch (e) {}
  }
  const pad2 = n => String(n).padStart(2, '0');
  function groupLabel(x, key, n) {
    if (!key.length) return '날짜 미정';
    if (n >= 3) return String(x.date).trim();
    return n === 1 || key.length < 2 ? key[0] + '년' : key[0] + '.' + pad2(key[1]);
  }
  function groupsOf(L) {
    const n = zoomGet()[2];
    const G = [];
    for (const x of L) {
      const key = dateKey(x.date).slice(0, n);
      const k = key.join('.');
      const last = G[G.length - 1];
      if (last && last.k === k) last.items.push(x);
      else G.push({ k, key, label: groupLabel(x, key, n), items: [x], day: n >= 3 });
    }
    return withNow(G, n);
  }
  /* 「지금」 깃발: 같은 칸이 있으면 그 칸에, 없으면 차례에 맞는 자리에 빈 칸을 끼운다 */
  function withNow(G, n) {
    const full = dateKey(nowDate());
    if (!full.length) return G;
    const key = full.slice(0, n);
    const k = key.join('.');
    const hit = G.find(g => g.k === k);
    if (hit) {
      hit.now = true;
      return G;
    }
    const before = g => {
      if (!g.key.length) return false;
      for (let i = 0; i < 3; i++) {
        const d = (g.key[i] ?? 0) - (key[i] ?? 0);
        if (d) return d < 0;
      }
      return true;
    };
    let at = 0;
    while (at < G.length && before(G[at])) at++;
    G.splice(at, 0, { k, key, label: groupLabel({ date: nowDate() }, key, n), items: [], day: n >= 3, now: true });
    return G;
  }
  /* 월 · 연으로 볼 때의 한 줄 카드 */
  function miniHtml(x) {
    const vis = x._vis || 'pub';
    return `<article class="tl-it mini t-${esc(x.type || 'ev')} ${vis === 'pub' ? '' : 'priv'}" data-tl="${esc(x.id)}" tabindex="0" title="${esc(typeName(x.type))}${x.who ? ' · ' + esc(x.who) : ''}"><small>${esc(String(x.date || '').trim())}</small><b>${esc(x.title || '(제목 없음)')}</b>${vis === 'pub' ? '' : '<i>🔒</i>'}${x.log ? `<button type="button" class="tl-mlog" data-tllog="${esc(x.log)}" title="이어 둔 로그 보기">📜</button>` : ''}</article>`;
  }
  /* 월 · 연 칸의 이름을 누르면 한 단계 확대 */
  const nowFlag = g => (g.now ? '<span class="tl-now" title="캠페인의 지금">📍 지금</span>' : '');
  const labHtml = g => nowFlag(g) + labHtml0(g);
  const labHtml0 = g =>
    g.day || !g.k
      ? `<b>${esc(g.label)}</b>${g.day && wdOf(g.label) ? `<small class="tl-wd">${wdOf(g.label)[0]}</small>` : ''}`
      : `<button type="button" class="tl-zin" data-tlzin="${zoomGet()[0] === 'y' ? 'm' : 'd'}" title="눌러서 확대"><b>${esc(g.label)}</b> <small>${g.items.length}</small></button>`;
  const cardsHtml = g => g.items.map(g.day ? entryHtml : miniHtml).join('');
  /* 앞 날짜에서 얼마나 지났나 — 연 · 월 · 일이 다 있을 때만 */
  /* 12-09 망령 「선이 너무 길어지지 않도록 너무 빈 공간은 적당히 끊게」: 칸 너비는 늘 같고, 사이가 멀면(두 달 이상) 선을 끊어 「⋯ 약 10년 뒤 ⋯」로 적는다 */
  function gapOf(a, b) {
    if (!a || !a.length || !b.length || a.length !== b.length) return null;
    if (a.length < 3) {
      const m = (b[0] - a[0]) * 12 + ((b[1] || 1) - (a[1] || 1));
      if (m < 2) return null;
      return { t: m < 24 ? `+${m}개월` : `약 ${Math.round(m / 12)}년 뒤`, far: m >= (a.length === 1 ? 36 : 6) };
    }
    const d = Math.round((Date.UTC(b[0], b[1] - 1, b[2]) - Date.UTC(a[0], a[1] - 1, a[2])) / 864e5);
    if (!(d > 0)) return null;
    return { t: d < 60 ? `+${d}일` : d < 730 ? `약 ${Math.round(d / 30)}개월 뒤` : `약 ${Math.round(d / 365)}년 뒤`, far: d >= 60 };
  }
  /* 12-09 망령 「추가 수정 편집 쉬워야 돼고」: 날짜 옆 ＋(그 날짜로 바로 더하기) · 날짜 글을 누르면 그날 줄을 한꺼번에 옮김 · 카드를 끌어 다른 날짜에 놓으면 날짜가 바뀜 */
  const dayTools = g =>
    canWrite() && g.day
      ? `<button type="button" class="tl-dbtn" data-tlday="${esc(g.k ? g.label : '')}" title="날짜 고치기 — 이날의 줄을 한꺼번에 옮겨요">✎</button><button type="button" class="tl-dbtn" data-tlplus="${esc(g.k ? g.label : '')}" title="이 날짜에 더하기">＋</button>`
      : '';
  /* 선표: 날짜마다 한 칸(위 칸 · 선 · 아래 칸) — 카드는 날짜마다 위아래로 엇갈린다 */
  /* 12-13 망령 「타임라인 너무 옆으로만 늘어지면 곤란한데 어느 선부턴 아랫줄로 내리자」: 화면 너비에 들어가는 칸 수만큼 끊어 여러 줄로 */
  const LINE_COL = () => (window.innerWidth < 600 ? 190 : 250);
  /* 줄 앞 여백(앞 날짜와의 사이 「+4일」 딱지 자리) 44px 을 빼고 센다 */
  const lineCols = el => Math.max(2, Math.floor((((el && el.clientWidth) || window.innerWidth) - 44) / LINE_COL()));
  function slotHtml(G, g, i) {
    const cards = g.items.length ? `<div class="tlx-cards">${cardsHtml(g)}</div>` : '';
    const gap = i ? gapOf(G[i - 1].key, g.key) : null;
    const up = i % 2 === 0;
    const day = g.day ? `data-tldrop="${esc(g.k ? g.label : '')}"` : '';
    return `<div class="tlx-slot up" ${day}>${up ? cards : ''}</div><div class="tlx-ax ${g.k ? '' : 'none'} ${g.now ? 'now' : ''} ${gap && gap.far ? 'far' : ''}" ${day}>${gap ? `<span class="tlx-gap">${gap.far ? '⋯ ' : ''}${esc(gap.t)}${gap.far ? ' ⋯' : ''}</span>` : ''}<i></i><span class="tlx-lab">${labHtml(g)}${dayTools(g)}</span></div><div class="tlx-slot down" ${day}>${up ? '' : cards}</div>`;
  }
  function lineHtml(L, el) {
    const G = groupsOf(L);
    const n = lineCols(el);
    const rows = [];
    for (let i = 0; i < G.length; i += n)
      rows.push(
        G.slice(i, i + n)
          .map((g, j) => slotHtml(G, g, i + j))
          .join('')
      );
    return `<div class="tlx-wrap" data-tlcols="${n}">${rows.map(r => `<div class="tlx" data-tlx style="grid-template-columns:repeat(${n},minmax(0,1fr))">${r}</div>`).join('')}</div>`;
  }
  /* 창 너비가 바뀌어 한 줄에 들어가는 칸 수가 달라지면 다시 그린다 */
  let resizeT = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      const w = document.querySelector('.tlx-wrap');
      if (w && N().ST.view === 'tline' && +w.dataset.tlcols !== lineCols(w.parentElement)) N().render();
    }, 200);
  });
  function groupsHtml(L) {
    const G = groupsOf(L);
    return G.map(
      g =>
        `<section class="tl-day ${g.k ? '' : 'none'} ${g.now ? 'now' : ''}" ${g.day ? `data-tldrop="${esc(g.k ? g.label : '')}"` : ''}><div class="tl-date"><i></i>${labHtml(g)}${dayTools(g)}</div><div class="tl-items">${cardsHtml(g)}</div></section>`
    ).join('');
  }
  const nowBtn = () =>
    N().gm()
      ? `<button type="button" class="btn sm ghost" data-tlnow title="캠페인의 현재 날짜 — 선표에 「지금」 깃발이 서고 새 줄의 기본 날짜가 돼요">📍 지금 ${esc(nowDate() || '정하기')}</button>`
      : nowDate()
        ? `<span class="small dim" title="캠페인의 현재 날짜">📍 지금 ${esc(nowDate())}</span>`
        : '';
  function render(el) {
    const A = all();
    const L = shown();
    const lay = layGet();
    const whos = [...new Set(A.flatMap(x => whoList(x.who)))].sort((a, b) => a.localeCompare(b, 'ko'));
    const seg = [['', '전체']]
      .concat(TYPES)
      .map(([k, l]) => `<button type="button" data-tlf="${k}" class="${U.type === k ? 'on' : ''}">${l}</button>`)
      .join('');
    const whoSel = whos.length
      ? `<select data-tlw title="등장인물로 거르기"><option value="">모든 인물</option>${whos.map(w => `<option ${U.who === w ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select>`
      : '';
    el.innerHTML = `<div class="toolbar"><h2>타임라인</h2><div class="seg">${seg}</div>${whoSel}<span class="sp"></span>${nowBtn()}<div class="seg" title="확대 · 축소 — 묶어 볼 기간">${ZOOMS.map(([k, l]) => `<button type="button" data-tlz="${k}" class="${zoomGet()[0] === k ? 'on' : ''}">${l}</button>`).join('')}</div><div class="seg" title="배치"><button type="button" data-tllay="line" class="${lay === 'line' ? 'on' : ''}">선표</button><button type="button" data-tllay="list" class="${lay === 'list' ? 'on' : ''}">목록</button></div>${canWrite() ? '<button type="button" class="btn pri" data-tladd>+ 더하기</button>' : ''}</div>
   <p class="small dim tl-help">캠페인 안의 날짜로 세션 · 갠플 · 사건을 늘어놓아요. ${canWrite() ? '누구나 더하고 고칠 수 있어요 — 누르면 고치기.' : '자리에 앉으면 더하고 고칠 수 있어요.'}</p>${unlinkedHtml()}
   ${L.length ? (lay === 'line' ? lineHtml(L, el) : `<div class="tl">${groupsHtml(L)}</div>`) : `<div class="empty">${A.length ? '거른 조건에 맞는 것이 없어요.' : '아직 비어 있어요. 「+ 더하기」로 프롤로그나 첫 세션의 날짜부터 적어 보세요.'}</div>`}`;
    bind(el);
    /* 12-09 사용량: 로그 목록(보관소 조회)은 타임라인을 볼 때마다 받지 않는다 — 줄에 적어 둔 로그 제목(logT)을 쓰고,
      logT 가 없는 옛 줄이 있을 때만 한 번 받는다. 고치기 창 · 「로그에서 더하기」를 누르면 그때 받는다 */
    if (logsMod() && !logRows().length && !U.asked && A.some(x => x.log && !x.logT)) {
      U.asked = 1;
      logsMod()
        .load()
        .then(() => N().ST.view === 'tline' && logRows().length && N().render());
    }
  }
  function bind(el) {
    el.addEventListener('click', e => {
      const lg = e.target.closest('[data-tllog]');
      if (lg) return openLog(lg.dataset.tllog);
      const f = e.target.closest('[data-tlf]');
      if (f) {
        U.type = f.dataset.tlf;
        return N().render();
      }
      const zm = e.target.closest('[data-tlz]');
      if (zm) {
        zoomSet(zm.dataset.tlz);
        return N().render();
      }
      const lb = e.target.closest('[data-tlzin]');
      if (lb) {
        zoomSet(lb.dataset.tlzin);
        return N().render();
      }
      const ly = e.target.closest('[data-tllay]');
      if (ly) {
        laySet(ly.dataset.tllay);
        return N().render();
      }
      if (e.target.closest('[data-tladd]')) return edit('', { date: nowDate() });
      if (e.target.closest('[data-tlnow]')) return setNow();
      if (e.target.closest('[data-tlfind]')) return findLogs();
      const se = e.target.closest('[data-tlsess]');
      if (se) return window.NT_FAV && NT_FAV.go({ kind: 'sess', id: se.dataset.tlsess });
      const pl = e.target.closest('[data-tlplus]');
      if (pl) return edit('', { date: pl.dataset.tlplus });
      const fl = e.target.closest('[data-tlfrom]');
      if (fl) return fromLog(fl.dataset.tlfrom);
      const dy = e.target.closest('[data-tlday]');
      if (dy) return moveDay(dy.dataset.tlday);
      const it = e.target.closest('[data-tl]');
      if (it) (canEdit(it.dataset.tl) ? edit : view)(it.dataset.tl);
    });
    bindDrag(el);
    el.addEventListener('change', e => {
      if (!e.target.matches('[data-tlw]')) return;
      U.who = e.target.value;
      N().render();
    });
  }
  /* 카드를 끌어 다른 날짜 칸(선표의 칸 · 목록의 날짜 묶음)에 놓으면 그 날짜로 */
  function bindDrag(el) {
    if (!canWrite()) return;
    let id = '';
    const clear = () => el.querySelectorAll('.tl-over').forEach(x => x.classList.remove('tl-over'));
    el.addEventListener('dragstart', e => {
      const it = e.target.closest('[data-tl]');
      if (!it) return;
      id = it.dataset.tl;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', id);
    });
    el.addEventListener('dragover', e => {
      const d = id && e.target.closest('[data-tldrop]');
      if (!d) return;
      e.preventDefault();
      clear();
      el.querySelectorAll('[data-tldrop]').forEach(x => x.dataset.tldrop === d.dataset.tldrop && x.classList.add('tl-over'));
    });
    el.addEventListener('dragend', () => {
      id = '';
      clear();
    });
    el.addEventListener('drop', async e => {
      const d = id && e.target.closest('[data-tldrop]');
      if (!d) return;
      e.preventDefault();
      const to = d.dataset.tldrop;
      const moved = id;
      id = '';
      const cur = N().data('tl', moved);
      if (!cur || dateKey(cur.date).join('.') === dateKey(to).join('.')) return clear();
      if (await N().patch('tl', moved, x => void (x.date = to))) N().toast(`「${cur.title || ''}」 → ${to || '날짜 미정'}`);
    });
  }
  /* 날짜 글 고치기 — 그날의 (내 눈에 보이는) 줄을 한꺼번에 옮긴다 */
  async function moveDay(from) {
    const k = dateKey(from).join('.');
    const L = all().filter(x => dateKey(x.date).join('.') === k);
    const to = await N().promptBox(`날짜 고치기 — ${L.length}줄을 한꺼번에`, from, '예: 1788.09.03 (비우면 날짜 미정)');
    if (to == null || to.trim() === from) return;
    for (const x of L) await N().patch('tl', x.id, d => void (d.date = to.trim()));
    N().toast(`${L.length}줄을 ${to.trim() || '날짜 미정'}(으)로 옮겼어요`);
  }
  /* PL 은 제 눈에 보이는 것을 고친다(서버도 같다) · 구경은 보기만 */
  const canEdit = id => canWrite() && !!N().doc('tl', id);
  async function openLog(id) {
    const M = logsMod();
    if (!M) return;
    await M.load();
    if (!logOf(id)) return N().toast('이어 둔 로그를 찾지 못했어요 (지워졌거나 숨겨진 로그)');
    M.openRow(id);
  }
  function view(id) {
    const x = N().data('tl', id);
    if (!x) return;
    N().openModal(
      `<div class="mhead"><h2>${esc(x.title || '타임라인')}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <div class="small dim" style="margin-bottom:8px">${esc(typeName(x.type))}${x.date ? ' · ' + esc(x.date) : ''}${x.sub ? ' ' + esc(x.sub) : ''}${x.who ? ' · ' + esc(x.who) : ''}</div>
   ${x.body ? `<div class="card" style="white-space:pre-wrap">${esc(x.body)}</div>` : ''}`
    );
  }
  /* 공개 범위 고르기 — GM 은 모두 · GM만 · PL 한 명, PL 은 모두 · 나에게만 (GM 이 정해 둔 다른 값은 그대로 둘 수 있다) */
  function visPick(cur) {
    if (N().gm()) return N().visSelect(cur, 'tlV');
    const mine = 'pl:' + N().me();
    const o = [
      ['pub', '👥 공개'],
      [mine, '👤 나에게만 (비공개)']
    ];
    if (!o.some(v => v[0] === cur)) o.push([cur, visText(cur)]);
    return `<select class="vissel" id="tlV" title="공개 범위">${o.map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  }
  /* ----- 더하기 · 고치기 창 -----
    12-09 망령 「추가 편집 수정 ui 도 잘 개선하고」: 종류는 눌러 고르는 칩 · 날짜는 ◀ ▶ 로 하루씩(요일 표시) · 시간대 추천 · 등장인물은 눌러 넣는 칩(PC · 자주 나온 이름) ·
    로그는 아직 안 이은 것부터 · 「저장하고 하나 더」(같은 날짜로 이어 적기) · 「복제」 */
  const SUBS = ['새벽', '아침', '낮', '오후', '방과 후', '저녁', '밤', '심야'];
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const realDay = k => k.length === 3 && k[0] >= 100 && k[1] >= 1 && k[1] <= 12 && k[2] >= 1 && k[2] <= 31;
  const wdOf = s => {
    const k = dateKey(s);
    return realDay(k) ? WD[new Date(Date.UTC(k[0], k[1] - 1, k[2])).getUTCDay()] + '요일' : '';
  };
  /* 날짜 글을 n 일 옮긴다 — 연 · 월 · 일이 다 읽힐 때만 (「1788.09.03」 꼴로 다시 적는다) */
  function shiftDate(s, n) {
    const k = dateKey(s);
    if (!realDay(k)) return s;
    const d = new Date(Date.UTC(k[0], k[1] - 1, k[2] + n));
    return `${d.getUTCFullYear()}.${pad2(d.getUTCMonth() + 1)}.${pad2(d.getUTCDate())}`;
  }
  /* 등장인물 추천: PC(좌석) 먼저, 그다음 타임라인 · 로그에 자주 나온 이름 */
  function whoSuggest() {
    const pcs = (N().ST.seats || []).map(x => N().seatName(x.seat)).filter(Boolean);
    const cnt = new Map();
    const add = w => whoList(w).forEach(n => cnt.set(n, (cnt.get(n) || 0) + 1));
    all().forEach(x => add(x.who));
    logRows().forEach(r => add((r.meta || {}).players));
    const used = [...cnt.entries()].sort((x, y) => y[1] - x[1]).map(x => x[0]);
    const npcs = N()
      .list('npc')
      .map(x => x.name)
      .filter(Boolean);
    return [...new Set(pcs.concat(used, npcs))].slice(0, 30);
  }
  function logOptions(cur) {
    const R = logRows();
    const linked = new Set(
      all()
        .map(x => x.log)
        .filter(Boolean)
    );
    const opt = r => `<option value="${esc(r.id)}" ${r.id === cur ? 'selected' : ''}>${esc(r.title)}</option>`;
    const free = R.filter(r => !linked.has(r.id) || r.id === cur);
    const rest = R.filter(r => linked.has(r.id) && r.id !== cur);
    const lost = cur && !R.some(r => r.id === cur) ? `<option value="${esc(cur)}" selected>(목록에 없는 로그)</option>` : '';
    return `<option value="">잇지 않음</option>${lost}${free.length ? `<optgroup label="아직 안 이은 로그">${free.map(opt).join('')}</optgroup>` : ''}${rest.length ? `<optgroup label="이미 다른 줄에 이은 로그">${rest.map(opt).join('')}</optgroup>` : ''}`;
  }
  function editHtml(id, x, vis) {
    const cur = whoList(x.who);
    const type = x.type || 'main';
    return `<div class="mhead"><h2>${id ? '타임라인 고치기' : '타임라인에 더하기'}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <div class="tle">
   <div class="tle-types" id="tlK" data-v="${esc(type)}">${TYPES.map(([k, l]) => `<button type="button" class="tle-type t-${k} ${type === k ? 'on' : ''}" data-tlk="${k}">${l}</button>`).join('')}</div>
   <div class="tle-row"><label class="lbl tle-date">캠페인 안 날짜<span class="tle-dwrap"><button type="button" class="btn sm ghost" data-tlshift="-1" title="하루 앞으로">◀</button><input id="tlD" type="text" value="${esc(x.date || '')}" placeholder="예: 1788.09.03 (비우면 날짜 미정)"><button type="button" class="btn sm ghost" data-tlshift="1" title="하루 뒤로">▶</button><output id="tlWd">${esc(wdOf(x.date))}</output></span></label>
   <label class="lbl tle-sub">시간대<input id="tlS" type="text" list="tlSubs" value="${esc(x.sub || '')}" placeholder="예: 저녁"><datalist id="tlSubs">${SUBS.map(v => `<option value="${v}">`).join('')}</datalist></label></div>
   <label class="lbl">제목<input id="tlT" type="text" value="${esc(x.title || '')}" placeholder="예: 1화 · 입학식"></label>
   <label class="lbl">등장인물<input id="tlW" type="text" value="${esc(x.who || '')}" placeholder="A · B — 아래 이름을 눌러 넣어요"></label>
   <div class="tle-chips" id="tlWs">${whoSuggest()
     .map(n => `<button type="button" class="tle-chip ${cur.includes(n) ? 'on' : ''}" data-tlwho="${esc(n)}">${esc(n)}</button>`)
     .join('')}</div>
   <label class="lbl">내용<textarea id="tlB" rows="4" placeholder="무슨 일이 있었는지 짧게">${esc(x.body || '')}</textarea></label>
   <div class="tle-row"><label class="lbl">이어 둘 로그<select id="tlL">${logOptions(x.log || '')}</select></label>
   <label class="lbl">일정 탭 세션<select id="tlSs"><option value="">잇지 않음</option>${sessRows()
     .map(d => `<option value="${esc(d.id)}" ${d.id === x.sess ? 'selected' : ''}>${esc(sessName(d))}</option>`)
     .join('')}</select></label>
   <label class="lbl">공개 범위${visPick(vis)}</label>
   <label class="lbl tle-ord" title="같은 날 안에서의 차례 — 작은 숫자가 먼저">같은 날 순서<input id="tlO" type="number" value="${+x.order || 0}"></label></div>
   <p class="small dim" style="margin:0">로그를 고르면 빈 제목 · 등장인물 · 내용을 그 로그의 것으로 채워요. Enter 로 바로 저장.</p>
   <div class="row tle-ft">${id ? '<button class="btn danger" id="tlDel">지우기</button><button class="btn ghost" id="tlDup" title="같은 내용으로 새 줄을 하나 더">복제</button>' : ''}<span class="sp"></span>${id ? '' : '<button class="btn" id="tlMore" title="저장하고 같은 날짜로 바로 다음 줄을 적어요">저장하고 하나 더</button>'}<button class="btn pri" id="tlOk">${id ? '고치기' : '더하기'}</button></div></div>`;
  }
  /* 창 안의 칩 · 날짜 단추 · 로그 채우기 */
  function bindEdit(md) {
    const D = $('#tlD', md);
    const W = $('#tlW', md);
    const wd = () => ($('#tlWd', md).textContent = wdOf(D.value));
    const chips = () => {
      const cur = whoList(W.value);
      md.querySelectorAll('[data-tlwho]').forEach(b => b.classList.toggle('on', cur.includes(b.dataset.tlwho)));
    };
    D.addEventListener('input', wd);
    W.addEventListener('input', chips);
    md.addEventListener('click', e => {
      const k = e.target.closest('[data-tlk]');
      if (k) {
        $('#tlK', md).dataset.v = k.dataset.tlk;
        md.querySelectorAll('[data-tlk]').forEach(b => b.classList.toggle('on', b === k));
      }
      const sh = e.target.closest('[data-tlshift]');
      if (sh) {
        D.value = shiftDate(D.value, +sh.dataset.tlshift);
        wd();
      }
      const w = e.target.closest('[data-tlwho]');
      if (w) {
        const cur = whoList(W.value);
        const n = w.dataset.tlwho;
        W.value = (cur.includes(n) ? cur.filter(v => v !== n) : cur.concat(n)).join(' · ');
        chips();
      }
    });
    $('#tlL', md).onchange = () => {
      const r = logOf($('#tlL', md).value);
      if (!r) return;
      const m = r.meta || {};
      if (!$('#tlT', md).value.trim()) $('#tlT', md).value = r.title || '';
      if (!W.value.trim() && m.players) W.value = m.players;
      if (!$('#tlB', md).value.trim() && m.summary) $('#tlB', md).value = m.summary;
      chips();
    };
    $('#tlSs', md).onchange = () => {
      const d = N().data('plan', $('#tlSs', md).value);
      if (d && !$('#tlT', md).value.trim()) $('#tlT', md).value = sessName(d);
    };
    md.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing && e.target.matches('input[type=text],input[type=number]')) $('#tlOk', md).click();
    });
  }
  /* seed: 새 줄의 처음 값({date, type, title, who, body, log}) — 날짜 옆 ＋ · 복제 · 로그에서 만들기 · 「하나 더」 */
  async function edit(id, seed) {
    if (!canWrite()) return;
    if (logsMod()) await logsMod().load();
    const d = id ? N().doc('tl', id) : null;
    if (id && !d) return;
    const x = d ? d.data : Object.assign({ type: U.type || 'main' }, seed || {});
    const md = N().openModal(editHtml(id, x, d ? d.vis : (seed && seed.vis) || 'pub'));
    bindEdit(md);
    $('#tlOk', md).onclick = () => save(id, md, d ? x : {});
    if (!id) {
      $('#tlMore', md).onclick = () => save(id, md, {}, true);
      $(x.date ? '#tlT' : '#tlD', md).focus();
      return;
    }
    $('#tlDup', md).onclick = () => edit('', Object.assign({}, x, { log: '', sess: '', vis: d.vis }));
    $('#tlDel', md).onclick = async () => {
      if (!(await N().confirmBox(`「${x.title || '이 줄'}」을 타임라인에서 지울까요?`, '지우기'))) return;
      N().closeModal();
      if ((await N().del('tl', id)) && N().toastUndo) N().toastUndo('타임라인에서 지웠어요');
    };
  }
  async function save(id, md, old, more) {
    const n = Object.assign({}, old, {
      type: $('#tlK', md).dataset.v,
      date: $('#tlD', md).value.trim(),
      sub: $('#tlS', md).value.trim(),
      title: $('#tlT', md).value.trim(),
      who: whoList($('#tlW', md).value).join(' · '),
      body: $('#tlB', md).value.trim(),
      log: $('#tlL', md).value,
      logT: (logOf($('#tlL', md).value) || {}).title || '',
      sess: $('#tlSs', md).value,
      order: +$('#tlO', md).value || 0,
      _by: N().gm() ? 'GM' : N().seatName(N().me()) || N().me() || ''
    });
    if (!n.title) return N().toast('제목을 적어 주세요');
    const vis = $('#tlV', md).value;
    N().closeModal();
    if (!(await N().put('tl', id || N().uid('tl_'), n, vis))) return;
    N().toast(id ? '고쳤어요' : '타임라인에 더했어요');
    if (more) edit('', { date: n.date, type: n.type, vis, order: n.order + 1 });
  }
  /* 아직 타임라인에 없는 로그 — 누르면 그 로그로 새 줄을 채워 연다 (날짜만 적으면 끝) */
  function unlinkedHtml() {
    if (!canWrite()) return '';
    const linked = new Set(
      all()
        .map(x => x.log)
        .filter(Boolean)
    );
    if (!logRows().length)
      return U.asked ? '' : '<div class="tl-unl"><button type="button" class="tle-chip" data-tlfind>📜 아직 타임라인에 없는 로그 찾기</button></div>';
    const R = logRows().filter(r => !linked.has(r.id));
    if (!R.length) return '';
    return `<div class="tl-unl"><span>📜 아직 타임라인에 없는 로그 ${R.length}개 — 눌러서 더하기</span>${R.slice(0, 8)
      .map(
        r =>
          `<button type="button" class="tle-chip" data-tlfrom="${esc(r.id)}">＋ ${esc(r.title)}${(r.meta || {}).cdate ? ` <small>${esc(r.meta.cdate)}</small>` : ''}</button>`
      )
      .join('')}${R.length > 8 ? `<small class="dim">외 ${R.length - 8}개</small>` : ''}</div>`;
  }
  async function findLogs() {
    U.asked = 1;
    if (logsMod()) await logsMod().load();
    N().render();
    if (!logRows().length) N().toast('보관소에 로그가 없어요');
  }
  function fromLog(id) {
    const r = logOf(id);
    if (!r) return;
    const m = r.meta || {};
    edit('', {
      type: /프롤로그/.test(r.title) ? 'pro' : 'solo',
      log: id,
      date: m.cdate || '',
      title: r.title,
      who: m.players || '',
      body: m.summary || ''
    });
  }
  /* 로그 탭 카드에 「🗓 캠페인 날짜」 칩을 달 수 있게 — 로그 id → 그 로그를 이어 둔 줄 */
  const ofLog = logId => all().find(x => x.log === logId) || null;
  const ofSess = sid => all().filter(x => x.sess === sid);
  N().MOD.tline = { render, ofLog, ofSess };
})();
