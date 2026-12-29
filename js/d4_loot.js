/* ---------- D&D 4판 보물 (12-16 망령 「디자인이랑 기능은 전체적으로 4판에 맞춰 손보도록」) ----------
   화면 d4loot: GM 이 놓아둘 보물을 미리 적어 두고, 파티가 얻으면 「얻음」으로 넘긴다.
   kind 'd4loot' {n 이름, t 'item'|'arma'|'gold'|'etc', lv 물품 레벨, gp 금화, d 설명, where 있는 곳, to 가진 사람(pc id), got 얻은 때, order}
   아직 안 얻은 것은 공개 설정 「GM만」, 얻은 것은 「모두」 — PL 에게는 얻은 것만 간다. */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, $$, esc } = window.NT;
  const CRAFT = () => window.NT_D4CRAFT; /* 재료 · 대장간 두 칸(js/d4_craft.js) */
  const KINDS = [
    ['item', '마법 물품'],
    ['arma', '아르마'],
    ['gold', '금화'],
    ['etc', '그 밖']
  ];
  const kindName = Object.fromEntries(KINDS);
  const all = () =>
    N()
      .list('d4loot')
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  const pcName = id => (N().data('pc', id) || {}).name || '';
  const gold = L => L.reduce((n, x) => n + (+x.gp || 0), 0);

  function row(x) {
    const G = N().gm();
    const bits = [x.t === 'item' && x.lv ? x.lv + '레벨' : '', +x.gp ? (+x.gp).toLocaleString() + ' gp' : '', x.got ? '' : x.where].filter(Boolean);
    return `<li class="d4lt t-${x.t}" data-id="${esc(x.id)}"><span class="k">${kindName[x.t] || ''}</span><div><b>${esc(x.n || (x.t === 'gold' ? '금화' : '이름 없음'))}</b><small>${esc(bits.join(' · '))}</small>${x.d ? `<p class="pre">${esc(x.d)}</p>` : ''}</div>${x.got && x.to ? `<span class="to">${esc(pcName(x.to))}</span>` : ''}${
      G
        ? `<span class="ac">${x.got ? '' : `<button type="button" class="btn xs pri" data-l="got">얻음</button>`}<button type="button" class="btn xs ghost" data-l="edit">고치기</button></span>`
        : ''
    }</li>`;
  }
  const listHtml = (title, L, none) =>
    `<section class="d4box"><h3>${title} <small>${L.length}</small></h3>${L.length ? `<ul class="d4lts">${L.map(row).join('')}</ul>` : `<p class="dim small">${none}</p>`}</section>`;
  function render(el) {
    const L = all();
    const got = L.filter(x => x.got);
    const rest = L.filter(x => !x.got);
    const G = N().gm();
    el.innerHTML = `<div class="toolbar"><h2>보물</h2><span class="note">얻은 금화 ${gold(got).toLocaleString()} gp · 물품 ${got.filter(x => x.t === 'item').length}개</span><span class="sp"></span>${G ? '<button type="button" class="btn sm pri" data-l="new">＋ 보물</button>' : ''}</div>
   <div class="d4cols even">${G ? `<div>${listHtml('놓아둔 보물 <span class="visb gm">🔒 GM</span>', rest, '조우나 장소에 숨겨 둘 보물을 적어 두세요. 얻기 전까지 PL 에게는 보이지 않아요.')}</div>` : ''}<div>${listHtml('얻은 보물', got, '아직 얻은 보물이 없어요.')}</div></div>${CRAFT().html()}`;
    el.addEventListener('submit', e => CRAFT().submit(e));
    el.addEventListener('click', e => {
      if (CRAFT().click(e)) return;
      const b = e.target.closest('[data-l]');
      if (!b) return;
      const id = (b.closest('[data-id]') || { dataset: {} }).dataset.id;
      if (b.dataset.l === 'got') gotModal(id);
      else editModal(id);
    });
  }
  const pcOpts = cur =>
    `<option value="">파티 공동</option>${N()
      .list('pc')
      .map(p => `<option value="${esc(p.id)}" ${p.id === cur ? 'selected' : ''}>${esc(p.name || '')}</option>`)
      .join('')}`;
  const save = (id, d) => N().put('d4loot', id, d, d.got ? 'pub' : 'gm');

  function gotModal(id) {
    const x = N().data('d4loot', id);
    const md = N().openModal(
      `<div class="mhead"><h2>${esc(x.n || '금화')} 얻음</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><label class="lbl">누가 갖나요?<select data-to>${pcOpts(x.to)}</select></label><p class="small dim">저장하면 PL 에게도 보이고, 「있는 곳」 메모는 지워져요.</p><div class="row"><span class="sp"></span><button class="btn pri" data-ok>얻음으로</button></div>`
    );
    $('[data-ok]', md).onclick = async () => {
      await save(id, Object.assign({}, x, { to: $('[data-to]', md).value, got: Date.now(), where: '' }));
      N().closeModal();
      N().render();
      N().toast('파티가 얻은 보물로 옮겼어요', { undo: () => save(id, x).then(() => N().render()) });
    };
  }
  function editModal(id) {
    const x = id ? N().data('d4loot', id) : { t: 'item', order: all().length };
    const f = (k, l, attr) =>
      `<label class="lbl">${l}<input data-f="${k}" value="${esc(x[k] == null ? '' : x[k])}" ${attr || 'type="text"'}></label>`;
    const md = N().openModal(
      `<div class="mhead"><h2>${id ? '보물 고치기' : '새 보물'}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
    <div class="mrow"><label class="lbl">종류<select data-f="t">${KINDS.map(([k, l]) => `<option value="${k}" ${k === x.t ? 'selected' : ''}>${l}</option>`).join('')}</select></label>${f('n', '이름')}</div>
    <div class="mrow">${f('lv', '물품 레벨', 'type="number" min="0" max="30"')}${f('gp', '금화 (gp)', 'type="number" min="0"')}</div>
    ${x.got ? `<label class="lbl">가진 사람<select data-f="to">${pcOpts(x.to)}</select></label>` : f('where', '있는 곳 (조우 · 장소)')}
    <label class="lbl">설명 <small>${x.got ? 'PL 에게도 보여요' : '얻으면 PL 에게도 보여요'}</small><textarea data-f="d" rows="4">${esc(x.d || '')}</textarea></label>
    <div class="row" style="margin-top:10px">${id ? `<button class="btn ghost danger" data-del>지우기</button>${x.got ? '<button class="btn ghost" data-back>얻지 않은 것으로</button>' : ''}` : ''}<span class="sp"></span><button class="btn pri" data-ok>저장</button></div>`
    );
    const done = t => {
      N().closeModal();
      N().render();
      if (t) N().toast(t);
    };
    $('[data-ok]', md).onclick = async () => {
      const d = Object.assign({}, x);
      $$('[data-f]', md).forEach(i => (d[i.dataset.f] = i.type === 'number' ? +i.value || 0 : i.value.trim()));
      await save(id || N().uid('lt'), d);
      done('저장했어요');
    };
    if (!id) return;
    $('[data-del]', md).onclick = async () => {
      await N().del('d4loot', id);
      N().closeModal();
      N().render();
      N().toastUndo('보물을 지웠어요');
    };
    const back = $('[data-back]', md);
    if (back)
      back.onclick = async () => {
        await save(id, Object.assign({}, x, { got: 0, to: '' }));
        done('놓아둔 보물로 되돌렸어요');
      };
  }
  N().MOD.d4loot = { render };
})();
