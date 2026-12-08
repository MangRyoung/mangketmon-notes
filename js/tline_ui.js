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
  function entryHtml(x) {
    const lg = x.log && logOf(x.log);
    const vis = x._vis || 'pub';
    return `<article class="tl-it t-${esc(x.type || 'ev')} ${vis === 'pub' ? '' : 'priv'}" data-tl="${esc(x.id)}" tabindex="0" ${canWrite() ? 'draggable="true" title="눌러서 고치기 · 끌어서 다른 날짜로"' : ''}>
   <div class="tl-hd"><span class="tl-type">${esc(typeName(x.type))}</span>${x.sub ? `<span class="tl-sub">${esc(x.sub)}</span>` : ''}<span class="sp"></span><span class="tl-vis ${vis === 'pub' ? 'pub' : 'priv'}" title="공개 범위">${esc(visText(vis))}</span></div>
   <h3 class="tl-t">${esc(x.title || '(제목 없음)')}</h3>
   ${x.who ? `<div class="tl-who">${whoList(x.who).map(esc).join(' · ')}</div>` : ''}
   ${x.body ? `<p class="tl-body">${esc(x.body)}</p>` : ''}
   ${x.log ? `<div class="tl-ft"><button type="button" class="btn xs" data-tllog="${esc(x.log)}">📜 ${lg ? esc(lg.title) : '이어 둔 로그'}</button></div>` : ''}</article>`;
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
    return G;
  }
  /* 월 · 연으로 볼 때의 한 줄 카드 */
  function miniHtml(x) {
    const vis = x._vis || 'pub';
    return `<article class="tl-it mini t-${esc(x.type || 'ev')} ${vis === 'pub' ? '' : 'priv'}" data-tl="${esc(x.id)}" tabindex="0" title="${esc(typeName(x.type))}${x.who ? ' · ' + esc(x.who) : ''}"><small>${esc(String(x.date || '').trim())}</small><b>${esc(x.title || '(제목 없음)')}</b>${vis === 'pub' ? '' : '<i>🔒</i>'}${x.log ? `<button type="button" class="tl-mlog" data-tllog="${esc(x.log)}" title="이어 둔 로그 보기">📜</button>` : ''}</article>`;
  }
  /* 월 · 연 칸의 이름을 누르면 한 단계 확대 */
  const labHtml = g =>
    g.day || !g.k
      ? `<b>${esc(g.label)}</b>`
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
  function lineHtml(L) {
    const G = groupsOf(L);
    return `<div class="tlx" data-tlx>${G.map((g, i) => {
      const cards = `<div class="tlx-cards">${cardsHtml(g)}</div>`;
      const gap = i ? gapOf(G[i - 1].key, g.key) : null;
      const up = i % 2 === 0;
      const day = g.day ? `data-tldrop="${esc(g.k ? g.label : '')}"` : '';
      return `<div class="tlx-slot up" ${day}>${up ? cards : ''}</div><div class="tlx-ax ${g.k ? '' : 'none'} ${gap && gap.far ? 'far' : ''}" ${day}>${gap ? `<span class="tlx-gap">${gap.far ? '⋯ ' : ''}${esc(gap.t)}${gap.far ? ' ⋯' : ''}</span>` : ''}<i></i><span class="tlx-lab">${labHtml(g)}${dayTools(g)}</span></div><div class="tlx-slot down" ${day}>${up ? '' : cards}</div>`;
    }).join('')}</div>`;
  }
  function groupsHtml(L) {
    const G = groupsOf(L);
    return G.map(
      g =>
        `<section class="tl-day ${g.k ? '' : 'none'}" ${g.day ? `data-tldrop="${esc(g.k ? g.label : '')}"` : ''}><div class="tl-date"><i></i>${labHtml(g)}${dayTools(g)}</div><div class="tl-items">${cardsHtml(g)}</div></section>`
    ).join('');
  }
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
    el.innerHTML = `<div class="toolbar"><h2>타임라인</h2><div class="seg">${seg}</div>${whoSel}<span class="sp"></span><div class="seg" title="확대 · 축소 — 묶어 볼 기간">${ZOOMS.map(([k, l]) => `<button type="button" data-tlz="${k}" class="${zoomGet()[0] === k ? 'on' : ''}">${l}</button>`).join('')}</div><div class="seg" title="배치"><button type="button" data-tllay="line" class="${lay === 'line' ? 'on' : ''}">선표</button><button type="button" data-tllay="list" class="${lay === 'list' ? 'on' : ''}">목록</button></div>${canWrite() ? '<button type="button" class="btn pri" data-tladd>+ 더하기</button>' : ''}</div>
   <p class="small dim tl-help">캠페인 안의 날짜로 세션 · 갠플 · 사건을 늘어놓아요. ${canWrite() ? '누구나 더하고 고칠 수 있어요 — 누르면 고치기.' : '자리에 앉으면 더하고 고칠 수 있어요.'}</p>
   ${L.length ? (lay === 'line' ? lineHtml(L) : `<div class="tl">${groupsHtml(L)}</div>`) : `<div class="empty">${A.length ? '거른 조건에 맞는 것이 없어요.' : '아직 비어 있어요. 「+ 더하기」로 프롤로그나 첫 세션의 날짜부터 적어 보세요.'}</div>`}`;
    bind(el);
    /* 이어 둔 로그의 제목은 로그 목록을 받아야 보인다 — 한 번 받고 다시 그린다 */
    if (logsMod() && !logRows().length && !U.asked) {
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
      if (e.target.closest('[data-tladd]')) return edit('');
      const pl = e.target.closest('[data-tlplus]');
      if (pl) return edit('', pl.dataset.tlplus);
      const dy = e.target.closest('[data-tlday]');
      if (dy) return moveDay(dy.dataset.tlday);
      const it = e.target.closest('[data-tl]');
      if (it) (canEdit(it.dataset.tl) ? edit : view)(it.dataset.tl);
    });
    bindDrag(el);
    /* 선표는 가로로 길다 — 마우스 휠(세로)을 가로 넘김으로 */
    const tx = el.querySelector('[data-tlx]');
    if (tx)
      tx.addEventListener(
        'wheel',
        e => {
          if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || tx.scrollWidth <= tx.clientWidth) return;
          e.preventDefault();
          tx.scrollLeft += e.deltaY;
        },
        { passive: false }
      );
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
  function logOptions(cur) {
    const R = logRows();
    const o = R.map(r => `<option value="${esc(r.id)}" ${r.id === cur ? 'selected' : ''}>${esc(r.title)}</option>`).join('');
    const lost = cur && !R.some(r => r.id === cur) ? `<option value="${esc(cur)}" selected>(목록에 없는 로그)</option>` : '';
    return `<option value="">잇지 않음</option>${lost}${o}`;
  }
  function editHtml(id, x, vis) {
    return `<div class="mhead"><h2>${id ? '타임라인 고치기' : '타임라인에 더하기'}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <div class="mrow"><label class="lbl">종류<select id="tlK">${TYPES.map(([k, l]) => `<option value="${k}" ${(x.type || 'main') === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
   <label class="lbl">캠페인 안 날짜<input id="tlD" type="text" value="${esc(x.date || '')}" placeholder="예: 1888.10.03 (비우면 날짜 미정)"></label>
   <label class="lbl">시간대<input id="tlS" type="text" value="${esc(x.sub || '')}" placeholder="예: 저녁"></label></div>
   <label class="lbl">제목<input id="tlT" type="text" value="${esc(x.title || '')}" placeholder="예: 1화 · 입학식"></label>
   <label class="lbl">등장인물<input id="tlW" type="text" value="${esc(x.who || '')}" placeholder="A · B"></label>
   <label class="lbl">내용<textarea id="tlB" rows="4" placeholder="무슨 일이 있었는지 짧게">${esc(x.body || '')}</textarea></label>
   <div class="mrow"><label class="lbl">이어 둘 로그<select id="tlL">${logOptions(x.log || '')}</select></label>
   <label class="lbl">공개 범위${visPick(vis)}</label></div>
   <p class="small dim" style="margin:0">로그를 고르면 빈 제목 · 등장인물은 그 로그의 것으로 채워요. 날짜가 같은 것끼리는 「순서」 숫자가 작은 것이 위예요.</p>
   <div class="row" style="margin-top:12px;gap:8px;align-items:center"><label class="lbl" style="width:90px;margin:0">순서<input id="tlO" type="number" value="${+x.order || 0}"></label><span class="sp"></span>${id ? '<button class="btn danger" id="tlDel">지우기</button>' : ''}<button class="btn pri" id="tlOk">${id ? '고치기' : '더하기'}</button></div>`;
  }
  async function edit(id, date) {
    if (!canWrite()) return;
    if (logsMod()) await logsMod().load();
    const d = id ? N().doc('tl', id) : null;
    if (id && !d) return;
    const x = d ? d.data : { type: U.type || 'main', date: date || '' };
    const md = N().openModal(editHtml(id, x, d ? d.vis : 'pub'));
    $('#tlL', md).onchange = () => {
      const r = logOf($('#tlL', md).value);
      if (!r) return;
      const m = r.meta || {};
      if (!$('#tlT', md).value.trim()) $('#tlT', md).value = r.title || '';
      if (!$('#tlW', md).value.trim() && m.players) $('#tlW', md).value = m.players;
      if (!$('#tlB', md).value.trim() && m.summary) $('#tlB', md).value = m.summary;
    };
    $('#tlOk', md).onclick = () => save(id, md, x);
    /* 빨리 적기: 새 줄은 제목 칸부터 · 한 줄 칸에서 Enter 면 저장 */
    if (!id) $(date ? '#tlT' : '#tlD', md).focus();
    md.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing && e.target.matches('input[type=text],input[type=number]')) $('#tlOk', md).click();
    });
    const del = $('#tlDel', md);
    if (del)
      del.onclick = async () => {
        if (!(await N().confirmBox(`「${x.title || '이 줄'}」을 타임라인에서 지울까요?`, '지우기'))) return;
        N().closeModal();
        await N().del('tl', id);
      };
  }
  async function save(id, md, old) {
    const n = Object.assign({}, old, {
      type: $('#tlK', md).value,
      date: $('#tlD', md).value.trim(),
      sub: $('#tlS', md).value.trim(),
      title: $('#tlT', md).value.trim(),
      who: whoList($('#tlW', md).value).join(' · '),
      body: $('#tlB', md).value.trim(),
      log: $('#tlL', md).value,
      order: +$('#tlO', md).value || 0,
      _by: N().gm() ? 'GM' : N().seatName(N().me()) || N().me() || ''
    });
    if (!n.title) return N().toast('제목을 적어 주세요');
    const vis = $('#tlV', md).value;
    N().closeModal();
    if (await N().put('tl', id || N().uid('tl_'), n, vis)) N().toast(id ? '고쳤어요' : '타임라인에 더했어요');
  }
  /* 로그 탭 카드에 「🗓 캠페인 날짜」 칩을 달 수 있게 — 로그 id → 그 로그를 이어 둔 줄 */
  const ofLog = logId => all().find(x => x.log === logId) || null;
  N().MOD.tline = { render, ofLog };
})();
