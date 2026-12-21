/* ---------- 시노비가미 도안 (12-01 17:33 망령 「도안은 기본 도안을 푸키먼이 아니라 시노비답게 · PC 별로 핸드아웃/비밀 설정해서 배부하기 쉽게 ·
   페이즈 별로 일어날 이벤트 설정 · 프라이즈 · 혹은 에니그마」 → 17:35 결정: 배부 = 시트에 넣기 + 웹툴 귓속말 둘 다 / 페이즈 = 도입 → 메인(사이클 1~n) → 클라이맥스 → 에필로그 /
   프라이즈 · 에니그마 = 이름 · 공개 글 · 비밀 · 지금 가진 사람) ----------
   캠페인 문서 kind 'sgplan' · id 'main'(첫 시나리오) 또는 uid('p') · **vis 'gm' (GM 만 쓰고 읽는다 — 비밀 글이 들어 있다)**:
     {title, cycles, events:{intro:[{n,text}], c1:[…], …, climax:[…], epilogue:[…]},
      handouts:{[pc id]:{mission, secret}}, climaxScene:{table, row}, prizes:[{n,pub,secret,holder}], enigmas:[{n,pub,secret,holder}]}
   「시트에 넣기」는 닌자 시트의 사명 · 비밀 칸을 고친다(NT_SG.handout — 온 시트는 그 PL 과 GM 만, 공개 사본은 pubOf 가 거른다).
   웹툴 귓속말 배부는 이어 둔 웹툴 시노비 방(js/sg_room/10_plan.js)이 이 문서를 읽어서 한다.
   12-18 망령 「도안에 시나리오 한개밖에 만들어지지 않아요. +버튼과 지우기 버튼」: 시나리오 하나 = 문서 하나. 위 막대에서 고르고 ＋ 새로 · 지우기.
   웹툴 방은 방마다 쓸 도안을 고른다(방 상태 battle.sg.plan = 문서 id). */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, esc } = window.NT;
  const KIND = 'sgplan';
  const FIRST_ID = 'main';
  /* cur = 보고 있는 시나리오 문서 id · draft = 저장 전 글(cur 의 것) */
  const U = { cur: null, draft: null };
  let ROOT = null;
  /* 12-13 망령 「메인페이즈 사이클 수가 1은 설정이 안되네요」: 1사이클 시나리오도 고를 수 있게 1부터 */
  const CYCLES = [1, 2, 3, 4, 5, 6];
  const blank = () => ({ title: '', cycles: 3, events: {}, handouts: {}, prizes: [], enigmas: [] });
  /* 저장된 시나리오들: 첫 시나리오(main)가 맨 앞, 나머지는 만든 차례(updated 순이 아니라 id 순 — 저장할 때마다 자리가 바뀌지 않게) */
  const plans = () =>
    N()
      .list(KIND)
      .sort((a, b) => (a.id === FIRST_ID ? -1 : b.id === FIRST_ID ? 1 : (a.made || 0) - (b.made || 0)));
  function curId() {
    const all = plans();
    if (U.cur && (U.draft || all.some(plan => plan.id === U.cur))) return U.cur;
    U.cur = all.length ? all[0].id : FIRST_ID;
    return U.cur;
  }
  const stored = () => Object.assign(blank(), N().data(KIND, curId()) || {});
  const planOf = () => U.draft || stored();
  function draftOf() {
    if (!U.draft) U.draft = N().clone(stored());
    return U.draft;
  }
  /* 페이즈 표: 도입 → 사이클 1 ~ n → 클라이맥스 → 에필로그 */
  const phasesOf = plan => [
    ['intro', '도입', '핸드아웃을 나누고 장면을 연다'],
    ...Array.from({ length: +plan.cycles || 3 }, (unused, i) => [`c${i + 1}`, `메인 · 사이클 ${i + 1}`, '드라마 장면 · 전투 장면']),
    ['climax', '클라이맥스', '마지막 전투'],
    ['epilogue', '에필로그', '사명의 결과 · 뒷이야기']
  ];
  /* 프라이즈 · 에니그마는 같은 모양의 줄 — 표 하나로 */
  const BOXES = [
    ['prizes', '프라이즈', '가진 사람이 바뀌는 물건 · 정보', '효과 · 숨은 진실'],
    ['enigmas', '에니그마', '풀어야 하는 수수께끼 · 장애', '전력 · 해제 조건']
  ];
  const pcs = () => N().list('pc');

  /* ----- 그리기 ----- */
  const field = (label, html, cls) => `<label class="sgf ${cls || ''}"><span>${label}</span>${html}</label>`;
  const area = (attr, value, rows, hint) => `<textarea ${attr} rows="${rows}" placeholder="${esc(hint || '')}">${esc(value || '')}</textarea>`;
  const input = (attr, value, hint) => `<input type="text" ${attr} value="${esc(value || '')}" placeholder="${esc(hint || '')}">`;
  function eventHtml(phaseKey, event, i) {
    return `<div class="sgrow sgplrow">${field('일어날 일', input(`data-ev="${phaseKey}|${i}|n"`, event.n, '예: 의뢰인이 사라진다'), 'w2')}${field(
      '메모 <i>GM 만 봐요</i>',
      area(`data-ev="${phaseKey}|${i}|text"`, event.text, 2),
      'full'
    )}<div class="row" style="justify-content:flex-end"><button type="button" class="btn xs ghost" data-evx="${phaseKey}|${i}">지우기</button></div></div>`;
  }
  /* 12-19 망령 「클라이맥스 돌입시 장면 전환이 불가능 … 클라이맥스 씬 장면 사전 지정이 가능하거나」: 클라이맥스 페이즈에 쓸 장면표 줄을 미리 고른다.
     climaxScene = {table: 장면표 문서 id, row: 줄 번호} — 웹툴 방(sg_room 10_main enterClimax)이 클라이맥스에 들어설 때 그 배경 · BGM · 메시지를 낸다 */
  const sceneRowFilled = row => row && (row.n || row.bg || row.bgm || row.msg);
  function climaxSceneOptions(plan) {
    const pick = plan.climaxScene || {};
    return N()
      .list('sgscene')
      .map(table =>
        (table.rows || [])
          .map((row, i) => {
            if (!sceneRowFilled(row)) return '';
            const label = `${table.name || '장면표'} · ${row.no ? row.no + ' ' : ''}${row.n || '(이름 없음)'}`;
            return `<option value="${esc(table.id + '|' + i)}" ${pick.table === table.id && +pick.row === i ? 'selected' : ''}>${esc(label)}</option>`;
          })
          .join('')
      )
      .join('');
  }
  function climaxSceneHtml(plan) {
    const options = climaxSceneOptions(plan);
    const select = `<select data-climaxscene><option value="">정하지 않음 — GM 이 방에서 골라요</option>${options}</select>`;
    const hint = options
      ? '클라이맥스에 들어서면 이 장면의 배경 · BGM · 전환 메시지가 저절로 나가요'
      : '시트 탭 「장면표」에 장면을 먼저 적어 주세요';
    return `<div class="sgform" style="border-top:0;margin-top:0;padding-top:0">${field(`클라이맥스 장면 <i>${hint}</i>`, select, 'full')}</div>`;
  }
  function phaseHtml(plan, [key, name, hint]) {
    const events = (plan.events || {})[key] || [];
    const scene = key === 'climax' ? climaxSceneHtml(plan) : '';
    return `<div class="sgplphase"><div class="sgsec"><b>${name}</b><span class="small dim">${hint} · ${events.length}건</span><span class="sp"></span><button type="button" class="btn xs" data-evadd="${key}">＋ 이벤트</button></div>${scene}${events.map((event, i) => eventHtml(key, event, i)).join('') || '<div class="sgnone">아직 없어요</div>'}</div>`;
  }
  function handoutHtml(plan, pc) {
    const hand = (plan.handouts || {})[pc.id] || {};
    return `<div class="sgrow sgplhand"><div class="sgrh"><b class="sgname">${esc(pc.name || '(이름 없음)')}</b><span class="sp"></span><button type="button" class="btn xs pri" data-hand="${esc(pc.id)}" title="이 PC 닌자 시트의 사명 · 비밀 칸에 넣어요 — 비밀은 그 PL 과 GM 만 봐요">시트에 넣기</button></div><div class="sgform sghoform">${field(
      '사명 <i>공개</i>',
      area(`data-ho="${esc(pc.id)}|mission"`, hand.mission, 4)
    )}${field('비밀 <i>그 PL 과 GM 만</i>', area(`data-ho="${esc(pc.id)}|secret"`, hand.secret, 4))}</div></div>`;
  }
  function boxRowHtml(plan, listKey, secretLabel, row, i) {
    const holders = [''].concat(pcs().map(pc => pc.name || pc.id));
    const options = (holders.includes(row.holder || '') ? holders : holders.concat(row.holder))
      .map(name => `<option value="${esc(name)}" ${name === (row.holder || '') ? 'selected' : ''}>${esc(name || '아무도 없음')}</option>`)
      .join('');
    return `<div class="sgrow sgplrow">${field('이름', input(`data-bx="${listKey}|${i}|n"`, row.n), 'w2')}${field('지금 가진 사람', `<select data-bx="${listKey}|${i}|holder">${options}</select>`)}${field(
      '공개 글',
      area(`data-bx="${listKey}|${i}|pub"`, row.pub, 2),
      'full'
    )}${field(`비밀 <i>${secretLabel} · GM 만</i>`, area(`data-bx="${listKey}|${i}|secret"`, row.secret, 3), 'full')}<div class="row" style="justify-content:flex-end"><button type="button" class="btn xs ghost" data-bxx="${listKey}|${i}">지우기</button></div></div>`;
  }
  function boxHtml(plan, [listKey, name, hint, secretLabel]) {
    const rows = plan[listKey] || [];
    return `<div class="sgsec"><b>${name}</b><span class="small dim">${hint} · ${rows.length}개</span><span class="sp"></span><button type="button" class="btn xs" data-bxadd="${listKey}">＋ ${name}</button></div>${rows.map((row, i) => boxRowHtml(plan, listKey, secretLabel, row, i)).join('') || '<div class="sgnone">아직 없어요</div>'}`;
  }
  const planName = (plan, i) => plan.title || `제목 없는 시나리오 ${i + 1}`;
  /* 시나리오 고르기 · ＋ 새 시나리오 · 지우기 */
  function pickerHtml() {
    const all = plans();
    const cur = curId();
    const options = all.map((plan, i) => `<option value="${esc(plan.id)}" ${plan.id === cur ? 'selected' : ''}>${esc(planName(plan, i))}</option>`);
    if (!all.some(plan => plan.id === cur))
      options.push(`<option value="${esc(cur)}" selected>${esc(planOf().title || '새 시나리오')} (저장 전)</option>`);
    return `<div class="sgsec"><b>시나리오</b><select data-pick title="고칠 시나리오를 골라요">${options.join('')}</select><span class="small dim">${all.length}개 · 웹툴 방에서는 방마다 쓸 도안을 골라요</span><span class="sp"></span><button type="button" class="btn xs" data-plannew>＋ 새 시나리오</button><button type="button" class="btn xs ghost" data-plandel>지우기</button></div>`;
  }
  function planHtml() {
    const plan = planOf();
    const dirty = !!U.draft;
    const cycles = CYCLES.map(n => `<option ${n === (+plan.cycles || 3) ? 'selected' : ''}>${n}</option>`).join('');
    const hands = pcs()
      .map(pc => handoutHtml(plan, pc))
      .join('');
    return `<div class="sgbar ${dirty ? 'dirty' : ''}"><b class="small sgbarnote">GM 만 보는 화면이에요 — 비밀 글은 PL 에게 안 보여요</b><span class="sp"></span><button type="button" class="btn xs ghost" data-revert ${dirty ? '' : 'disabled'}>되돌리기</button><button type="button" class="btn xs pri" data-save ${dirty ? '' : 'disabled'}>저장</button>${window.NT_SG.JUMP_NAV}</div>
    ${pickerHtml()}
    <div class="sgform" style="border-top:0;margin-top:0;padding-top:0">${field('시나리오 제목', `<input type="text" class="sgbig" data-pf="title" value="${esc(plan.title || '')}">`, 'w2')}${field('메인 페이즈 사이클 수', `<select data-pf="cycles">${cycles}</select>`)}</div>
    <div class="sgsec"><b>핸드아웃</b><span class="small dim">PC ${pcs().length}명 · 「시트에 넣기」는 닌자 시트에, 귓속말 배부는 이어 둔 웹툴 방의 「도안」에서</span><span class="sp"></span><button type="button" class="btn xs" data-handall>모두 시트에 넣기</button></div>
    ${hands || '<div class="sgnone">닌자 시트(PC)가 아직 없어요</div>'}
    ${phasesOf(plan)
      .map(phase => phaseHtml(plan, phase))
      .join('')}
    ${BOXES.map(box => boxHtml(plan, box)).join('')}`;
  }
  function paint() {
    const pane = $('.sgplan', ROOT);
    if (!pane) return;
    const top = pane.scrollTop;
    pane.innerHTML = planHtml();
    pane.scrollTop = top;
    window.NT_SG.fillJump(pane);
  }
  function render(el) {
    if (!N().gm()) {
      el.innerHTML = '<div class="empty">도안은 GM 만 볼 수 있어요.</div>';
      return;
    }
    el.innerHTML = '<div class="sgplan sgsheet" data-keep></div>';
    ROOT = el;
    el.onclick = onClick;
    el.oninput = onInput;
    el.onchange = onChange;
    paint();
  }

  /* ----- 저장 · 배부 ----- */
  async function save() {
    if (!U.draft) return true;
    if (!(await N().put(KIND, curId(), U.draft, 'gm'))) return false;
    U.draft = null;
    N().toast('저장했어요 — 이어 둔 웹툴 방의 「도안」에서도 보여요');
    N().render();
    return true;
  }
  /* 시트에 넣기: 먼저 도안을 저장하고, 그 PC 의 닌자 시트 사명 · 비밀을 고친다 */
  async function handOut(ids) {
    if (!(await save())) return;
    const plan = stored();
    let done = 0;
    for (const id of ids) {
      const hand = (plan.handouts || {})[id];
      if (!hand || (!hand.mission && !hand.secret)) continue;
      if (await window.NT_SG.handout(id, hand.mission || '', hand.secret || '')) done++;
    }
    N().toast(done ? `닌자 시트 ${done}장에 사명 · 비밀을 넣었어요` : '넣을 핸드아웃이 없어요 — 사명이나 비밀을 먼저 적어 주세요');
    N().render();
  }

  /* ----- 시나리오 고르기 · 새로 · 지우기 ----- */
  async function leaveDraft() {
    return !U.draft || N().confirmBox('저장하지 않은 글이 있어요. 버리고 넘어갈까요?', '버리기');
  }
  async function pickPlan(id) {
    if (id === curId()) return;
    if (!(await leaveDraft())) return paint();
    U.cur = id;
    U.draft = null;
    paint();
  }
  async function newPlan() {
    if (!(await leaveDraft())) return;
    U.cur = N().uid('p');
    U.draft = Object.assign(blank(), { made: Date.now() });
    paint();
  }
  async function deletePlan() {
    const id = curId();
    const saved = plans().some(plan => plan.id === id);
    const name = planOf().title || '제목 없는 시나리오';
    if (!(await N().confirmBox(`「${name}」 도안을 지울까요? 이 도안을 쓰던 웹툴 방은 남은 도안 중 첫 번째를 보여 줘요.`, '지우기'))) return;
    if (saved && !(await N().del(KIND, id))) return;
    U.cur = null;
    U.draft = null;
    N().toast(`「${name}」 도안을 지웠어요`);
    N().render();
  }

  /* ----- 누르기 · 적기 ----- */
  function onClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const D = b.dataset;
    if (D.jump != null) return window.NT_SG.jumpTo($('.sgplan', ROOT), +D.jump);
    if (D.save != null) return save();
    if (D.revert != null) {
      U.draft = null;
      return N().render();
    }
    if (D.hand) return handOut([D.hand]);
    if (D.handall != null) return handOut(pcs().map(pc => pc.id));
    if (D.plannew != null) return newPlan();
    if (D.plandel != null) return deletePlan();
    const plan = draftOf();
    if (D.evadd) {
      plan.events[D.evadd] = (plan.events[D.evadd] || []).concat({ n: '', text: '' });
    } else if (D.evx) {
      const [key, i] = D.evx.split('|');
      plan.events[key].splice(+i, 1);
    } else if (D.bxadd) {
      plan[D.bxadd] = (plan[D.bxadd] || []).concat({ n: '', pub: '', secret: '', holder: '' });
    } else if (D.bxx) {
      const [listKey, i] = D.bxx.split('|');
      plan[listKey].splice(+i, 1);
    } else return;
    paint();
  }
  function onChange(e) {
    if (e.target.dataset.pick != null) return pickPlan(e.target.value);
    onInput(e);
  }
  function onInput(e) {
    const D = e.target.dataset;
    if (D.pick != null) return;
    const value = e.target.value;
    if (D.pf) draftOf()[D.pf] = D.pf === 'cycles' ? +value : value;
    else if (D.climaxscene != null) {
      const [table, row] = value.split('|');
      draftOf().climaxScene = table ? { table, row: +row } : null;
    } else if (D.ev) {
      const [key, i, name] = D.ev.split('|');
      draftOf().events[key][+i][name] = value;
    } else if (D.ho) {
      const [id, name] = D.ho.split('|');
      const plan = draftOf();
      plan.handouts[id] = Object.assign({}, plan.handouts[id], { [name]: value });
    } else if (D.bx) {
      const [listKey, i, name] = D.bx.split('|');
      draftOf()[listKey][+i][name] = value;
    } else return;
    if (D.pf === 'cycles') return paint();
    const bar = $('.sgbar', ROOT);
    bar.classList.add('dirty');
    bar.querySelectorAll('[data-save],[data-revert]').forEach(button => (button.disabled = false));
  }

  N().guardLeave(() => !!U.draft);
  N().MOD.sgplan = { render };
})();
