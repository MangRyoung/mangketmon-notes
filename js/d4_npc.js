/* ---------- 4판 NPC · 몬스터 (GM · 12-16 망령 「NPC 나 몹 데이터는 세션 노트에서 어디 보관하냐?」) ----------
   화면 d4npc, 두 칸:
     인물   — 이야기용 인물(시나리오 → 조직의 그룹 인물 · 자료의 「인물」 항목)을 모아 보이고, 싸울 사람에게는 전투 수치를 잇는다
     몬스터 — 제작기 몬스터 목록(dnd4e_mon)을 그대로. 누르면 노트 안의 제작기 창에서 보고 고친다
   전투 수치의 원본은 언제나 제작기 몬스터 한 장이다. 잇기는 sec 'd4npc' {link: {인물 열쇠: 몬스터 id}} — GM 만 본다.
     인물 열쇠 = 'e|<항목 id>' (항목이 있는 인물) 또는 'm|<그룹 id>|<인물 id>' */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, $$, esc, cssu } = window.NT;
  const M = { at: 0, list: [], pics: {}, loading: false, err: '' };
  const U = { q: '', role: '', used: false };
  const ROLES = { Skirmisher: '척후', Brute: '맹수', Soldier: '병사', Lurker: '잠복', Controller: '제어', Artillery: '포격' };
  const TIERS = { Minion: '하수인', Elite: '정예', Solo: '단독' };
  const FRESH = 60000;

  async function load() {
    M.loading = true;
    try {
      M.list = await N().DBS().d4Mons();
      M.err = '';
    } catch (e) {
      M.err = e.message;
    }
    M.at = Date.now();
    M.loading = false;
    N().render();
  }
  async function loadPics(L) {
    const ids = L.map(m => m.id).filter(id => !(id in M.pics));
    if (!ids.length) return;
    ids.forEach(id => (M.pics[id] = ''));
    try {
      for (const r of await N().DBS().d4MonPics(ids)) M.pics[r.id] = r.img || '';
      N().render();
    } catch (e) {
      console.warn('몬스터 그림', e);
    }
  }
  const monOf = id => M.list.find(m => m.id === id);
  const kindText = m => `${m.lv || 1}레벨 ${[TIERS[m.tier], ROLES[m.role] || m.role].filter(Boolean).join(' ')}`;
  const face = (img, name, cls) =>
    `<span class="d4face ${cls || 'sm'}" style="${img ? `background-image:url('${cssu(img)}')` : ''}">${img ? '' : esc([...(name || '?')][0])}</span>`;

  /* ----- 인물 ----- */
  const book = () => (N().data('sec', 'd4npc') || {}).link || {};
  async function setLink(key, mon) {
    const d = N().clone(N().data('sec', 'd4npc') || {});
    d.link = d.link || {};
    if (mon) d.link[key] = mon;
    else delete d.link[key];
    await N().put('sec', 'd4npc', d, 'gm');
    N().render();
  }
  /* 12-29 망령 「검토해서 개선」: 조직 탭은 그림이 나오는데 여기는 9명이 빈 얼굴이었다 — 조직 탭과 같은 차례(포트 → 인물 포트 → 스탠딩)로 찾는다 */
  const memFace = (m, e) => (window.NT_CAST ? NT_CAST.faceOf(m) : m.face || e.face) || m.img || e.photo || '';
  function people() {
    const out = new Map();
    for (const g of N().list('grp'))
      for (const m of g.mem || []) {
        if (!m.name && !m.ent) continue;
        const e = (m.ent && N().data('ents', m.ent)) || {};
        out.set(m.ent ? 'e|' + m.ent : `m|${g.id}|${m.id}`, { name: e.title || m.name, img: memFace(m, e), sub: g.name || '', go: 'cast' });
      }
    for (const e of N().list('ents'))
      if (e.type === '인물' && !out.has('e|' + e.id))
        out.set('e|' + e.id, { name: e.title, img: e.face || e.photo || '', sub: e.sub || '', go: 'ents', ent: e.id });
    return [...out].map(([key, p]) => ({ key, ...p }));
  }
  function personHtml(p, link) {
    const m = monOf(link[p.key]);
    return `<li data-key="${esc(p.key)}"><button type="button" class="who" data-n="go" data-v="${p.go}" data-ent="${esc(p.ent || '')}">${face(p.img, p.name)}<span><b>${esc(p.name || '이름 없음')}</b><small>${esc(p.sub)}</small></span></button>${
      m
        ? `<button type="button" class="stat" data-n="mon" data-id="${esc(m.id)}"><b>${esc(m.n)}</b><small>${esc(kindText(m))} · HP ${m.hp || 0}</small></button>`
        : ''
    }<button type="button" class="btn xs ghost" data-n="link">${m ? '바꾸기' : '전투 수치 잇기'}</button></li>`;
  }
  function pick(key) {
    const now = book()[key];
    const md = N().openModal(
      `<div class="mhead"><h2>전투 수치 잇기</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><input type="text" data-q data-nodirty placeholder="몬스터 이름으로 찾기" aria-label="몬스터 이름으로 찾기"><div class="d4pick tall">${M.list
        .map(
          m =>
            `<button type="button" data-m="${esc(m.id)}" class="${m.id === now ? 'on' : ''}"><b>${esc(m.n)}</b><small>${esc(kindText(m))}</small></button>`
        )
        .join(
          ''
        )}</div><div class="row">${now ? '<button type="button" class="btn ghost" data-off>잇기 풀기</button>' : ''}<span class="sp"></span><button type="button" class="btn" data-mk>새로 만들어 잇기</button></div>`
    );
    const done = id => {
      N().closeModal();
      setLink(key, id);
    };
    $('[data-q]', md).oninput = e => {
      const q = e.target.value.trim().toLowerCase();
      $$('[data-m]', md).forEach(b => (b.hidden = !b.textContent.toLowerCase().includes(q)));
    };
    $$('[data-m]', md).forEach(b => (b.onclick = () => done(b.dataset.m)));
    if (now) $('[data-off]', md).onclick = () => done('');
    $('[data-mk]', md).onclick = () => openMon('', id => setLink(key, id));
  }

  /* ----- 몬스터 ----- */
  function openMon(id, saved) {
    N().closeModal(true);
    let first = saved;
    window.NT_D4F.open({
      title: id ? '몬스터 · ' + (monOf(id) || {}).n : '새 몬스터',
      q: id ? '?mon=' + encodeURIComponent(id) : '?newmon=1',
      gone: true,
      saved: (made, kind) => {
        if (kind !== 'dnd4e_mon') return;
        delete M.pics[made];
        if (first) first(made);
        first = null;
      }
    });
  }
  /* 이 캠페인 조우에 나오는 몬스터 — 조우에는 사본이 올라가므로 이름으로 맞춘다 */
  function usedIn() {
    const out = {};
    for (const e of window.NT_D4E.campEncs()) for (const m of (e.sum || {}).ms || []) if (!m.prop) (out[m.n] = out[m.n] || []).push(e);
    return out;
  }
  function monHtml(m, used) {
    const img = M.pics[m.id];
    const cell = (l, v) => `<span><small>${l}</small>${v || 0}</span>`;
    return `<article class="d4mon k-${esc(String(m.role || '').toLowerCase())}"><button type="button" class="hd" data-n="mon" data-id="${esc(m.id)}">${face(img, m.n, 'md')}<span><b>${esc(m.n || '이름 없음')}</b><small>${esc(kindText(m))}</small></span></button><div class="nums">${cell('HP', m.hp)}${cell('AC', m.ac)}${cell('Fort', m.fort)}${cell('Ref', m.ref)}${cell('Will', m.will)}</div>${
      used[m.n]
        ? `<p class="in">${used[m.n]
            .slice(0, 3)
            .map(e => `<button type="button" class="linkbtn" data-d4enc="${esc(e.id)}">${esc(e.n)}</button>`)
            .join('')}${used[m.n].length > 3 ? `<small>+${used[m.n].length - 3}</small>` : ''}</p>`
        : ''
    }</article>`;
  }
  function shown(used) {
    const q = U.q.trim().toLowerCase();
    return M.list
      .filter(m => (!q || String(m.n).toLowerCase().includes(q)) && (!U.role || m.role === U.role) && (!U.used || used[m.n]))
      .sort((a, b) => (a.lv || 0) - (b.lv || 0) || String(a.n).localeCompare(String(b.n), 'ko'));
  }
  function monsHtml() {
    const used = usedIn();
    const L = shown(used);
    loadPics(L);
    if (!M.at) return '<p class="dim">제작기에서 몬스터를 읽는 중이에요.</p>';
    return L.length ? `<div class="d4mons">${L.map(m => monHtml(m, used)).join('')}</div>` : '<p class="dim">조건에 맞는 몬스터가 없어요.</p>';
  }

  function render(el) {
    if (!M.loading && Date.now() - M.at > FRESH) load();
    window.NT_D4E.ensure();
    window.NT_D4F.warm(); /* 12-18: 몬스터 고치기가 바로 뜨게(js/d4_frame.js) */
    const P = people();
    const link = book();
    const roles = Object.entries(ROLES)
      .map(([k, l]) => `<option value="${k}" ${U.role === k ? 'selected' : ''}>${l}</option>`)
      .join('');
    el.innerHTML = `<div class="toolbar"><h2>NPC · 몬스터</h2><span class="note">GM만 보여요</span><span class="sp"></span><button type="button" class="btn sm ghost" data-n="re" title="제작기에서 다시 읽어요" aria-label="다시 읽기">↻</button></div>${M.err ? `<p class="small">몬스터를 읽지 못했어요: ${esc(M.err)}</p>` : ''}
   <section class="d4box"><h3>인물 <small>${P.length}</small><button type="button" class="btn xs" data-n="cast">조직에서 추가</button></h3>${P.length ? `<ul class="d4ppl">${P.map(p => personHtml(p, link)).join('')}</ul>` : '<p class="dim small">「시나리오 → 조직」이나 자료의 「인물」 항목에 적은 사람이 여기에 모여요. 싸울 사람에게는 전투 수치를 이어 둘 수 있어요.</p>'}</section>
   <section class="d4box"><h3>몬스터 <small>${M.list.length}</small><button type="button" class="btn xs" data-n="new">＋ 새 몬스터</button></h3><div class="d4mf"><input type="text" data-q value="${esc(U.q)}" placeholder="이름으로 찾기" aria-label="몬스터 이름으로 찾기"><select data-role aria-label="역할"><option value="">역할 전체</option>${roles}</select><label class="chk"><input type="checkbox" data-used ${U.used ? 'checked' : ''}> 이 캠페인 조우에 나온 것만</label></div><p class="small dim">조우 판에는 사본이 올라가요. 여기서 고쳐도 이미 올린 사본은 그대로예요.</p><div data-mons>${monsHtml()}</div></section>`;
    wire(el);
  }
  function wire(el) {
    const refill = () => ($('[data-mons]', el).innerHTML = monsHtml());
    $('[data-q]', el).oninput = e => {
      U.q = e.target.value;
      refill();
    };
    $('[data-role]', el).onchange = e => {
      U.role = e.target.value;
      refill();
    };
    $('[data-used]', el).onchange = e => {
      U.used = e.target.checked;
      refill();
    };
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-n]');
      if (!b) return;
      const run = {
        re: load,
        cast: () => N().go('cast'),
        new: () => openMon(''),
        mon: () => openMon(b.dataset.id),
        link: () => pick(b.closest('[data-key]').dataset.key),
        go: () => (b.dataset.ent && window.NT_FAV ? NT_FAV.go({ kind: 'ents', id: b.dataset.ent }) : N().go(b.dataset.v))
      }[b.dataset.n];
      run();
    });
  }
  window.NT_D4F.on('dnd4e_mon', load);
  N().MOD.d4npc = { render };
})();
