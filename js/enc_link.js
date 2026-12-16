/* ---------- 지도의 장소 · 구역 ↔ 4판 제작기 조우 ----------
   12-16 망령 「지역마다 배치한 조우랑 연결하는 기능은?」: 장소와 구역에 조우를 여럿 잇고, 누르면 노트 안에서 조우 창(js/d4_encview.js)이 열린다
     · 12-16 망령 「눌렀을 때 세션 노트 조우가 아니라 제작기로 바로 가버리네」: 이름 · 난이도는 제작기 목록(NT_D4E)의 지금 값, 지워진 조우는 보이지 않는다
     · 조우 이름은 스포일러라 GM 만 보는 sec 에만 둔다: 장소 = sec 'spot:<id>'.enc, 구역 = sec 'map:<지도>'.zones[].enc — [{id, n 이름}]
     · 자리 열쇠(key): 's|<장소 id>' 또는 'z|<지도 id>|<구역 id>'. 구역에 직접 잇는 것은 장소가 정해지지 않은 조우(떠도는 무리 따위) */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, $$, esc } = window.NT;

  /* 12-16 4판 도안: 화에도 조우를 잇는다 — 자리 열쇠 'e|<사건 id>|<화 id>', 값은 화의 enc. 도안 문서는 통째로 GM 만 보는 것이라 거기에 둔다. 사건 '_x' = 여유 칸(blue main) */
  const epDoc = arc => (arc === '_x' ? ['blue', 'main'] : ['arcs', arc]);
  const epIn = (d, arc, ep) => ((arc === '_x' ? d.extra : d.eps) || []).find(e => e.id === ep);
  const secOf = key => {
    const [k, a] = key.split('|');
    return k === 's' ? 'spot:' + a : 'map:' + a;
  };
  function rowsOf(key) {
    if (!N().gm()) return [];
    if (key[0] === 'e') {
      const [, arc, ep] = key.split('|');
      return (epIn(N().data(...epDoc(arc)) || {}, arc, ep) || {}).enc || [];
    }
    const d = N().data('sec', secOf(key)) || {};
    if (key[0] === 's') return d.enc || [];
    return ((d.zones || []).find(z => z.id === key.split('|')[2]) || {}).enc || [];
  }
  async function setRows(key, rows) {
    if (key[0] === 'e') {
      const [, arc, ep] = key.split('|');
      return N().patch(...epDoc(arc), d => void (epIn(d, arc, ep).enc = rows));
    }
    const id = secOf(key);
    if (key[0] === 'z') return N().patch('sec', id, d => void (d.zones.find(z => z.id === key.split('|')[2]).enc = rows));
    const d = Object.assign({ t: '' }, N().clone(N().data('sec', id) || {}), { enc: rows });
    return N().put('sec', id, d, 'gm');
  }
  /* 조우는 4판 것 — 12-16 룰 시스템에 「D&D 4판」이 생겨, 그 캠페인에서만 잇는다(이미 이은 것은 어디서나 보인다) */
  const usable = () => N().gm() && N().sysOf() === 'dnd4e';

  /* ----- 보이는 것 ----- */
  const E = () => window.NT_D4E;
  /* 제작기 목록을 아직 안 읽었으면 읽게 하고, 그동안은 이을 때 적어 둔 이름으로 보인다 */
  function live(r) {
    if (!E().M.at) {
      E().ensure();
      return r;
    }
    return E().find(r.id) || (E().M.err ? r : null);
  }
  const shown = rows => rows.map(live).filter(Boolean);
  const link = r => `<button type="button" class="linkbtn" data-d4enc="${esc(r.id)}">${esc(r.n || '이름 없는 조우')}</button>`;
  const row = (key, r) =>
    `<li>${link(r)} <button type="button" class="btn xs ghost" data-enc="off" data-ekey="${esc(key)}" data-eid="${esc(r.id)}" title="잇기를 풀어요 (조우는 그대로)" aria-label="${esc(r.n || '')} 잇기 풀기">✕</button></li>`;
  function html(key) {
    const L = shown(rowsOf(key));
    if (!L.length && !usable()) return '';
    return `<div class="sec">조우 <small class="dim">GM만</small> <button type="button" class="btn xs ghost" data-enc="pick" data-ekey="${esc(key)}">＋ 조우 잇기</button></div>${L.length ? `<ul class="lnk">${L.map(r => row(key, r)).join('')}</ul>` : ''}`;
  }
  /* 구역 칸: 구역에 직접 이은 것 + 안의 장소에 이은 것 */
  function zoneHtml(key, spots) {
    const L = spots.flatMap(s => shown(rowsOf('s|' + s.id)).map(r => `<li>${link(r)} <small class="dim">${esc(s.name || '장소')}</small></li>`));
    return html(key) + (L.length ? `<ul class="lnk">${L.join('')}</ul>` : '');
  }
  const count = (key, spots) => new Set(shown([rowsOf(key), ...spots.map(s => rowsOf('s|' + s.id))].flat()).map(r => r.id)).size;
  const popHtml = spot => {
    const key = 's|' + spot;
    const L = shown(rowsOf(key));
    if (!L.length && !usable()) return '';
    const item = r => {
      const lv = (r.sum || {}).lv;
      return `<li><button type="button" data-d4enc="${esc(r.id)}" class="${E().isDone(r.id) ? 'done' : ''}"><b>${esc(r.n || '이름 없는 조우')}</b>${lv ? `<small>${lv}레벨</small>` : ''}${E().diffTag(r)}</button></li>`;
    };
    return `<div class="mpenc"><div class="hd">조우 <button type="button" data-enc="pick" data-ekey="${esc(key)}">＋ 잇기</button></div>${L.length ? `<ul>${L.map(item).join('')}</ul>` : ''}</div>`;
  };

  /* ----- 고르는 창 ----- */
  const pathOf = (F, id) => {
    const out = [];
    for (let f = F[id], i = 0; f && i < 9; f = F[f.p], i++) out.unshift(f.n);
    return out.join(' › ');
  };
  function groups(list, folds) {
    const F = Object.fromEntries(folds.map(f => [f.id, f.data]));
    const G = {};
    for (const e of list) (G[pathOf(F, e.f)] = G[pathOf(F, e.f)] || []).push(e);
    const ko = (a, b) => a.localeCompare(b, 'ko', { numeric: true });
    return Object.keys(G)
      .sort((a, b) => !a - !b || ko(a, b))
      .map(k => [k || '폴더에 안 넣은 조우', G[k].sort((a, b) => ko(a.n || '', b.n || ''))]);
  }
  async function pick(key) {
    const md = N().openModal(
      `<div class="mhead"><h2>조우 잇기</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div class="encpk"><p class="dim">조우 목록을 불러오는 중…</p></div>`
    );
    const box = $('.encpk', md);
    let list;
    let folds;
    try {
      [list, folds] = await Promise.all([N().DBS().encIndex(), N().DBS().makerDocs('dnd4e_encfold')]);
    } catch (e) {
      box.innerHTML = `<p>조우 목록을 불러오지 못했어요: ${esc(e.message)}</p>`;
      return;
    }
    const on = new Set(rowsOf(key).map(r => r.id));
    const item = e =>
      `<label class="chkl" data-nm="${esc((e.n || '').toLowerCase())}"><input type="checkbox" value="${esc(e.id)}" ${on.has(e.id) ? 'checked' : ''}> <span>${esc(e.n || '이름 없는 조우')}</span>${e.lv ? ` <small class="dim">일행 ${esc(e.lv)}레벨</small>` : ''}</label>`;
    box.innerHTML = `<input type="text" data-q placeholder="조우 이름으로 찾기" aria-label="조우 이름으로 찾기"><div class="encls">${
      groups(list, folds)
        .map(([n, L]) => `<section><div class="sec">${esc(n)}</div>${L.map(item).join('')}</section>`)
        .join('') || '<p class="dim">4판 제작기에 저장한 조우가 없어요.</p>'
    }</div><div class="row"><button class="btn ghost" data-mk>＋ 새 조우 만들어 잇기</button><span class="sp"></span><button class="btn pri" data-ok>저장</button></div>`;
    $('[data-mk]', box).onclick = () => E().create(null, id => setRows(key, [...rowsOf(key), { id, n: '' }]).then(() => N().render()));
    $('[data-q]', box).oninput = e => {
      const q = e.target.value.trim().toLowerCase();
      $$('label[data-nm]', box).forEach(l => (l.hidden = !l.dataset.nm.includes(q)));
      $$('section', box).forEach(s => (s.hidden = !$$('label:not([hidden])', s).length));
    };
    $('[data-ok]', box).onclick = async () => {
      const ids = $$('input:checked', box).map(x => x.value);
      /* 목록에 없는 것(지운 조우)은 저장할 때 빠진다 */
      const rows = groups(list, folds)
        .flatMap(([, L]) => L)
        .filter(e => ids.includes(e.id))
        .map(e => ({ id: e.id, n: e.n || '' }));
      await setRows(key, rows);
      N().closeModal();
      N().render();
      N().toast(rows.length ? `조우 ${rows.length}개를 이었어요` : '이은 조우가 없어요');
    };
  }
  async function off(key, id) {
    const before = N().clone(rowsOf(key));
    await setRows(
      key,
      before.filter(r => r.id !== id)
    );
    N().render();
    N().toast('조우 잇기를 풀었어요', { undo: () => setRows(key, before).then(() => N().render()) });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-enc]');
    if (!b) return;
    if (b.dataset.enc === 'pick') pick(b.dataset.ekey);
    else off(b.dataset.ekey, b.dataset.eid);
  });
  window.NT_ENC = { html, zoneHtml, popHtml, count, rowsOf };
})();
