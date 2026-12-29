/* ---------- D&D 4판 재료 · 대장간 (12-29 망령 「잡고나서 재료로 뭔가 장비 만들기」 · 「마을 성장 보상은 아르마 강화/추가로 할 것 같아」) ----------
   보물 화면(js/d4_loot.js) 아래의 두 칸. 따로 장비를 두지 않고 아르마로만 준다 — 새 아르마를 가방에 넣거나, 가진 아르마를 강화판으로 바꾼다.
   · 재료: kind 'd4mats' id 'bag' {l: [{n 이름, q 수}], seen: [한 번이라도 얻은 이름]} — 맵툴 「재료 주머니」의 글(「비늘 2, 큰 이빨 1」)을 그대로 붙여 넣는다. 모두에게 보인다.
   · 도안: kind 'd4recipe' {k 'new'|'up', res 만들 아르마 id, resN 그 이름(소식 · 휴지통에 보임), from 강화 전 아르마 id, mats 「비늘 2, 큰 이빨 1」, fac 마을 시설 id, lv 시설 단계, lim 몇 번까지(0 = 끝없이), made 만든 수, seen 공개를 한 번 정했음, d 한 줄 이야기, order}
     처음에는 GM 만 본다. 마을 시설이 그 단계에 닿으면 저절로 공개되고(sync — js/town_ui.js · js/town_quest.js 가 부른다), 손으로도 바꾼다.
   · 만들기(GM): 제작기 시트의 가방에 넣거나(ARMA_OPS bag) 강화판으로 바꾸고(up), 재료를 빼고, 「얻은 보물」에 적는다. 무르기까지 한 벌(craft · undo).
   아르마 자체를 만들고 고치는 칸은 js/d4_arma.js(제작기 것) 하나뿐이다. */
'use strict';
(() => {
  const N = () => window.NT;
  const D = () => window.NT_D4;
  const A = () => window.NT_D4ARMA;
  const { $, $$, esc } = window.NT;
  const BAG = 'bag';
  const KINDS = [
    ['new', '새 아르마'],
    ['up', '강화']
  ];

  /* ----- 재료 ----- */
  /* 「비늘 2, 큰 이빨 1개, 비늘」 → [{n:'비늘', q:3}, {n:'큰 이빨', q:1}] */
  function parse(text) {
    const by = {};
    String(text || '')
      .split(/[,·\n]/)
      .map(x => /^\s*(.+?)(?:\s*[x×]?\s*(\d+)\s*개?)?\s*$/.exec(x))
      .filter(Boolean)
      .forEach(m => (by[m[1]] = (by[m[1]] || 0) + (m[2] ? +m[2] : 1)));
    return Object.entries(by).map(([n, q]) => ({ n, q }));
  }
  const toText = L => L.map(x => `${x.n} ${x.q}`).join(', ');
  const bag = () => (N().data('d4mats', BAG) || {}).l || [];
  const seenMats = () => (N().data('d4mats', BAG) || {}).seen || [];
  const have = name => (bag().find(x => x.n === name) || {}).q || 0;
  /* by 만큼 더하거나(+1) 뺀다(-1). 0 이 된 것은 사라진다 */
  function moveMats(list, by) {
    const L = bag().map(x => Object.assign({}, x));
    list.forEach(x => {
      const it = L.find(y => y.n === x.n);
      if (it) it.q += x.q * by;
      else if (by > 0) L.push({ n: x.n, q: x.q });
    });
    const seen = [...new Set(seenMats().concat(L.map(x => x.n)))];
    return N().put('d4mats', BAG, { l: L.filter(x => x.q > 0), seen }, 'pub');
  }

  /* ----- 도안 ----- */
  const recipes = () =>
    N()
      .list('d4recipe')
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  /* 시설은 마을 문서에서 찾는다. 단계를 다 못 지었으면 잠김 */
  function facOf(r) {
    for (const t of N().list('town')) {
      const f = (t.fac || []).find(x => x.id === r.fac);
      if (f) return { n: f.n, lv: f.lv || 0, town: t };
    }
    return null;
  }
  const setVis = (id, vis) => N().put('d4recipe', id, Object.assign({}, N().data('d4recipe', id), { seen: 1 }), vis);
  const needOf = r => parse(r.mats).map(x => Object.assign(x, { have: have(x.n) }));
  const spent = r => +r.lim > 0 && (r.made || 0) >= +r.lim;
  function stateOf(r) {
    const f = r.fac && facOf(r);
    const shut = !!r.fac && (!f || f.lv < (+r.lv || 1));
    const lack = needOf(r).filter(x => x.have < x.q);
    return { f, shut, lack, spent: spent(r), ok: !shut && !lack.length && !spent(r) && !!A().find(r.res) };
  }

  /* ----- 그리기 ----- */
  const btn = (act, label, cls, title) =>
    `<button type="button" class="btn xs ${cls || 'ghost'}" data-cf="${act}"${title ? ` title="${esc(title)}"` : ''}>${label}</button>`;
  function matsBox() {
    const G = N().gm();
    const L = bag();
    const chip = x =>
      `<li data-mat="${esc(x.n)}"><b>${esc(x.n)}</b>${G ? btn('less', '−', 'ghost', '하나 빼기') : ''}<em>${x.q}</em>${G ? btn('more', '+', 'ghost', '하나 더하기') : ''}</li>`;
    const add = G
      ? `<form class="d4cf-add" data-cf-add><input type="text" placeholder="비늘 2, 큰 이빨 1" aria-label="넣을 재료"><button class="btn sm pri">재료 넣기</button></form><p class="dim small">맵툴 사냥 판의 「재료 주머니」에 나오는 글을 그대로 붙여 넣어도 돼요.</p>`
      : '';
    return `<section class="d4box"><h3>재료 <small>${L.reduce((n, x) => n + x.q, 0)}</small></h3>${L.length ? `<ul class="d4cf-mats">${L.map(chip).join('')}</ul>` : '<p class="dim small">아직 모은 재료가 없어요. 큰 짐승을 잡거나 부위를 깨면 얻어요.</p>'}${add}</section>`;
  }
  function needHtml(r, s) {
    const mats = needOf(r).map(x => `<span class="${x.have < x.q ? 'no' : 'ok'}">${esc(x.n)} <b>${Math.min(x.have, 99)}/${x.q}</b></span>`);
    const where = r.fac ? `<span class="${s.shut ? 'no' : 'ok'} at">${esc(s.f ? s.f.n : '없는 시설')} ${+r.lv || 1}단계</span>` : '';
    return where + mats.join('') + (r.lim ? `<span class="lim">${r.made ? `${r.lim}개 가운데 ${r.made}개 만듦` : `${r.lim}개까지`}</span>` : '');
  }
  function gmTools(r, s) {
    const pub = r._vis !== 'gm';
    return `<span class="ac">${btn('vis', pub ? '공개' : '🔒 GM', 'ghost', pub ? '누르면 GM 만 보게 해요' : '누르면 PL 에게도 보여요')}${btn('edit', '고치기')}${btn('make', r.k === 'up' ? '강화하기' : needOf(r).length ? '만들기' : '주기', s.ok ? 'pri' : 'ghost', s.ok ? '' : '모자란 것이 있어도 GM 은 할 수 있어요')}</span>`;
  }
  function recipeHtml(r) {
    const d = A().find(r.res);
    const base = r.k === 'up' && A().find(r.from);
    const s = stateOf(r);
    const name = d ? d.el.n : A().ready() ? '지워졌거나 볼 수 없는 아르마' : '…';
    return `<li class="d4cf${s.ok ? ' ok' : ''}${s.shut || s.spent ? ' off' : ''}" data-id="${esc(r.id)}">${d ? A().pic(d.el.img, 'd4cf-i') : ''}<div class="bd"><h4><span class="kd ${r.k}">${r.k === 'up' ? '강화' : '새 아르마'}</span><b>${esc(name)}</b>${d ? A().kindTag(d) : ''}</h4>${base ? `<small>「${esc(base.el.n)}」 → 「${esc(name)}」</small>` : ''}${d ? `<p>${esc(A().effect(d.el))}</p>` : ''}${r.d ? `<p class="fl">${esc(r.d)}</p>` : ''}<div class="need">${needHtml(r, s)}</div></div>${N().gm() ? gmTools(r, s) : ''}</li>`;
  }
  const GROUPS = ['지금 할 수 있어요', '재료가 모자라요', '마을이 더 자라야 해요', '다 만들었어요'];
  const groupOf = s => (s.spent ? 3 : s.shut ? 2 : s.lack.length ? 1 : 0);
  function recipeBox() {
    const G = N().gm();
    const L = recipes();
    if (!G && !L.length) return '';
    const by = GROUPS.map(() => []);
    L.forEach(r => by[groupOf(stateOf(r))].push(r));
    const body =
      GROUPS.map((n, i) =>
        by[i].length ? `<h4 class="d4cf-g">${n} <small>${by[i].length}</small></h4><ul class="d4cfs">${by[i].map(recipeHtml).join('')}</ul>` : ''
      ).join('') || '<p class="dim small">새 아르마나 강화판의 도안을 적어 두면, 재료가 모이고 마을이 자랐을 때 여기서 바로 줄 수 있어요.</p>';
    return `<section class="d4box"><h3>아르마 만들기 · 강화 <small>${L.length}</small>${G ? '<button type="button" class="btn xs pri" data-cf="new">＋ 도안</button>' : ''}</h3>${G ? '' : '<p class="dim small">만들고 싶은 것이 있으면 GM 에게 말해 주세요. 받은 아르마는 시트의 가방에 들어가요.</p>'}${body}</section>`;
  }
  /* 보물 화면 아래에 붙는 두 칸 */
  function html() {
    if (!A().ready())
      A()
        .load()
        .then(() => N().render());
    return matsBox() + recipeBox();
  }

  /* ----- 마을 화면에 붙는 것 ----- */
  /* 시설의 그 단계에서 열리는 아르마 — 마을 시설 카드의 단계 줄 밑에 */
  function stageHtml(facId, lv) {
    const L = recipes().filter(r => r.fac === facId && (+r.lv || 1) === lv);
    if (!L.length) return '';
    if (!A().ready())
      A()
        .load()
        .then(() => N().render());
    return `<span class="tw-arma">${L.map(r => {
      const d = A().find(r.res);
      return d ? `<i class="${r.k}">${A().pic(d.el.img, 'd4ar-ic')}${r.k === 'up' ? '강화' : '새 아르마'} · ${esc(d.el.n)}</i>` : '';
    }).join('')}</span>`;
  }
  /* 시설이 자랐거나 재료를 얻었다: 그 단계까지의 도안을 PL 에게도 보인다. 아직 못 본 재료가 드는 도안은 두었다가(만날 짐승이 미리 새지 않게) 그 재료를 다 본 뒤에 연다. 돌려주는 것 {say 알림에 붙일 말, back 되돌리기} 한 번 열었거나 GM 이 손으로 가린 것(seen)은 다시 건드리지 않고, 마을이 아직 GM 만 보는 것이면 그대로 둔다 */
  async function sync() {
    const known = seenMats();
    const L = (N().gm() ? recipes() : []).filter(r => {
      const f = r._vis === 'gm' && !r.seen && r.fac && facOf(r);
      return f && f.town._vis !== 'gm' && f.lv >= (+r.lv || 1) && parse(r.mats).every(x => known.includes(x.n));
    });
    await Promise.all(L.map(r => setVis(r.id, 'pub')));
    return {
      say: L.length ? ` · 아르마 도안 ${L.length}개가 보물 탭에 열렸어요` : '',
      back: () => Promise.all(L.map(r => N().put('d4recipe', r.id, Object.assign({}, N().data('d4recipe', r.id), { seen: 0 }), 'gm')))
    };
  }

  /* ----- 만들기 ----- */
  const armaDo = async (pcId, op) => {
    const chId = D().chOf(N().data('pc', pcId));
    const res = await (await window.NT_D4F.api()).arma(chId, op, true);
    if (op && D().M.chars[chId]) D().M.chars[chId].sum = res.sum;
    return res.model;
  };
  const owns = (m, id) => m.worn.concat(m.bag).some(x => x.id === id);
  /* 줄 수 있는 사람들: 제작기 시트가 이어진 PC. 강화는 강화 전 것을 가진 사람만 */
  async function takers(r) {
    const out = [];
    for (const p of N().list('pc')) {
      if (!D().chOf(p)) {
        out.push({ id: p.id, n: p.name, why: '제작기 시트가 없어요' });
        continue;
      }
      const m = await armaDo(p.id, null);
      const why = owns(m, r.res) ? '이미 가지고 있어요' : r.k === 'up' && !owns(m, r.from) ? '강화할 것이 없어요' : '';
      out.push({ id: p.id, n: p.name, why });
    }
    return out;
  }
  async function craft(r, pcId) {
    const d = A().find(r.res);
    const took = needOf(r)
      .map(x => ({ n: x.n, q: Math.min(x.q, x.have) }))
      .filter(x => x.q);
    await armaDo(pcId, r.k === 'up' ? { k: 'up', from: r.from, id: r.res } : { k: 'bag', id: r.res });
    if (took.length) await moveMats(took, -1);
    await N().patch('d4recipe', r.id, x => void (x.made = (x.made || 0) + 1));
    const got = N().uid('lt');
    await N().put('d4loot', got, { t: 'arma', n: d.el.n, d: A().effect(d.el), to: pcId, got: Date.now(), where: '' }, 'pub');
    return { got, took };
  }
  /* 셋째 값 = craft 가 돌려준 {got 얻은 보물 id, took 실제로 뺀 재료} */
  async function undo(r, pcId, { got, took }) {
    await armaDo(pcId, r.k === 'up' ? { k: 'up', from: r.res, id: r.from } : { k: 'off', id: r.res });
    if (r.k !== 'up') await armaDo(pcId, { k: 'drop', id: r.res });
    if (took.length) await moveMats(took, 1);
    await N().patch('d4recipe', r.id, x => void (x.made = Math.max(0, (x.made || 0) - 1)));
    await N().del('d4loot', got);
    N().render();
  }
  async function makeModal(id) {
    await A().load();
    const r = Object.assign({}, N().data('d4recipe', id), { id });
    const d = A().find(r.res);
    if (!d) return N().toast('만들 아르마가 지워졌어요. 도안을 고쳐 주세요');
    const s = stateOf(r);
    const warn = [
      s.shut && '마을 시설이 아직 그 단계가 아니에요',
      s.lack.length && '모자란 재료: ' + s.lack.map(x => `${x.n} ${x.q - x.have}`).join(', '),
      s.spent && '정해 둔 횟수만큼 이미 만들었어요'
    ].filter(Boolean);
    const verb = r.k === 'up' ? '강화하기' : '만들기';
    const md = N().openModal(
      `<div class="mhead"><h2>${esc(d.el.n)} ${verb}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>${warn.map(x => `<p class="d4cf-warn">${esc(x)}</p>`).join('')}<div class="d4cf-mk">${A().pic(d.el.img, 'd4cf-i')}<p>${esc(A().effect(d.el))}</p></div><p class="small dim">${needOf(r).length ? `재료(${esc(toText(parse(r.mats)))})를 빼고, ` : ''}${r.k === 'up' ? '가진 것을 강화판으로 바꿔요. 끼고 있었다면 낀 채로 바뀌어요.' : '고른 사람의 가방에 넣어요.'}</p><div class="d4cf-who" data-who><p class="dim">제작기에서 시트를 읽는 중… 처음 한 번은 조금 걸려요.</p></div>`
    );
    let L;
    try {
      L = await takers(r);
    } catch (e) {
      $('[data-who]', md).innerHTML = `<p class="small">시트를 읽지 못했어요: ${esc(e.message)}</p>`;
      return;
    }
    $('[data-who]', md).innerHTML =
      L.map(
        p =>
          `<button type="button" class="btn" data-pc="${esc(p.id)}" ${p.why ? 'disabled' : ''}>${esc(p.n || '이름 없음')}${p.why ? `<small>${esc(p.why)}</small>` : ''}</button>`
      ).join('') || '<p class="dim small">PC 시트가 아직 없어요.</p>';
    md.addEventListener('click', async e => {
      const b = e.target.closest('[data-pc]');
      if (!b || b.disabled) return;
      $$('[data-pc]', md).forEach(x => (x.disabled = true));
      try {
        const made = await craft(r, b.dataset.pc);
        N().closeModal(true);
        N().render();
        N().toast(`「${d.el.n}」 — ${(N().data('pc', b.dataset.pc) || {}).name || ''}`, { undo: () => undo(r, b.dataset.pc, made) });
      } catch (x) {
        N().toast(x.message);
        N().closeModal(true);
      }
    });
  }

  /* ----- 도안 고치기 ----- */
  function facOpts(cur) {
    const L = N()
      .list('town')
      .flatMap(t => (t.fac || []).map(f => [f.id, f.n]));
    return `<option value="">시설과 상관없음</option>${L.map(([id, n]) => `<option value="${esc(id)}" ${id === cur ? 'selected' : ''}>${esc(n)}</option>`).join('')}`;
  }
  const armaOpts = (cur, none) =>
    `<option value="">${none}</option>${A()
      .camp()
      .map(d => `<option value="${esc(d.id)}" ${d.id === cur ? 'selected' : ''}>${esc(d.el.n)}</option>`)
      .join('')}`;
  /* 재료 이름 단추: 주머니와 다른 도안에 나온 이름 */
  function matNames() {
    const all = bag()
      .map(x => x.n)
      .concat(recipes().flatMap(r => parse(r.mats).map(x => x.n)));
    return [...new Set(all)];
  }
  function editHtml(r) {
    const names = matNames();
    return `<div class="mhead"><h2>${r.id ? '도안 고치기' : '새 도안'}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <div class="d4cf-seg">${KINDS.map(([k, n]) => `<label><input type="radio" name="cfk" value="${k}" ${r.k === k ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
   <label class="lbl d4cf-l" data-from ${r.k === 'up' ? '' : 'hidden'}>강화할 아르마<select data-f="from">${armaOpts(r.from, '고르세요')}</select></label>
   <div class="lbl d4cf-l">${r.k === 'up' ? '강화한 뒤의 아르마' : '만들어지는 아르마'}<div class="row"><select data-f="res" style="flex:1">${armaOpts(r.res, '고르세요')}</select><button type="button" class="btn" data-newarma>새로 만들기</button></div></div>
   <label class="lbl d4cf-l">드는 재료 <small>비우면 재료 없이 줘요 (마을이 자란 보상)</small><input type="text" data-f="mats" value="${esc(r.mats || '')}" placeholder="비늘 2, 큰 이빨 1"></label>
   ${names.length ? `<div class="d4cf-names">${names.map(n => `<button type="button" class="btn xs ghost" data-mname="${esc(n)}">+ ${esc(n)}</button>`).join('')}</div>` : ''}
   <div class="mrow"><label class="lbl d4cf-l">필요한 마을 시설<select data-f="fac">${facOpts(r.fac)}</select></label><label class="lbl d4cf-l">시설 단계<input type="number" min="1" max="9" data-f="lv" value="${+r.lv || 1}"></label><label class="lbl d4cf-l">몇 번까지 <small>0 = 끝없이</small><input type="number" min="0" max="99" data-f="lim" value="${+r.lim || 0}"></label></div>
   <label class="lbl d4cf-l">한 줄 이야기 <small>PL 에게도 보여요</small><input type="text" data-f="d" value="${esc(r.d || '')}" placeholder="장인이 비늘을 하나씩 두드려 이었다"></label>
   <div class="row" style="margin-top:10px">${r.id ? '<button class="btn ghost danger" data-del>지우기</button>' : ''}<span class="sp"></span><button class="btn pri" data-ok>저장</button></div>`;
  }
  /* draft = 고치던 것. 아르마를 새로 만들고 돌아올 때 이어서 연다 */
  async function editModal(id, draft) {
    await A().load();
    const r = draft || (id ? Object.assign({ id }, N().data('d4recipe', id)) : { k: 'new', lv: 1, lim: 1, order: recipes().length });
    const md = N().openModal(editHtml(r));
    const read = () => {
      $$('[data-f]', md).forEach(i => (r[i.dataset.f] = i.type === 'number' ? +i.value || 0 : i.value.trim()));
      return r;
    };
    md.addEventListener('change', e => {
      if (e.target.name !== 'cfk') return;
      read().k = e.target.value;
      editModal(id, r);
    });
    md.addEventListener('click', async e => {
      const m = e.target.closest('[data-mname]');
      const box = $('[data-f="mats"]', md);
      if (m) box.value = toText(parse(`${box.value},${m.dataset.mname}`));
      else if (e.target.closest('[data-newarma]')) newArma(id, read());
      else if (e.target.closest('[data-del]')) {
        await N().del('d4recipe', id);
        N().closeModal(true);
        N().render();
        N().toastUndo('도안을 지웠어요');
      } else if (e.target.closest('[data-ok]')) saveRecipe(id, read());
    });
  }
  /* 새 아르마(보상 전용)나, 강화할 아르마를 베낀 「이름 +1」 을 고치는 칸으로 연다. 저장하면 도안으로 돌아온다 */
  function newArma(id, r) {
    const base = r.k === 'up' && A().find(r.from);
    if (r.k === 'up' && !base) return N().toast('먼저 강화할 아르마를 골라 주세요');
    A().make(base ? A().upgradeOf(base.el) : A().rewardBlank(), out => {
      if (out) r.res = out.id;
      editModal(id, r);
    });
  }
  async function saveRecipe(id, r) {
    if (!r.res) return N().toast('어떤 아르마인지 골라 주세요');
    if (r.k === 'up' && (!r.from || r.from === r.res)) return N().toast('강화 전과 뒤의 아르마를 골라 주세요');
    const d = Object.assign({}, r, { mats: toText(parse(r.mats)), resN: (A().find(r.res) || { el: {} }).el.n || '' });
    if (d.k !== 'up') delete d.from;
    delete d.id;
    const was = id && N().doc('d4recipe', id);
    await N().put('d4recipe', id || N().uid('rc'), d, was ? was.vis : 'gm');
    N().closeModal(true);
    N().render();
    N().toast('저장했어요');
  }

  /* ----- 단추 ----- */
  async function stepMat(b, by) {
    await moveMats([{ n: b.closest('[data-mat]').dataset.mat, q: 1 }], by);
    N().render();
  }
  function click(e) {
    const b = e.target.closest('[data-cf]');
    if (!b) return false;
    const id = (b.closest('[data-id]') || { dataset: {} }).dataset.id;
    const run = {
      more: () => stepMat(b, 1),
      less: () => stepMat(b, -1),
      new: () => editModal(''),
      edit: () => editModal(id),
      make: () => makeModal(id),
      vis: async () => {
        await setVis(id, N().doc('d4recipe', id).vis === 'gm' ? 'pub' : 'gm');
        N().render();
      }
    }[b.dataset.cf];
    if (run) run();
    return !!run;
  }
  async function submit(e) {
    if (!e.target.matches('[data-cf-add]')) return;
    e.preventDefault();
    const L = parse($('input', e.target).value);
    if (!L.length) return;
    const before = N().data('d4mats', BAG) || { l: [] };
    await moveMats(L, 1);
    const arma = await sync();
    N().render();
    N().toast(`재료를 넣었어요: ${toText(L)}${arma.say}`, {
      undo: async () => {
        await N().put('d4mats', BAG, before, 'pub');
        await arma.back();
        N().render();
      },
      ms: 8000
    });
  }
  window.NT_D4CRAFT = { html, click, submit, stageHtml, sync };
})();
