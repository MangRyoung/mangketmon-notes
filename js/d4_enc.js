/* ---------- D&D 4판 조우 장부 (GM · 12-16 망령 「세션 노트 4판 버전 — 제작기랑 연동되도록」) ----------
   화면 d4enc: 제작기 조우 판에서 만든 조우를 폴더째 보여 주고, 끝낸 조우를 표시하면 경험치가 쌓인다.
   · 12-16 망령 「조우 추가 수정 편집 삭제 이동 등도 가능한거겠지?」: 만들기 · 판 고치기는 노트 안의 제작기 창(js/d4_frame.js)에서,
     이름 · 복사 · 폴더 옮기기(카드를 끌어도 된다) · 삭제 · 폴더 만들기/이름/삭제는 여기서 제작기 문서(dnd4e_enc · dnd4e_encfold)에 바로 쓴다
   · 카드를 누르면 조우 창(js/d4_encview.js)
   · 캠페인 설정 data.d4fold = 이 캠페인이 쓰는 제작기 조우 폴더
   · sec 'd4enc' {done:{조우 id: 끝낸 때}, lv 시작 레벨} — GM 만
   · 카드의 「장소」 · 「화」는 지도와 도안에서 이은 것(js/enc_link.js)을 거꾸로 찾은 것 */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, $$, esc } = window.NT;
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
  const kids = p =>
    Object.keys(M.folds)
      .filter(id => (M.folds[id].p || '') === p)
      .sort((x, y) => ko(M.folds[x].n, M.folds[y].n));
  /* 12-30 망령 「거기도 권한 따라 안보이게 해」: 제작기 폴더의 「볼 사람」에 없으면 DB 가 폴더도 조우도 주지 않는다 → 빈 화면 대신 까닭을 적는다 */
  const lockedOut = () => !!M.at && !M.err && !!foldId() && !M.folds[foldId()];
  const LOCKED =
    '<div class="empty">이 캠페인의 조우 폴더가 보이지 않아요. 제작기에서 「볼 사람」에 들어 있는 GM 계정으로 로그인했는지 확인해 주세요. 폴더가 지워졌을 때도 이렇게 나와요.</div>';
  /* 보여 줄 묶음 [{id 폴더, name, list}] — 캠페인 폴더부터 아래로, 빈 폴더도 나온다 */
  function groups() {
    if (lockedOut()) return [];
    const top = M.folds[foldId()] ? foldId() : '';
    const here = id => M.list.filter(e => (M.folds[e.f] ? e.f : '') === id).sort((x, y) => ko(x.n, y.n));
    const out = [];
    const walk = (id, names) => {
      out.push({ id, name: names.join(' › '), list: here(id) });
      if (names.length < 9) kids(id).forEach(k => walk(k, [...names, M.folds[k].n]));
    };
    walk(top, []);
    return out.filter(g => g.name || g.list.length);
  }
  const campEncs = () => groups().flatMap(g => g.list);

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
  const isDone = id => !!(book().done || {})[id];
  const sumLine = e => {
    const s = e.sum || {};
    return `일행 ${e.pn || 4}명 · ${e.plv || 1}레벨${s.lv ? ` · 조우 레벨 ${s.lv}` : ''}${s.xp ? ` · ${s.xp.toLocaleString()} XP` : ''}`;
  };
  const diffTag = e => ((e.sum || {}).lab ? `<em class="df ${DIFF[e.sum.lab]}">${e.sum.lab}</em>` : '');
  const atHtml = at =>
    (at || []).length
      ? `<p class="at">${at.map(x => `<button type="button" class="linkbtn" data-go="${x.v}" ${x.id ? `data-spot="${esc(x.id)}"` : ''}>${x.v === 'map' ? '📍' : '📜'} ${esc(x.n)}</button>`).join('')}</p>`
      : '';
  function card(e, at) {
    const id = esc(e.id);
    const th = M.pics[e.id];
    return `<article class="d4en ${isDone(e.id) ? 'done' : ''}" data-eid="${id}" draggable="true"><button type="button" class="th" data-d4enc="${id}" aria-label="${esc(e.n || '조우')} 보기">${th ? `<img src="${esc(th)}" alt="" loading="lazy" draggable="false">` : '<span>맵 없음</span>'}${diffTag(e)}</button><div class="bd"><h4><button type="button" class="linkbtn" data-d4enc="${id}">${esc(e.n || '이름 없는 조우')}</button></h4><p class="small">${sumLine(e)}</p>${foes(e)}${atHtml(at)}
   <div class="ac"><button type="button" class="btn sm pri" data-act="edit">판 고치기</button><button type="button" class="btn sm ghost" data-act="menu" aria-label="${esc(e.n || '조우')} 메뉴" title="이름 · 복사 · 옮기기 · 지우기">⋯</button><span class="sp"></span><label class="chk"><input type="checkbox" data-done="${id}" ${isDone(e.id) ? 'checked' : ''}> 끝냄</label></div></div></article>`;
  }

  /* ----- 만들기 · 고치기: 제작기 문서를 쓰기 직전에 다시 읽어, 바꿀 칸만 바꾼다 ----- */
  const DB = () => N().DBS();
  const find = id => M.list.find(e => e.id === id);
  async function editDoc(kind, id, change) {
    const r = await DB().makerGet(kind, id);
    if (!r) throw new Error('제작기에 없어요. 이미 지워진 것 같아요.');
    const d = N().clone(r.data);
    change(d);
    d.at = Date.now();
    await DB().makerPut(kind, id, d);
  }
  async function run(job, said) {
    try {
      await job();
      await load();
      if (said) N().toast(said);
    } catch (e) {
      N().toast('하지 못했어요: ' + e.message);
    }
  }
  function edit(id) {
    N().closeModal(true);
    const e = find(id) || {};
    window.NT_D4F.open({ title: '조우 판 · ' + (e.n || ''), q: '?enc=' + encodeURIComponent(id), gone: true });
  }
  /* 새 조우. saved(id) 를 주면 처음 저장했을 때 한 번 부른다(지도 · 화에 바로 잇기) */
  function create(fold, saved) {
    N().closeModal(true);
    const q = { newenc: 1, fold: fold == null ? foldId() : fold, name: '새 조우', plv: progress(campEncs()).level, pn: N().list('pc').length || 4 };
    let first = saved;
    window.NT_D4F.open({
      title: '새 조우',
      q: '?' + new URLSearchParams(q),
      gone: true,
      saved: (id, kind) => {
        if (kind !== 'dnd4e_enc' || !first) return;
        first(id);
        first = null;
      }
    });
  }
  async function rename(id) {
    const n = await N().promptBox('조우 이름', (find(id) || {}).n || '');
    if (n && n.trim()) await run(() => editDoc('dnd4e_enc', id, d => (d.name = n.trim())), '이름을 바꿨어요');
  }
  async function copy(id) {
    run(async () => {
      const [r, map] = await Promise.all([DB().makerGet('dnd4e_enc', id), DB().makerGet('dnd4e_encmap', id)]);
      const to = 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      if (map) await DB().makerPut('dnd4e_encmap', to, map.data);
      await DB().makerPut('dnd4e_enc', to, Object.assign({}, r.data, { id: to, name: (r.data.name || '조우') + ' (사본)', at: Date.now() }));
    }, '사본을 만들었어요');
  }
  const moveTo = (id, fold) => {
    const from = (find(id) || {}).f || '';
    if (from === fold) return;
    const put = f => editDoc('dnd4e_enc', id, d => (d.fold = f));
    run(async () => {
      await put(fold);
      N().toast(`「${(M.folds[fold] || { n: '폴더 밖' }).n}」(으)로 옮겼어요`, { undo: () => run(() => put(from)) });
    });
  };
  function moveModal(id) {
    const md = N().openModal(
      `<div class="mhead"><h2>어느 폴더로 옮길까요?</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div class="d4pick">${foldNames()
        .map(
          ([f, n]) =>
            `<button type="button" data-f="${esc(f)}" class="${f === (find(id) || {}).f ? 'on' : ''}"><b>${esc(n)}</b><small>조우 ${M.list.filter(e => e.f === f).length}개</small></button>`
        )
        .join('')}<button type="button" data-f=""><b>폴더 밖</b></button></div>`
    );
    $$('[data-f]', md).forEach(
      b =>
        (b.onclick = () => {
          N().closeModal();
          moveTo(id, b.dataset.f);
        })
    );
  }
  /* 지우기: 지도 · 화에 이어 둔 것은 이름이 남아 있으면 헷갈리므로 보일 때 빠진다(js/enc_link.js) */
  async function remove(id) {
    const n = (find(id) || {}).n || '조우';
    const at = links()[id] || [];
    const where = at.length ? `\n이어 둔 곳: ${at.map(x => x.n).join(', ')}` : '';
    if (!(await N().confirmBox(`「${n}」 조우를 제작기에서 지울까요?${where}`, '지우기'))) return;
    N().closeModal(true);
    run(async () => {
      const [r, map] = await Promise.all([DB().makerGet('dnd4e_enc', id), DB().makerGet('dnd4e_encmap', id)]);
      await DB().makerDel('dnd4e_enc', id);
      await DB().makerDel('dnd4e_encmap', id);
      N().toast(`「${n}」 조우를 지웠어요`, {
        undo: () =>
          run(async () => {
            await DB().makerPut('dnd4e_enc', id, r.data);
            if (map) await DB().makerPut('dnd4e_encmap', id, map.data);
          }, '되살렸어요')
      });
    });
  }
  const ACTS = { edit, rename, copy, move: moveModal, del: remove };
  const menuItems = id => [
    { t: '자세히 보기', on: () => window.NT_D4EV.show(id) },
    { t: '판 고치기', on: () => edit(id) },
    '-',
    { t: '이름 바꾸기', on: () => rename(id) },
    { t: '복사', on: () => copy(id) },
    { t: '폴더 옮기기', on: () => moveModal(id) },
    '-',
    { t: '지우기', danger: true, on: () => remove(id) }
  ];
  /* 폴더 */
  async function newFold(p) {
    const n = await N().promptBox(p ? `「${M.folds[p].n}」 안에 새 폴더` : '새 폴더', '', '예: 5막');
    if (!n || !n.trim()) return;
    const id = 'f' + Date.now().toString(36);
    run(() => DB().makerPut('dnd4e_encfold', id, { id, n: n.trim(), p: p || '', at: Date.now() }), '폴더를 만들었어요');
  }
  async function renameFold(id) {
    const n = await N().promptBox('폴더 이름', M.folds[id].n);
    if (n && n.trim()) run(() => editDoc('dnd4e_encfold', id, d => (d.n = n.trim())), '폴더 이름을 바꿨어요');
  }
  async function delFold(id) {
    const up = M.folds[id].p || '';
    const where = up ? '바로 위 폴더로 나와요.' : '폴더 밖으로 나와요. 폴더 밖의 조우는 저마다 만든 사람에게만 보여요.';
    if (!(await N().confirmBox(`「${M.folds[id].n}」 폴더를 지울까요?\n안에 든 조우와 폴더는 ${where}`, '지우기'))) return;
    run(async () => {
      for (const k of kids(id)) await editDoc('dnd4e_encfold', k, d => (d.p = up));
      for (const e of M.list.filter(x => x.f === id)) await editDoc('dnd4e_enc', e.id, d => (d.fold = up));
      await DB().makerDel('dnd4e_encfold', id);
    }, '폴더를 지웠어요');
  }
  const foldMenu = id => [
    { t: '이 폴더에 새 조우', on: () => create(id) },
    { t: '안에 새 폴더', on: () => newFold(id) },
    '-',
    { t: '이름 바꾸기', on: () => renameFold(id) },
    ...(id === foldId() ? [] : [{ t: '폴더 지우기', danger: true, on: () => delFold(id) }])
  ];

  const foldNames = () =>
    Object.keys(M.folds)
      .map(id => [
        id,
        pathOf(id)
          .map(x => x[1])
          .join(' › ')
      ])
      .sort((a, b) => ko(a[1], b[1]));
  function foldSelect() {
    return `<label class="d4fold">캠페인 폴더 <select data-fold><option value="">전체</option>${foldNames()
      .map(([id, n]) => `<option value="${esc(id)}" ${id === foldId() ? 'selected' : ''}>${esc(n)}</option>`)
      .join('')}</select></label>`;
  }
  function groupHtml(g, at) {
    const name = g.name || (g.id ? M.folds[g.id].n : '폴더 밖');
    return `<section class="d4eg" data-into="${esc(g.id)}"><h3>${esc(name)} <small>${g.list.length}</small><span class="sp"></span><button type="button" class="btn xs ghost" data-new="${esc(g.id)}">＋ 조우</button>${g.id ? `<button type="button" class="btn xs ghost" data-foldm="${esc(g.id)}" aria-label="${esc(name)} 폴더 메뉴">⋯</button>` : ''}</h3>${
      g.list.length
        ? `<div class="d4ens">${g.list.map(e => card(e, at[e.id])).join('')}</div>`
        : '<p class="dim small d4none">비어 있어요. 조우 카드를 끌어다 놓아도 돼요.</p>'
    }</section>`;
  }
  function render(el) {
    ensure();
    window.NT_D4F.warm(); /* 12-18: 판 고치기가 바로 뜨게 제작기를 미리 띄워 둔다(js/d4_frame.js) */
    const G = groups();
    const all = G.flatMap(g => g.list);
    const at = links();
    const none = '<div class="empty">아직 조우가 없어요. 위의 「＋ 새 조우」로 만들면 여기에 떠요.</div>';
    const body = !M.at
      ? '<div class="empty">제작기에서 조우를 읽는 중이에요.</div>'
      : (lockedOut() ? LOCKED : '') || G.map(g => groupHtml(g, at)).join('') || none;
    el.innerHTML = `<div class="toolbar"><h2>조우</h2><span class="note">${all.length}개 · GM만 보여요</span><span class="sp"></span>${foldSelect()}<button type="button" class="btn sm ghost" data-newfold>＋ 폴더</button><button type="button" class="btn sm pri" data-new="${esc(foldId())}">＋ 새 조우</button><button type="button" class="btn sm ghost" data-re title="제작기에서 다시 읽어요" aria-label="다시 읽기">↻</button></div>${M.err ? `<p class="small">조우를 읽지 못했어요: ${esc(M.err)}</p>` : ''}${xpHtml(all)}${body}`;
    wire(el);
    wireDrag(el);
    if (M.at) loadPics(all);
  }
  const setDone = (id, on) =>
    saveBook(d => {
      d.done = d.done || {};
      if (on) d.done[id] = Date.now();
      else delete d.done[id];
    });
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
      } else if (t.dataset.done) setDone(t.dataset.done, t.checked);
    });
    $('[data-re]', el).onclick = load;
    $('[data-newfold]', el).onclick = () => newFold(foldId());
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-act],[data-new],[data-foldm]');
      if (!b) return;
      const id = (b.closest('[data-eid]') || { dataset: {} }).dataset.eid;
      const r = b.getBoundingClientRect();
      if ('new' in b.dataset) create(b.dataset.new);
      else if (b.dataset.foldm) N().ctxMenu(r.left, r.bottom + 4, foldMenu(b.dataset.foldm));
      else if (b.dataset.act === 'menu') N().ctxMenu(r.left, r.bottom + 4, menuItems(id));
      else ACTS[b.dataset.act](id);
    });
    N().bindCtx(el, '.d4en', t => menuItems(t.dataset.eid));
  }
  /* 카드를 끌어 폴더 묶음에 놓으면 옮긴다 */
  function wireDrag(el) {
    let held = '';
    const into = e => (held ? e.target.closest('[data-into]') : null);
    const mark = g => $$('.d4eg.drop', el).forEach(x => x !== g && x.classList.remove('drop'));
    el.addEventListener('dragstart', e => {
      const c = e.target.closest('.d4en');
      if (!c) return;
      held = c.dataset.eid;
      e.dataTransfer.setData('text/plain', held);
      e.dataTransfer.effectAllowed = 'move';
    });
    el.addEventListener('dragover', e => {
      const g = into(e);
      mark(g);
      if (!g) return;
      e.preventDefault();
      g.classList.add('drop');
    });
    el.addEventListener('drop', e => {
      const g = into(e);
      if (!g) return;
      e.preventDefault();
      moveTo(held, g.dataset.into);
    });
    el.addEventListener('dragend', () => {
      held = '';
      mark(null);
    });
  }
  /* 장소 · 화로 가기 단추(카드와 조우 창이 같이 쓴다) */
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('.at [data-go]');
    if (!b) return;
    N().closeModal(true);
    if (b.dataset.spot) NT_MAP.select(b.dataset.spot);
    N().go(b.dataset.go);
  });
  window.NT_D4F.on('dnd4e_enc', load);
  window.NT_D4E = {
    M,
    load,
    ensure,
    find,
    links,
    isDone,
    setDone,
    sumLine,
    diffTag,
    atHtml,
    foes,
    edit,
    create,
    rename,
    copy,
    move: moveModal,
    remove,
    campEncs
  };
  N().MOD.d4enc = { render };
})();
