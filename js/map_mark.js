/* ---------- 지도 위 보스 · 대형 몬스터 · 인물 표식 ----------
   01-02 망령 「저 지도에 주요 보스몬스터들이나 NPC 배치해서 공개/비공개 할 수 있도록 하자. 대형몹 보스몹 아이콘도 뜨게 하고」
     · 장소 핀에 딸리지 않고 지도 아무 데나 놓는다. 표식마다 공개 범위가 따로라, 시트나 항목이 「GM만」이어도 표식만 공개할 수 있다
     · mark 문서 {map, x, y(%), t 갈래(MARKS), n 이름, img, cut 배경 없는 스탠딩, d 한 줄} — 공개하면 PL 이 이 문서를 그대로 받으므로 여기에는 보여도 되는 것만 둔다
     · 어느 몬스터 · 인물인지와 GM 메모는 sec 'mark:<id>' {mon 제작기 몬스터 id, who 인물 열쇠, t 메모} 에만. 새로 놓은 표식은 언제나 「GM만」에서 시작한다
   지도에서의 끌기 · 누르기는 js/map_ui.js 가 받아 여기로 넘긴다 */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, $$, esc, cssu } = window.NT;
  const MAP = () => window.NT_MAP;
  /* 갈래: [이름, 색, 그림(24칸)] — 그림은 사진이 없을 때의 얼굴이자 목록 표시 */
  const MARKS = {
    boss: {
      n: '보스',
      c: '#ff6a55',
      ic: '<path d="M6.6 8.2C3.4 7.9 1.6 5.2 2 1.4c1.7 2.6 3.6 3.5 6.4 3.6ZM17.4 8.2c3.2-.3 5-3 4.6-6.8-1.7 2.6-3.6 3.5-6.4 3.6Z"/><path fill-rule="evenodd" d="M12 4.2c-4.1 0-7 2.8-7 6.6 0 2.4 1.1 4.2 2.9 5.2V20h8.2v-4c1.8-1 2.9-2.8 2.9-5.2 0-3.8-2.9-6.6-7-6.6ZM9 9.6a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8Zm6 0a1.9 1.9 0 1 1 0 3.8 1.9 1.9 0 0 1 0-3.8Zm-3 4.3 1.2 2.1h-2.4ZM10 17.6h.9V20H10Zm3.1 0h.9V20h-.9Z"/>'
    },
    big: {
      n: '대형 몬스터',
      c: '#ffb257',
      ic: '<path d="M4.2 2.6C7.4 8 7.6 14.4 5.4 21.4 3 15.4 2.6 8.6 4.2 2.6ZM11 1.6c3.4 6 3.6 13.2 1 21-2.8-7-3.1-14.4-1-21ZM17.8 2.6c3.2 5.4 3.4 11.8 1.2 18.8-2.4-6-2.8-12.8-1.2-18.8Z"/>'
    },
    mob: {
      n: '몬스터',
      c: '#d9c48a',
      ic: '<ellipse cx="12" cy="16" rx="5.4" ry="4.6"/><circle cx="5.2" cy="10.6" r="2.3"/><circle cx="9.4" cy="6.6" r="2.4"/><circle cx="14.6" cy="6.6" r="2.4"/><circle cx="18.8" cy="10.6" r="2.3"/>'
    },
    npc: {
      n: '인물',
      c: '#8fdcec',
      ic: '<circle cx="12" cy="7.6" r="4.4"/><path d="M3.8 21c.5-5 3.7-7.6 8.2-7.6s7.7 2.6 8.2 7.6Z"/>'
    }
  };
  const U = { place: null, carry: '', mons: null, err: '' }; /* place 새로 놓을 것 · carry 「옮기기」로 들고 있는 표식 */
  const kindOf = d => MARKS[d.t] || MARKS.mob;
  const icon = t => `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${(MARKS[t] || MARKS.mob).ic}</svg>`;
  const secOf = id => N().data('sec', 'mark:' + id) || {};
  const marksOf = mapId =>
    N()
      .list('mark')
      .filter(d => d.map === mapId);

  /* ----- 지도 위 · 옆 칸 ----- */
  /* 01-02 망령 「인물은 스탠디로 세우고 몬스터는 좀 더 그럴 듯한 토큰 틀」
       몬스터 = 둥근 그림 위에 틀(img/mark/<갈래>.svg)을 얹은 토큰. 인물 = 받침에 세운 종이 인형이고, 배경 없는 스탠딩(d.cut)은 그림 모양 그대로 선다 */
  const token = d =>
    `<span class="mk-f"><u ${d.img ? `style="background-image:url('${cssu(d.img)}')"` : 'class="none"'}>${d.img ? '' : icon(d.t)}</u></span>`;
  const standee = d =>
    `<span class="mk-s">${d.img && d.cut ? `<img src="${esc(d.img)}" alt="" draggable="false">` : `<u ${d.img ? `style="background-image:url('${cssu(d.img)}')"` : 'class="none"'}>${d.img ? '' : icon(d.t)}</u>`}</span>`;
  const layer = m =>
    marksOf(m.id)
      .map(
        d =>
          `<button type="button" class="mmk t-${esc(d.t)} ${d._vis === 'pub' ? '' : 'hid'} ${U.carry === d.id ? 'carry' : ''}" data-mark="${esc(d.id)}" style="left:${+d.x}%;top:${+d.y}%;--c:${kindOf(d).c}" title="${esc(d.n || kindOf(d).n)}${d._vis === 'pub' ? '' : ' (' + esc(N().visLabel(d._vis)) + ')'}">${d.t === 'npc' ? standee(d) : token(d)}${d.n ? `<b>${esc(d.n)}</b>` : ''}</button>`
      )
      .join('');
  const toolBtn = () =>
    `<button type="button" data-mk="pick" class="${U.place ? 'on' : ''}" title="보스 · 대형 몬스터 · 인물을 지도에 놓아요. 하나씩 공개하거나 감출 수 있어요">＋ 보스 · 인물</button>`;
  const held = () => U.place || (U.carry && N().data('mark', U.carry));
  const placeNote = () =>
    held()
      ? `<span class="note linking">「${esc(held().n || kindOf(held()).n)}」 ${U.carry ? '옮길' : '놓을'} 자리를 지도에서 누르세요 <button type="button" class="btn xs ghost" data-mk="cancel">취소 (Esc)</button></span>`
      : '';
  const eye = d =>
    `<button type="button" class="btn xs ${d._vis === 'pub' ? '' : 'ghost'}" data-mk="vis|${esc(d.id)}" title="${d._vis === 'pub' ? '누르면 PL 에게 감춰요' : '누르면 PL 에게 공개해요'}">${d._vis === 'pub' ? '👁 공개' : '🔒 비공개'}</button>`;
  function listHtml(m) {
    const order = Object.keys(MARKS);
    const L = marksOf(m.id).sort((a, b) => order.indexOf(a.t) - order.indexOf(b.t) || String(a.n).localeCompare(String(b.n), 'ko'));
    if (!L.length) return '';
    return `<div class="sec">보스 · 인물 <small class="dim">${L.length}</small></div><div class="mklist">${L.map(
      d =>
        `<div style="--c:${kindOf(d).c}"><button type="button" class="mk-go" data-mk="pop|${esc(d.id)}">${icon(d.t)}<span>${esc(d.n || kindOf(d).n)}</span></button>${N().gm() ? eye(d) : ''}</div>`
    ).join('')}</div>`;
  }
  function popHtml(id) {
    const d = N().data('mark', id);
    if (!d) return '';
    const vis = N().doc('mark', id).vis;
    const s = secOf(id);
    const gm = N().gm()
      ? `${s.t ? `<p class="mps mk-memo"><b>GM 메모</b> ${esc(s.t)}</p>` : ''}<div class="mpa">${eye({ id, _vis: vis })}<button type="button" class="btn xs" data-mk="carry|${esc(id)}" title="누른 다음 지도에서 갈 자리를 누르면 옮겨져요. 바로 끌어도 돼요">옮기기</button><button type="button" class="btn xs" data-mk="edit|${esc(id)}">고치기</button>${s.mon || s.who ? `<button type="button" class="btn xs ghost" data-mk="src|${esc(id)}">${s.mon ? '몬스터 시트' : '인물 보기'}</button>` : ''}<span class="sp"></span><button type="button" class="btn xs ghost danger" data-mk="del|${esc(id)}">지우기</button></div>`
      : '';
    return `<div class="mph ent" style="--c:${kindOf(d).c}"><span class="mpbig mk-big" style="${d.img ? `background-image:url('${cssu(d.img)}')` : ''}">${d.img ? '' : icon(d.t)}</span><div style="min-width:0;flex:1"><h4>${esc(d.n || kindOf(d).n)}</h4><div class="mpm">${kindOf(d).n}${N().gm() ? ' ' + N().visBadge(vis, 'mark', id) : ''}</div></div><button type="button" class="mpx" data-pop="close" title="닫기" aria-label="닫기">✕</button></div>${d.d ? `<p class="mps">${esc(d.d)}</p>` : ''}${gm}`;
  }

  /* ----- 바꾸기 ----- */
  const pct = v => Math.max(0, Math.min(100, +v.toFixed(2)));
  const seat = (id, x, y) => N().patch('mark', id, d => void Object.assign(d, { x: pct(x), y: pct(y) }));
  async function move(id, x, y) {
    const { n, t, x: x0, y: y0 } = N().data('mark', id);
    await seat(id, x, y);
    N().toast(`${n || kindOf({ t }).n}: 옮겼어요`, { undo: () => seat(id, x0, y0) });
  }
  async function flip(id) {
    const d = N().doc('mark', id);
    if (!d) return;
    const vis = d.vis === 'pub' ? 'gm' : 'pub';
    await N().put('mark', id, N().clone(d.data), vis);
    N().toast(`${d.data.n || kindOf(d.data).n}: ${vis === 'pub' ? 'PL 에게 공개했어요' : 'GM 만 보여요'}`);
  }
  /* 장소 핀을 누르면 핀과 이름표를 가리지 않게 그 옆 아래에 선다 */
  function beside(x, y) {
    const near = MAP()
      .spots(N().MOD.map.curMap().id)
      .some(s => Math.abs(s.x - x) < 2.5 && Math.abs(s.y - y) < 3.5);
    return near ? [x + (x > 90 ? -4 : 4), y + (y > 88 ? -9 : 7)] : [x, y];
  }
  async function drop(px, py) {
    const [x, y] = beside(px, py);
    if (U.carry) {
      const id = U.carry;
      U.carry = '';
      return move(id, x, y);
    }
    const { src, ...d } = U.place;
    const id = N().uid('k');
    U.place = null;
    if (src) await N().put('sec', 'mark:' + id, src, 'gm');
    await N().put('mark', id, Object.assign(d, { map: N().MOD.map.curMap().id, x: pct(x), y: pct(y) }), 'gm');
    MAP().pop({ k: 'mark', id });
  }
  async function erase(id) {
    const d = N().data('mark', id);
    if (!d || !(await N().confirmBox(`「${d.n || kindOf(d).n}」 표식을 지울까요? 시트나 항목은 그대로 남아요.`, '지우기'))) return;
    await N().del('mark', id);
    if (N().doc('sec', 'mark:' + id)) await N().del('sec', 'mark:' + id);
    MAP().pop(null);
    N().toast('지웠어요');
  }
  /* 지도를 지울 때 · 그림을 핀에 맞춰 다시 놓을 때(js/map_ui.js) */
  async function forget(mapId) {
    for (const d of marksOf(mapId)) {
      await N().del('mark', d.id);
      if (N().doc('sec', 'mark:' + d.id)) await N().del('sec', 'mark:' + d.id);
    }
  }
  async function refit(mapId, conv) {
    for (const d of marksOf(mapId)) {
      const q = conv(d.x, d.y);
      await seat(d.id, q.x, q.y);
    }
  }

  /* ----- 고르기 창 ----- */
  const isD4 = () => ((N().ST.campInfo || {}).data || {}).sys === 'dnd4e';
  async function loadMons() {
    try {
      U.mons = await N().DBS().d4Mons();
      U.err = U.mons.length ? '' : '받은 몬스터가 없어요. 몬스터를 볼 수 있는 계정으로 로그인했는지 봐 주세요.';
    } catch (e) {
      U.mons = [];
      U.err = '몬스터를 받지 못했어요: ' + e.message;
    }
  }
  /* 4판 등급 · 크기 → 갈래. 단독은 보스, 대형 이상이거나 대형 몬스터 사냥 부위(wild)가 있으면 대형 몬스터 */
  const BIG = /대형|거대|Large|Huge|Gargantuan/i;
  const monKind = m => (m.tier === 'Solo' ? 'boss' : (m.wild || []).length || BIG.test(m.type || '') ? 'big' : 'mob');
  /* 이 캠페인 조우에 나오는 몬스터를 위로 */
  function usedNames() {
    const L = window.NT_D4E && window.NT_D4E.campEncs ? window.NT_D4E.campEncs() : [];
    return new Set(L.flatMap(e => ((e.sum || {}).ms || []).map(m => m.n)));
  }
  function monRows() {
    const used = usedNames();
    const rank = m => (used.has(m.n) ? 0 : 1) * 10 + ['boss', 'big', 'mob'].indexOf(monKind(m));
    return (U.mons || [])
      .slice()
      .sort((a, b) => rank(a) - rank(b) || String(a.n).localeCompare(String(b.n), 'ko'))
      .map(m => ({
        key: 'mon|' + m.id,
        t: monKind(m),
        n: m.n,
        sub: `${m.lv || 1}레벨 · ${m.type || ''}${used.has(m.n) ? ' · 이 캠페인 조우' : ''}`
      }));
  }
  /* 인물: 항목 · NPC 시트 + 조직의 인물 가운데 항목이 없는 사람 */
  function whoRows() {
    const P = N()
      .MOD.map.people()
      .filter(x => !['pc', 'guest'].includes(x.cls))
      .map(x => ({ key: 'who|' + N().MOD.map.pKey(x), t: 'npc', n: x.name, sub: x.sub, img: x.img, st: (N().data('ents', x.id) || {}).photo }));
    const M = N()
      .list('grp')
      .flatMap(g =>
        (g.mem || [])
          .filter(m => m.name && !m.ent)
          .map(m => ({
            key: `grp|${g.id}|${m.id}`,
            t: 'npc',
            n: m.name,
            sub: g.name || '',
            img: window.NT_CAST ? window.NT_CAST.faceOf(m) : m.face || '',
            st: m.img
          }))
      );
    return P.concat(M);
  }
  const rowHtml = r =>
    `<button type="button" class="pprow" data-k="${esc(r.key)}"><span class="ppf mk-pf" style="--c:${MARKS[r.t].c};${r.img ? `background-image:url('${cssu(r.img)}')` : ''}">${r.img ? '' : icon(r.t)}</span><span class="ppb"><b>${esc(r.n || '이름 없음')}</b><small>${esc(r.sub || '')}</small></span><u>${MARKS[r.t].n}</u></button>`;
  const TABS = { mon: '몬스터', who: '인물', own: '직접 만들기' };
  const LIST_MAX = 120;
  function pick() {
    const S = { tab: isD4() ? 'mon' : 'who', q: '' };
    const md = N().openModal(
      `<div class="mhead"><h2>지도에 놓기</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div class="row"><div class="seg" data-tabs></div><input type="search" data-q data-nodirty placeholder="이름으로 찾기" aria-label="이름으로 찾기" style="flex:1;min-width:150px"></div><div class="pplist" data-list style="margin-top:8px"></div>`
    );
    const rows = () => (S.tab === 'mon' ? monRows() : whoRows());
    const draw = () => {
      if (!md.isConnected) return;
      $('[data-tabs]', md).innerHTML = Object.entries(TABS)
        .filter(([k]) => k !== 'mon' || isD4())
        .map(([k, n]) => `<button type="button" data-tab="${k}" class="${S.tab === k ? 'on' : ''}">${n}</button>`)
        .join('');
      $('[data-q]', md).hidden = S.tab === 'own';
      const q = S.q.trim().toLowerCase();
      const L = S.tab === 'own' ? [] : rows().filter(r => !q || String(r.n).toLowerCase().includes(q));
      const empty = S.tab === 'mon' ? (U.mons ? U.err || '찾는 몬스터가 없어요.' : '몬스터를 받는 중…') : '찾는 인물이 없어요.';
      $('[data-list]', md).innerHTML =
        S.tab === 'own'
          ? Object.entries(MARKS)
              .map(([k, x]) => rowHtml({ key: 'own|' + k, t: k, n: x.n + ' 표식', sub: '아이콘만 놓고 이름 · 그림은 나중에 적어요' }))
              .join('')
          : L.slice(0, LIST_MAX).map(rowHtml).join('') || `<p class="small dim">${esc(empty)}</p>`;
    };
    draw();
    if (S.tab === 'mon') loadMons().then(draw);
    $('[data-q]', md).oninput = e => {
      S.q = e.target.value;
      draw();
    };
    md.addEventListener('click', e => {
      const tab = e.target.closest('[data-tab]');
      const row = e.target.closest('[data-k]');
      if (tab) {
        S.tab = tab.dataset.tab;
        draw();
      } else if (row) choose(row.dataset.k, rows);
    });
  }
  /* 글자로 든 그림(data:)은 저장소에 올려 주소로 바꾼다 — 표식 문서가 무거워지지 않게 */
  async function hosted(img) {
    if (!String(img || '').startsWith('data:')) return img || '';
    return N().upload(await (await fetch(img)).blob(), 'face', 'mark');
  }
  /* 배경 없는 스탠딩인가: 위쪽 두 귀퉁이가 비어 있으면 그렇게 본다 */
  async function isCutout(url) {
    if (!url) return false;
    try {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.src = url;
      await im.decode();
      const cv = Object.assign(document.createElement('canvas'), { width: 24, height: 24 });
      const g = cv.getContext('2d');
      g.drawImage(im, 0, 0, 24, 24);
      return [1, 22].every(x => g.getImageData(x, 1, 1, 1).data[3] < 30);
    } catch (e) {
      return false;
    }
  }
  /* 인물은 배경 없는 스탠딩이 있으면 그것으로, 없으면 얼굴 그림으로 세운다 */
  async function whoPic(r) {
    for (const url of [r.st, r.img]) if (await isCutout(url)) return { img: await hosted(url), cut: true };
    return { img: await hosted(r.img || r.st), cut: false };
  }
  async function monPic(id) {
    try {
      return await hosted(((await N().DBS().d4MonPics([id]))[0] || {}).img);
    } catch (e) {
      N().toast('몬스터 그림은 못 가져왔어요 — 고치기에서 올려 주세요');
      return '';
    }
  }
  async function choose(key, rows) {
    const [from, ...rest] = key.split('|');
    const id = rest.join('|');
    const r = from === 'own' ? { t: id, n: '' } : rows().find(x => x.key === key);
    if (!r) return;
    N().closeModal();
    const src = { mon: { mon: id }, who: { who: id } }[from];
    U.carry = '';
    U.place = { t: r.t, n: r.n || '', d: '', src, ...(from === 'mon' ? { img: await monPic(id) } : await whoPic(r)) };
    N().render();
  }

  /* ----- 고치기 창 ----- */
  function edit(id) {
    const d = N().data('mark', id);
    if (!d) return;
    let img = d.img || '';
    const md = N().openModal(`<div class="mhead"><h2>표식 고치기</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <div class="mrow"><label class="lbl" style="grid-column:span 2">이름 <small class="dim">(공개하면 PL 에게도 보여요 · 비우면 아이콘만)</small><input type="text" data-f="n" value="${esc(d.n || '')}"></label><label class="lbl">갈래<select data-f="t">${Object.entries(
     MARKS
   )
     .map(([k, x]) => `<option value="${k}" ${k === d.t ? 'selected' : ''}>${x.n}</option>`)
     .join('')}</select></label><label class="lbl">공개${N().visSelect(N().doc('mark', id).vis, 'mkVis')}</label></div>
   <label class="lbl">한 줄 <small class="dim">(공개하면 PL 에게도 보여요)</small><input type="text" data-f="d" value="${esc(d.d || '')}"></label>
   <div class="sec">그림 <small class="dim">(없으면 갈래 아이콘이 떠요 · 인물은 배경 없는 스탠딩을 올리면 그 모양대로 서요)</small></div><div class="row"><div class="updz" data-pic style="width:170px"><div class="pv"></div><b>＋ 그림 올리기</b></div><button type="button" class="btn sm ghost" data-nopic>그림 빼기</button></div>
   <label class="lbl">GM 메모 <small class="dim">(GM 에게만)</small><textarea rows="3" data-memo>${esc(secOf(id).t || '')}</textarea></label>
   <div class="row" style="margin-top:12px"><span class="sp"></span><button type="button" class="btn pri" data-ok>저장</button></div>`);
    const show = () => ($('.pv', md).style.backgroundImage = img ? `url('${cssu(img)}')` : '');
    show();
    N().bindDrop($('[data-pic]', md), async fs => {
      try {
        img = await N().upload(fs[0], 'face', 'mark');
        show();
      } catch (e) {
        N().toast('올리기 실패: ' + e.message);
      }
    });
    $('[data-nopic]', md).onclick = () => {
      img = '';
      show();
    };
    $('[data-ok]', md).onclick = async () => {
      const now = N().clone(N().data('mark', id));
      $$('[data-f]', md).forEach(x => (now[x.dataset.f] = x.value.trim()));
      const memo = $('[data-memo]', md).value.trim();
      if (memo !== (secOf(id).t || '')) await N().put('sec', 'mark:' + id, Object.assign({}, secOf(id), { t: memo }), 'gm');
      await N().put('mark', id, Object.assign(now, { img, cut: await isCutout(img) }), $('#mkVis', md).value);
      N().closeModal();
      N().render();
    };
  }
  function openSrc(id) {
    const s = secOf(id);
    if (s.who) return N().MOD.map.openPerson(s.who);
    window.NT_D4F.open({ title: '몬스터 · ' + ((N().data('mark', id) || {}).n || ''), q: '?mon=' + encodeURIComponent(s.mon), gone: true });
  }

  /* ----- 단추 · 메뉴 ----- */
  function carry(id) {
    U.carry = id;
    U.place = null;
    MAP().pop(null);
  }
  const cancel = () => {
    U.place = null;
    U.carry = '';
    N().render();
  };
  const ACT = { pick, cancel, carry, vis: flip, edit, del: erase, src: openSrc, pop: id => MAP().pop({ k: 'mark', id }) };
  const GM_ONLY = a => a !== 'pop';
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-mk]');
    if (!b) return;
    const [a, id] = b.dataset.mk.split('|');
    if (N().gm() || !GM_ONLY(a)) ACT[a](id);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && held()) cancel();
  });
  const ctx = (id, visItems) =>
    N().gm()
      ? [
          { t: '옮기기', on: () => carry(id) },
          { t: '고치기', on: () => edit(id) },
          '-',
          ...visItems('mark', id),
          '-',
          { t: '🗑 지우기', danger: true, on: () => erase(id) }
        ]
      : [{ t: '자세히', on: () => ACT.pop(id) }];
  window.NT_MAP_MARK = { layer, listHtml, popHtml, toolBtn, placeNote, placing: () => !!held(), drop, move, ctx, forget, refit };
})();
