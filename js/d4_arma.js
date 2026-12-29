/* ---------- D&D 4판 아르마 (12-19 망령 「제작기/세션노트에서 추가, 편집이 쉬웠으면 · PC들 UI에서 뭘 착용했는지 보기도 편하고」) ----------
   아르마 = 「운명의 대투기장」의 장비 카드. 무기 · 갑옷 · 목과 따로 슬롯에 낀다. 원본은 4판 제작기의 하우스룰 문서(kind dnd4e_house, id ID_HOUSE_ARMA_…).
   · 낀 것: 시트 요약 sum.arma {max, used, add, list[{id, n 이름, p 부위, s 슬롯, t 한 줄 효과, i 그림 주소}]} — 캐릭터 카드 · 시트 전투 칸 · 한 장 요약에 보인다.
   12-19 망령 「물론 제작기 창으로 보내버리면 안되는거 알지?」: 끼고 빼기 · 만들기 · 고치기는 모두 노트 안의 창. 계산 · 검사 · 저장만 숨겨 둔 제작기가 한다(NT_D4F.api → D4ENotes).
   · 끼고 빼기: 시트의 아르마 칸 「끼고 빼기」 — 슬롯 · 낀 것 · 가방 · 낄 수 있는 것(못 끼면 까닭).
   · 아르마 DB(GM): 12-19 망령 「데이터 탭에서 아르마도 전체적으로 보고 관리 · 세션 노트는 자료쪽 탭」 — 자료 탭의 「아르마」 화면(d4arma). */
'use strict';
(() => {
  const N = () => window.NT;
  const D = () => window.NT_D4;
  const { $, esc } = window.NT;
  const KIND = 'dnd4e_house';
  const M = { list: null, loading: null, err: '' };
  const U = { q: '', part: '', kind: '', scope: 'camp' };
  const PARTS = ['주 방어구', '보조 방어구', '공격성', '기동', '장식품'];
  const SCOPES = [
    ['camp', '이 캠페인 세팅 + 공통'],
    ['all', '모든 세팅'],
    ['common', '모든 세팅 공통만']
  ];

  /* M.list = [{id, el, set, by, at}] — 세팅을 가리지 않고 다 받는다(걸러 보기는 화면에서) */
  async function pull() {
    const docs = await N().DBS().makerDocs(KIND);
    M.list = docs
      .filter(x => /^ID_HOUSE_ARMA_/.test(x.id) && x.data && x.data.el && !x.data.off)
      .map(x => ({ id: x.id, el: x.data.el, set: x.data.set || '', by: x.data.by || '', at: x.data.at || 0 }))
      .sort((a, b) => (a.el.n < b.el.n ? -1 : 1));
    M.err = '';
  }
  function load(force) {
    if (M.loading) return M.loading;
    if (M.list && !force) return Promise.resolve();
    M.loading = pull()
      .catch(e => {
        M.err = e.message;
        M.list = M.list || [];
      })
      .then(() => {
        M.loading = null;
      });
    return M.loading;
  }
  const partOf = e => {
    const p = String((e.sp || {})['부위'] || '').trim();
    return p === '없음' ? '' : p;
  };
  const part = p => `<span class="d4ar-p">${esc(p || '부위 없음')}</span>`;
  /* 12-19 그림: 제작기 저장소 그림(img/arma/…)은 제작기 주소 기준, GM 이 올린 것은 그림 저장소 주소 그대로 */
  const picUrl = u => (u && /^img\//.test(u) ? D().URL4 + u : u || '');
  const pic = (u, cls) => (u ? `<img class="${cls}" src="${esc(picUrl(u))}" alt="" loading="lazy">` : '');
  const setName = id => (id ? (D().M.sets || {})[id] || id : '모든 세팅 공통');

  /* ----- 낀 것 (시트 요약) ----- */
  const wornOf = s => (s && s.arma) || null;
  /* 이 캠페인 세팅에 아르마가 있는지 — 목록을 아직 안 받았으면 받아 두고 다시 그린다(못 받았으면 묻지 않는다) */
  function campHas() {
    if (!M.list) {
      if (!M.loading) load().then(() => M.list.length && N().render());
      return false;
    }
    return M.list.some(d => !d.set || d.set === D().campSet());
  }
  /* 12-22 망령 「웹툴에서 슬롯 조절은 왜 안되고」: 낀 것이 없으면 요약(sum.arma)이 비어 칸 · 단추가 통째로 사라지던 것 — 바꿀 수 있는 사람에게는 빈 칸을 보인다 */
  function wornBox(s, can, id) {
    const A = wornOf(s) || (can && campHas() ? { list: [] } : null);
    if (!A) return '';
    const slots = A.max == null ? '' : ` <small>${A.used} / ${A.max} 슬롯</small>`;
    const rows = A.list
      .map(x => `<li>${pic(x.i, 'd4ar-i')}${part(x.p)}<div><b>${esc(x.n)}</b>${x.t ? `<small>${esc(x.t)}</small>` : ''}</div></li>`)
      .join('');
    const edit = can
      ? `<button type="button" class="btn xs" data-ar="wear" data-pc="${esc(id)}" title="슬롯 · 낀 것 · 가방을 이 창에서 바꿔요">슬롯 · 끼고 빼기</button>`
      : '';
    return `<section class="d4box"><h3>아르마${slots}${edit}</h3>${rows ? `<ul class="d4ars">${rows}</ul>` : '<p class="dim small">낀 아르마가 없어요.</p>'}</section>`;
  }
  /* 캐릭터 카드의 한 줄 */
  function chips(s) {
    const A = wornOf(s);
    if (!A || !A.list.length) return '';
    return `<div class="d4ar-chips" title="아르마 ${A.used} / ${A.max} 슬롯">${A.list.map(x => `<span>${pic(x.i, 'd4ar-ic')}${esc(x.n)}</span>`).join('')}</div>`;
  }

  /* ----- 끼고 빼기 창 ----- */
  /* model = 제작기 armaModel: {used, max, note, bad[], kinds[{n 분류, c 색}], worn[{id,n,p,c 분류,pw 누르는 파워 있음,t,line,i,picks,pi}], bag[…, why[], swap], shelf[…, why[], swap]} */
  /* 12-22 망령 「분류별로 필터링도 있어야」: 창의 「낄 수 있는 것」 거르기 — 창을 열 때마다 처음으로 */
  const FLT = { q: '', kind: '', pw: false, can: false };
  function pips(used, max) {
    let h = '';
    for (let i = 0; i < Math.max(used, max); i++) h += `<i class="${i < used ? 'on' : ''}${i >= max ? ' over' : ''}"></i>`;
    return `<span class="d4arw-pips">${h}</span>`;
  }
  function slotsHtml(m, can) {
    const btn = (k, t, l) => (can ? `<button type="button" class="btn xs ghost" data-aw="${k}" title="${t}">${l}</button>` : '');
    return `<div class="d4arw-slots"><b>슬롯 ${m.used} / ${m.max}</b>${pips(m.used, m.max)}${btn('less', '슬롯 하나 빼기', '−')}${btn('more', '슬롯 하나 더하기', '＋')}<small>${esc(m.note || '')}</small></div>${
      m.bad.length ? `<p class="d4arw-bad">${esc(m.bad.join(' · '))}</p>` : ''
    }`;
  }
  function card(x, acts, extra) {
    return `<li class="d4arw-c">${pic(x.i, 'd4ar-i')}${part(x.p)}<div><b>${esc(x.n)}</b>${x.t ? `<small>${esc(x.t)}</small>` : ''}${extra || ''}</div><span class="ac">${acts}</span></li>`;
  }
  function pickSel(x, can) {
    if (!x.picks) return '';
    const opts = x.picks.map((n, i) => `<option value="${i}" ${i === x.pi ? 'selected' : ''}>${esc(n)}</option>`).join('');
    return `<label class="d4arw-pick">고름 <select data-aw-pick="${esc(x.id)}" ${can ? '' : 'disabled'}>${x.pi < 0 ? '<option value="">고르세요</option>' : ''}${opts}</select></label>`;
  }
  const why = x => (x.why && x.why.length ? `<small class="d4arw-why">${esc(x.why.join(' · '))}</small>` : '');
  const btnOf = (k, id, l, cls, off) =>
    `<button type="button" class="btn xs ${cls || ''}" data-aw="${k}" data-id="${esc(id)}" ${off ? 'disabled' : ''}>${l}</button>`;
  function wornHtml(m, can) {
    const L = m.worn.map(x => card(x, can ? btnOf('off', x.id, '빼기', 'ghost') : '', pickSel(x, can)));
    return `<h4>낀 것 <small>${m.worn.length}</small></h4>${L.length ? `<ul class="d4arw-l">${L.join('')}</ul>` : '<p class="dim small">아직 없어요.</p>'}`;
  }
  function bagHtml(m, can) {
    if (!m.bag.length) return '';
    const L = m.bag.map(x =>
      card(x, can ? btnOf('on', x.id, x.swap ? '바꿔 끼기' : '끼기', 'pri', blocked(x)) + btnOf('drop', x.id, '×', 'ghost') : '', why(x))
    );
    return `<h4>가방 <small>가졌지만 안 낀 것 · 맵툴에서도 세션 중에 낄 수 있어요</small></h4><ul class="d4arw-l">${L.join('')}</ul>`;
  }
  const blocked = x => x.why.length > 0 && !x.swap;
  /* 분류 말고 거르는 것(찾는 글 · 파워 · 낄 수 있는 것) — 분류 단추의 개수도 이것으로 센다 */
  function shelfFound(m) {
    const q = FLT.q.trim().toLowerCase();
    return m.shelf.filter(
      x => !(FLT.pw && !x.pw) && !(FLT.can && blocked(x)) && (!q || [x.n, x.p, x.c, x.t, x.line].join(' ').toLowerCase().includes(q))
    );
  }
  function filterHtml(m, found) {
    const kinds = [{ n: '', l: '전체', c: '' }].concat(m.kinds.filter(k => m.shelf.some(x => x.c === k.n)).map(k => ({ n: k.n, l: k.n, c: k.c })));
    const kind = k => {
      const count = found.filter(x => !k.n || x.c === k.n).length;
      return `<button type="button" class="d4arw-k${FLT.kind === k.n ? ' on' : ''}" data-awk="${esc(k.n)}" aria-pressed="${FLT.kind === k.n}">${k.c ? `<i style="background:${esc(k.c)}"></i>` : ''}${esc(k.l)} <small>${count}</small></button>`;
    };
    const flag = (k, l, t) =>
      `<button type="button" class="d4arw-k${FLT[k] ? ' on' : ''}" data-awf="${k}" aria-pressed="${FLT[k]}" title="${t}">${l}</button>`;
    return `<div class="d4arw-flt">${kinds.map(kind).join('')}<span></span>${flag('pw', '누르는 파워', '세션 중에 단추로 쓰는 파워가 있는 것만')}${flag('can', '낄 수 있는 것', '지금 바로 끼거나 바꿔 낄 수 있는 것만')}</div>`;
  }
  function shelfTip(x) {
    if (x.swap) return `누르면 「${x.swap.n}」와 바꿔 껴요 (뺀 것은 가방으로)`;
    return x.why.length ? '못 껴요 — ' + x.why.join(' · ') + ' (누르면 가방에 넣어요)' : x.t || x.line;
  }
  function shelfBtn(x) {
    const no = blocked(x);
    return `<button type="button" class="d4arw-s${no ? ' no' : ''}" data-aw="${no ? 'bag' : 'on'}" data-id="${esc(x.id)}" title="${esc(shelfTip(x))}">${pic(x.i, 'd4ar-ic')}${esc(x.n)}${x.p ? `<small>${esc(x.p)}</small>` : ''}${x.swap ? '<small>⇄</small>' : ''}</button>`;
  }
  function shelfBody(m) {
    const found = shelfFound(m);
    const groups = m.kinds
      .filter(k => !FLT.kind || FLT.kind === k.n)
      .map(k => ({ k, L: found.filter(x => x.c === k.n) }))
      .filter(g => g.L.length)
      .map(g => `<div class="d4arw-g"><span>${esc(g.k.n)}</span><div>${g.L.map(shelfBtn).join('')}</div></div>`);
    return filterHtml(m, found) + (groups.join('') || '<p class="dim small">조건에 맞는 아르마가 없어요.</p>');
  }
  function shelfHtml(m, can) {
    if (!can || !m.shelf.length) return '';
    return `<h4>더 고르기 <small>누르면 끼고, 못 끼는 것(흐린 것)은 가방에 넣어요</small></h4><input type="text" class="d4arw-q" data-awq value="${esc(FLT.q)}" placeholder="이름 · 효과 · 부위로 찾기" aria-label="아르마 찾기"><div data-aw-shelf>${shelfBody(m)}</div>`;
  }
  function panelHtml(m, can) {
    return `${slotsHtml(m, can)}${wornHtml(m, can)}${bagHtml(m, can)}${shelfHtml(m, can)}${
      can ? '' : '<p class="dim small">이 시트는 주인과 GM 만 바꿀 수 있어요.</p>'
    }<p class="dim small d4arw-foot">끼고 빼면 바로 제작기 시트에 저장되고, 수치 · 파워 · 패시브도 같이 붙고 떨어져요.</p>`;
  }
  /* x = 제작기 ARMA_OPS 의 일 {k, id, i, d} — 없으면 지금 모양만 읽는다 */
  async function wearRun(md, pcId, x) {
    const body = $('[data-body]', md);
    if (body.classList.contains('busy')) return;
    body.classList.add('busy');
    const chId = D().chOf(N().data('pc', pcId));
    try {
      const api = await window.NT_D4F.api();
      const res = await api.arma(chId, x, D().mine(pcId));
      if (x && D().M.chars[chId]) D().M.chars[chId].sum = res.sum;
      md.armaModel = res.model;
      body.innerHTML = panelHtml(res.model, res.can);
      if (x) N().render();
    } catch (e) {
      if (x) N().toast(e.message);
      else body.innerHTML = `<p class="small">읽지 못했어요: ${esc(e.message)}</p>`;
    }
    body.classList.remove('busy');
  }
  function wearOpen(pcId) {
    const name = (N().data('pc', pcId) || {}).name || '';
    const md = N().openModal(
      `<div class="mhead"><h2>아르마 끼고 빼기${name ? ' · ' + esc(name) : ''}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div class="d4arw" data-body><p class="dim">시트를 읽는 중…</p></div>`,
      'd4arm'
    );
    Object.assign(FLT, { q: '', kind: '', pw: false, can: false });
    const refilter = () => ($('[data-aw-shelf]', md).innerHTML = shelfBody(md.armaModel));
    md.addEventListener('input', e => {
      if (!e.target.matches('[data-awq]')) return;
      FLT.q = e.target.value;
      refilter();
    });
    md.addEventListener('click', e => {
      const f = e.target.closest('[data-awk],[data-awf]');
      if (f) {
        if (f.dataset.awf) FLT[f.dataset.awf] = !FLT[f.dataset.awf];
        else FLT.kind = f.dataset.awk;
        refilter();
        return;
      }
      const b = e.target.closest('[data-aw]');
      if (!b || b.disabled) return;
      const k = b.dataset.aw;
      wearRun(md, pcId, k === 'more' || k === 'less' ? { k: 'slots', d: k === 'more' ? 1 : -1 } : { k, id: b.dataset.id });
    });
    md.addEventListener('change', e => {
      const s = e.target.closest('[data-aw-pick]');
      if (s && s.value !== '') wearRun(md, pcId, { k: 'pick', id: s.dataset.awPick, i: +s.value });
    });
    wearRun(md, pcId, null);
  }

  /* ----- 아르마 DB (자료 탭 · GM) ----- */
  /* 제작기가 적어 둔 아이템 파워 글(「Power (Encounter): Minor Action. 효과」)을 한국어 한 줄로 — 제작기 js/arma.js 의 USES · ACTS 와 같은 이름 */
  const PW_KO = {
    'Encounter': '조우',
    'Daily': '일일',
    'At-Will': '무한',
    'Minor Action': '간략',
    'Standard Action': '표준',
    'Move Action': '이동',
    'Free Action': '자유',
    'Immediate Interrupt': '즉각 간섭',
    'Immediate Reaction': '즉각 대응',
    'No Action': '행동 없음'
  };
  const powerKo = text =>
    String(text || '').replace(/Power \(([^)]*)\):\s*([A-Za-z ]+?)\.\s*/g, (m, use, act) => `${PW_KO[use] || use} · ${PW_KO[act] || act} — `);
  function effect(e) {
    const sp = e.sp || {};
    return [sp['Property'], powerKo(sp['Power']), sp['Special']].filter(Boolean).join(' · ');
  }
  /* 낀 캐릭터: 노트가 이미 받아 둔 시트 요약(sum.arma.list)으로 센다 */
  function wearers() {
    const by = {};
    Object.values(D().M.chars || {}).forEach(r =>
      (((r.sum || {}).arma || {}).list || []).forEach(x => (by[x.id] = by[x.id] || []).push(r.name || '이름 없음'))
    );
    return by;
  }
  function inScope(d) {
    if (U.scope === 'common') return !d.set;
    if (U.scope === 'camp') return !d.set || !D().campSet() || d.set === D().campSet();
    return true;
  }
  /* 12-22 분류(공격성 · 기동 · 비약 …)는 제작기가 정한다 — 숨겨 둔 제작기가 다 뜨면 채워진다 */
  let kindOf = null;
  let kindOrder = () => []; /* 제작기에서 정한 분류 차례 */
  function readKinds() {
    if (kindOf) return;
    window.NT_D4F.api()
      .then(api => {
        kindOf = api.armaKind;
        if (api.armaKinds) kindOrder = () => api.armaKinds().map(k => k.n);
        if ($('[data-ardb]')) N().render();
      })
      .catch(() => {});
  }
  const kindName = d => (kindOf ? kindOf(d.el).n : '');
  const kindTag = d =>
    kindOf
      ? `<span class="d4ar-p" style="background:${esc(kindOf(d.el).c)}">${esc(kindName(d))}</span>`
      : part((d.el.sp || {})['분류'] || partOf(d.el));
  function kindRow() {
    if (!kindOf) return '';
    const seen = {};
    M.list.filter(d => hit(d, true)).forEach(d => (seen[kindName(d)] = (seen[kindName(d)] || 0) + 1));
    const total = Object.values(seen).reduce((a, b) => a + b, 0);
    const btn = (k, l, n) =>
      `<button type="button" class="d4arw-k${U.kind === k ? ' on' : ''}" data-ar="kind" data-kind="${esc(k)}" aria-pressed="${U.kind === k}">${esc(l)} <small>${n}</small></button>`;
    const order = kindOrder();
    const at = k => (order.includes(k) ? order.indexOf(k) : order.length);
    return `<div class="d4arw-flt">${btn('', '전체', total)}${Object.keys(seen)
      .sort((a, b) => at(a) - at(b))
      .map(k => btn(k, k, seen[k]))
      .join('')}</div>`;
  }
  /* anyKind = 분류로 거르기 전(분류 단추의 개수) */
  function hit(d, anyKind) {
    const e = d.el;
    const p = partOf(e);
    if (!inScope(d)) return false;
    if (!anyKind && U.kind && kindName(d) !== U.kind) return false;
    if (U.part && (U.part === '_none' ? p : p !== U.part)) return false;
    if (!U.q) return true;
    const sp = e.sp || {};
    return [e.n, p, effect(e), sp['장비 조건'], e.fl].join(' ').toLowerCase().includes(U.q.toLowerCase());
  }
  function rowHtml(d, who) {
    const e = d.el;
    const sp = e.sp || {};
    const bits = [
      kindOf && partOf(e) !== kindName(d) ? partOf(e) : '',
      +sp['슬롯'] === 1 || sp['슬롯'] == null ? '' : '슬롯 ' + sp['슬롯'],
      sp['Level'] ? sp['Level'] + '레벨부터' : '',
      sp['장비 조건'] ? '조건: ' + sp['장비 조건'] : '',
      sp['얻는 길'] === '보상' ? '보상 전용' : '',
      U.scope === 'camp' && d.set ? '' : setName(d.set)
    ].filter(Boolean);
    const w = who[d.id] || [];
    return `<li class="d4lt" data-id="${esc(d.id)}">${pic(e.img, 'd4ar-i')}${kindTag(d)}<div><b class="d4ar-nm" data-ar="view" title="카드로 보기">${esc(e.n)}</b>${bits.length ? `<small>${esc(bits.join(' · '))}</small>` : ''}${
      effect(e) ? `<p>${esc(effect(e))}</p>` : ''
    }${w.length ? `<small class="d4ar-who">낀 캐릭터: ${esc(w.join(', '))}</small>` : ''}</div><span class="ac"><button type="button" class="btn xs" data-ar="edit">고치기</button><button type="button" class="btn xs ghost" data-ar="copy" title="같은 내용으로 새 아르마(저장해야 생겨요)">복제</button><button type="button" class="btn xs ghost danger" data-ar="del">지우기</button></span></li>`;
  }
  function dbBody() {
    const L = M.list.filter(d => hit(d));
    const who = wearers();
    const opt = (v, l, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`;
    const parts = [['', '부위 전체']].concat(
      PARTS.map(p => [p, p]),
      [['_none', '부위 없음']]
    );
    const list = L.length
      ? `<ul class="d4lts">${L.map(d => rowHtml(d, who)).join('')}</ul>`
      : `<p class="dim small">${M.err ? '읽지 못했어요: ' + esc(M.err) : M.list.length ? '조건에 맞는 아르마가 없어요.' : '아직 아르마가 없어요. 만들면 PL 이 시트의 아르마 칸에서 낄 수 있어요.'}</p>`;
    return `<section class="d4box d4ar-gm"><h3>아르마 <small>${L.length}${L.length !== M.list.length ? ' / 전체 ' + M.list.length : ''} · <span class="visb gm">🔒 GM</span></small><button type="button" class="btn xs pri" data-ar="new">＋ 아르마</button><button type="button" class="btn xs" data-ar="quick" title="글이나 표를 붙여 넣어 한 번에 여러 개를 만들어요">여러 개 등록</button><button type="button" class="btn xs" data-ar="kinds" title="분류의 이름 · 색 · 차례를 고치고, 더하거나 없애요">분류 고치기</button></h3><div class="d4mf"><input type="text" data-arq value="${esc(U.q)}" placeholder="이름 · 효과 · 조건으로 찾기" aria-label="아르마 찾기"><select data-arf="scope" aria-label="세팅">${SCOPES.map(([v, l]) => opt(v, l, U.scope)).join('')}</select><select data-arf="part" aria-label="부위">${parts.map(([v, l]) => opt(v, l, U.part)).join('')}</select></div>${kindRow()}<p class="small dim">이 목록이 아르마 DB 원본(제작기 하우스룰)이에요. 여기서 고치면 제작기 · 맵툴로 내보내는 시트에도 그대로 가요.</p>${list}</section>`;
  }
  function render(el) {
    D().ensure();
    readKinds(); /* 고치는 칸이 바로 뜨게 제작기를 미리 띄워 두기도 한다(js/d4_frame.js) */
    if (!M.list) {
      /* 세팅 이름: 제작기 기본 세팅(js/presets.js)도 이름으로 보이게 같이 읽는다 */
      Promise.all([load(), D().loadPresets()]).then(() => N().render());
      el.innerHTML = `<div class="toolbar"><h2>아르마</h2></div><p class="dim">읽는 중…</p>`;
      return;
    }
    el.innerHTML = `<div class="toolbar"><h2>아르마</h2><span class="note">GM만 보여요</span><span class="sp"></span><button type="button" class="btn sm ghost" data-ar="re" title="제작기에서 다시 읽어요" aria-label="다시 읽기">↻</button></div><div data-ardb>${dbBody()}</div>`;
    const refill = () => {
      const box = $('[data-ardb]', el);
      const q = $('[data-arq]', box);
      const at = q === document.activeElement ? q.selectionStart : -1;
      box.innerHTML = dbBody();
      if (at >= 0) {
        const nq = $('[data-arq]', box);
        nq.focus();
        nq.setSelectionRange(at, at);
      }
    };
    el.addEventListener('input', e => {
      if (!e.target.matches('[data-arq]')) return;
      U.q = e.target.value;
      refill();
    });
    el.addEventListener('change', e => {
      const k = e.target.dataset && e.target.dataset.arf;
      if (!k) return;
      U[k] = e.target.value;
      refill();
    });
    el.addEventListener('click', e => click(e));
  }
  /* 고치는 칸은 제작기 js/arma.js 의 것 하나(D4ENotes.armaEdit) — 노트 창 안에 그리고, 저장 · 검사 · 그림 올리기도 제작기가 한다 */
  function editOpen(id, copy) {
    const d = id ? M.list.find(x => x.id === id) : null;
    const el = d ? clone(d.el) : null;
    if (el && copy) {
      el.id = '';
      el.n += ' (복제)';
    }
    return editBox(el, d ? d.set : null, async out => {
      N().toast(out ? `「${out.n}」를 저장했어요` : '지웠어요');
      N().render();
    });
  }
  const clone = x => JSON.parse(JSON.stringify(x));
  /* el = 고칠 것(없으면 빈 칸), set = 이미 있는 것의 세팅(새것이면 null), saved(저장한 것 | null 지움) — 목록을 다시 받은 뒤 부른다 */
  async function editBox(el, set, saved) {
    const isNew = set == null;
    /* 12-19 망령 「아르마 고치기는 UI 꼬라지가 이것 밖에 안돼?」: 머리(제목 · 공통 · 닫기) · 미리 보기 카드 · 칸 묶음은 제작기의 고치기 창 그대로 */
    const md = N().openModal(`<div class="d4ared" data-ed><p class="dim">고치는 칸을 여는 중…</p></div>`, 'd4arm');
    try {
      const api = await window.NT_D4F.api();
      const box = $('[data-ed]', md);
      api.armaEdit(box, el, {
        set: isNew ? (U.scope === 'common' ? '' : D().campSet()) : set,
        common: isNew ? U.scope === 'common' : !set,
        trusted: N().gm(),
        close: () => N().closeModal(true),
        saved: async out => {
          await load(true);
          saved(out);
        }
      });
    } catch (e) {
      $('[data-ed]', md).innerHTML = `<p class="small">열지 못했어요: ${esc(e.message)}</p>`;
    }
  }
  /* 12-22 망령 「아르마 도구 등록도 GM이 좀 더 편하게」: 글 · 표를 붙여 넣어 한 번에 — 제작기의 등록 창을 노트 안에 띄운다 */
  function quickOpen() {
    window.NT_D4F.open({
      title: '아르마 여러 개 등록',
      q: '?arma=quick&set=' + encodeURIComponent(D().campSet()),
      saved: (id, kind, n) => {
        if (!n) return;
        window.NT_D4F.close();
        N().toast(`아르마 ${n}개를 등록했어요`);
      }
    });
  }
  /* 12-22 망령 「카테고리 재정렬하고 수정/편집도 가능하게」: 제작기의 분류 창을 노트 안에 띄운다 */
  function kindsOpen() {
    window.NT_D4F.open({
      title: '아르마 분류 고치기',
      q: '?arma=kinds',
      saved: () => {
        U.kind = '';
        window.NT_D4F.close();
        N().toast('아르마 분류를 저장했어요');
      }
    });
  }
  /* 아르마 한 장: 제작기 데이터 탭과 같은 카드(제작기가 그린다) + GM 단추 */
  async function viewOpen(id) {
    const d = M.list.find(x => x.id === id);
    if (!d) return;
    const md = N().openModal(`<div class="d4arv" data-id="${esc(id)}"><p class="dim">카드를 그리는 중…</p></div>`, 'd4arvm');
    md.addEventListener('click', e => click(e));
    try {
      const api = await window.NT_D4F.api();
      const card = api.armaCard(document, d.el, { set: setName(d.set), wear: wearers()[id] || [], auto: true });
      $('.d4arv', md).innerHTML =
        `${card}<div class="d4arv-ac"><button type="button" class="btn pri" data-ar="edit">고치기</button><button type="button" class="btn ghost" data-ar="copy">복제</button><button type="button" class="btn ghost danger" data-ar="del">지우기</button><span class="sp"></span><button type="button" class="btn ghost" data-x>닫기</button></div>`;
    } catch (e) {
      $('.d4arv', md).innerHTML = `<p class="small">카드를 그리지 못했어요: ${esc(e.message)}</p>`;
    }
  }
  async function drop(id) {
    const d = M.list.find(x => x.id === id);
    if (!d) return;
    const w = wearers()[id] || [];
    const ask = `아르마 「${d.el.n}」를 지울까요?${w.length ? `\n지금 낀 캐릭터: ${w.join(', ')} — 그 시트에서도 빠져요.` : ''}`;
    if (!(await N().confirmBox(ask, '지우기'))) return;
    try {
      await (await window.NT_D4F.api()).armaDrop(id);
      N().toast('지웠어요');
      await load(true);
      N().render();
    } catch (e) {
      N().toast('지우지 못했어요: ' + e.message);
    }
  }
  /* ----- 대장간(js/d4_craft.js)이 쓰는 것 ----- */
  /* 보상 전용 = 제작기 D4EArma.isReward: PL 의 고르기 목록에 안 나오고, 받은 사람의 가방에만 있다 */
  const rewardBlank = () => ({
    id: '',
    n: '',
    t: 'Magic Item',
    src: ['아르마'],
    sp: { 'Magic Item Type': 'Arma', '부위': '', '슬롯': '1', '얻는 길': '보상' },
    r: [],
    pick: [],
    fl: ''
  });
  /* 강화판의 바탕: 베껴서 이름만 「이름 +1」(이미 +N 이면 +N+1) */
  function upgradeOf(el) {
    const out = clone(el);
    const m = /^(.*?)\s*\+(\d+)$/.exec(out.n);
    out.id = '';
    out.n = m ? `${m[1]} +${+m[2] + 1}` : out.n + ' +1';
    out.sp['얻는 길'] = '보상';
    return out;
  }
  const craftApi = {
    ready: () => !!M.list,
    load,
    find: id => (M.list || []).find(x => x.id === id),
    camp: () => (M.list || []).filter(d => !d.set || d.set === D().campSet()),
    make: (el, saved) => editBox(el, null, saved),
    effect,
    pic,
    kindTag,
    rewardBlank,
    upgradeOf
  };
  /* 시트 · 자료 탭 화면이 부른다: 눌린 것이 아르마 단추면 true */
  function click(e) {
    const b = e.target.closest('[data-ar]');
    if (!b) return false;
    const li = b.closest('[data-id]');
    const id = li ? li.dataset.id : '';
    const run = {
      wear: () => wearOpen(b.dataset.pc),
      new: () => editOpen('', false),
      quick: quickOpen,
      kinds: kindsOpen,
      kind: () => {
        U.kind = b.dataset.kind;
        N().render();
      },
      view: () => viewOpen(id),
      edit: () => editOpen(id, false),
      copy: () => editOpen(id, true),
      del: () => drop(id),
      re: () => load(true).then(() => N().render())
    }[b.dataset.ar];
    if (run) run();
    return !!run;
  }
  window.NT_D4F.on(KIND, async () => {
    await load(true);
    N().render();
  });
  N().MOD.d4arma = { render };
  window.NT_D4ARMA = Object.assign({ wornBox, chips, click }, craftApi);
})();
