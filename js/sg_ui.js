/* ---------- 시노비가미 시트 (12-01 망령 「세션노트/웹툴 방을 시노비가미로도 · 4판 제작기처럼 빌드를 짜고 PC 로 등록 · 오의/인법/특기/비밀 공개 비공개 · 마스터도 NPC 나 몬스터」) ----------
   캠페인 설정의 룰 시스템이 「시노비가미」일 때 시트 탭에 뜨는 화면 셋:
     sgpc  닌자 시트 — PC. 온 시트는 pcp/<자리>.sg (본인 · GM), 남에게 보이는 쪽은 pc/<자리>.sg (공개로 둔 칸만 추려 저장할 때 같이 쓴다)
     sgnpc NPC · 요마 — GM. 온 시트는 sgn/<id> (GM만), 「PL 에게 보이기」를 켜면 공개 쪽을 sgnp/<id> 에 쓴다
     sgdb  시노비 DB — 인법 · 배경 · 개조/요마무기 · 유파 · 상태이상 (js/sg_db.js · 공유 DB 에만 있다)
   서버 규칙(nt_put)이 PL 에게 pc · pcp 만 쓰게 하므로 PC 시트는 그 두 문서 안에 넣는다.
   고친 것은 초안(U.draft)에 쌓이고 「저장」을 눌러야 올라간다 — 실시간 갱신으로 다시 그려도 적던 글이 안 날아가게. */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, $$, esc, cssu } = window.NT;
  const X = () => window.NT_SG_DB;
  const KINDS = { sgpc: { full: 'pcp', pub: 'pc', npc: false }, sgnpc: { full: 'sgn', pub: 'sgnp', npc: true } };
  const U = {
    sel: {},
    draft: {},
    past: {},
    typing: '',
    filterOpen: false,
    judge: true,
    open: new Set(),
    dbTab: 'ninpo',
    dbQ: '',
    dbF: {},
    dbMore: 150
  };
  let ROOT = null;
  const RANKS = ['', '쿠사', '하급닌자', '하급닌자 지휘관', '중급닌자', '중급닌자 지휘관', '상급닌자', '상급닌자 지휘관', '두령'];
  const NPC_KINDS = ['닌자', '일반인', '요마', '종자', '에니그마'];
  const EMOS = ['', '공감', '불신', '우정', '분노', '애정', '질투', '충성', '모멸', '동경', '열등감', '광신', '살의'];
  const TOOLS = ['병량환', '신통환', '둔갑부'];
  /* 칸 묶음 공개 기본값 — [열쇠, 이름, 처음부터 공개인지] */
  /* 12-13 「기본적으로 시트는 공개 전엔 안 보여야 하니까」: 칸 묶음 · 목록 · 유파(신상)의 공개 기본값은 모두 비공개 — 특기 · 사명도 비공개로 시작 */
  const SECS = [
    ['skills', '특기', false],
    ['tools', '닌구', false],
    ['mission', '사명', false],
    ['secret', '비밀', false],
    ['story', '설정', false],
    ['persons', '인물란 · 감정', false],
    ['merit', '공적점', false]
  ];
  /* 줄마다 공개를 정하는 목록 — [열쇠, 이름, 새 줄의 공개 기본값] */
  const ROWS = [
    ['ninpo', '인법', true],
    ['ougi', '오의', false],
    ['bg', '배경', false],
    ['prize', '프라이즈', true],
    ['enigma', '에니그마', false],
    ['persona', '페르소나', false],
    ['rite', '의식 인법', true]
  ];
  const HEAD = [
    'name',
    'img',
    'size',
    'kind',
    'master',
    'school',
    'sub',
    'rank',
    'age',
    'sex',
    'cover',
    'belief',
    'rule',
    'foe',
    'life',
    'exLife',
    'exLost',
    'hencho'
  ];
  /* 12-01 17:06 망령 「크기는 세션노트 토큰 설정에서 미리 지정해놓을 수 있도록」: 웹툴 플롯 칸 토큰 크기(빈칸 = 보통). 웹툴이 닌자를 불러올 때 읽는다(sg.size) */
  const TOKEN_SIZES = ['', '대형', '거대'];

  const blank = name => ({
    name: name || '',
    img: '',
    kind: '닌자',
    school: '',
    sub: '',
    rank: '중급닌자',
    age: '',
    sex: '',
    cover: '',
    belief: '',
    rule: '',
    foe: '',
    merit: '',
    meritBase: '',
    meritGain: '',
    meritRank: '',
    toolBase: 2,
    toolBuy: 0,
    field: '',
    skills: [],
    gapsX: [],
    wrap: false,
    life: {},
    exLife: 0,
    exLost: 0,
    hencho: [],
    tools: {},
    toolsX: [],
    ninpo: [],
    ougi: [],
    bg: [],
    prize: [],
    enigma: [],
    persona: [],
    rite: [],
    master: '',
    persons: [],
    mission: '',
    secret: '',
    secretsX: [],
    story: '',
    vis: {},
    open: false
  });
  /* 12-13 「유파라던가는 가리기가 안되는데」 · 「인법, 오의, 배경, 프라이즈, 페르소나, 의식 같은 것도 비밀, 인물란, 설정 같은 것처럼 전체 비공개 락」:
     vis 열쇠 = 칸 묶음(SECS) · 목록(ROWS 의 열쇠 — 잠그면 줄 공개와 상관없이 숨긴다) · 'head'(유파 · 신상 = HEAD 중 HEAD_OPEN 이 아닌 것). SECS 밖은 기본 비공개 */
  const HEAD_OPEN = ['name', 'img', 'size', 'kind', 'life', 'exLife', 'exLost', 'hencho'];
  const secPub = (s, key) => {
    const v = (s.vis || {})[key];
    if (v != null) return !!v;
    const sec = SECS.find(x => x[0] === key);
    return sec ? sec[2] : false;
  };
  /* 12-21 시노비 피드백 「비밀도 추가는 가능한데 개별 공개/비공개가 없어서」: 추가 비밀 하나하나의 공개(x.pub) — 정해 두지 않은 옛 칸은 비밀 칸 잠금을 따른다 */
  const xSecretPub = (s, x) => (x.pub != null ? !!x.pub : secPub(s, 'secret'));
  /* 12-23 망령 「프라이즈랑 에니그마도 추가비밀 … 공개 비공개(전체 비밀 추가비밀마다)」: 이 두 목록의 줄은 비밀(secret · secretPub)과 추가 비밀(secretsX: {n, t, pub})을 따로 가진다.
     남에게는 줄이 공개일 때, 그중 공개로 둔 비밀만 보인다 */
  const BOX_LISTS = ['prize', 'enigma'];
  function boxPubOf(row) {
    const open = Object.assign({}, row, { secretsX: (row.secretsX || []).filter(x => x.pub) });
    if (!row.secretPub) delete open.secret;
    return open;
  }
  /* 남에게 보이는 쪽: 이름 · 그림 · 생명력 · 상태이상은 늘 보이고, 나머지는 공개로 둔 것만. 숨긴 줄 수는 hid 에, 통째로 잠근 것은 lock 에(줄 수도 안 알린다) */
  function pubOf(s) {
    const o = { lock: {} };
    const headOpen = secPub(s, 'head');
    if (!headOpen) o.lock.head = 1;
    /* 잠근 칸은 빈 글로 남긴다 — 빠져 있으면 보는 쪽이 새 시트 기본값(계급 「중급닌자」)으로 채운다 */
    for (const k of HEAD) o[k] = headOpen || HEAD_OPEN.includes(k) ? s[k] : '';
    /* 스탠딩 그림은 늘 보인다(웹툴 무대) */
    if ((s.stands || []).length) Object.assign(o, { stands: s.stands, standActive: +s.standActive || 0 });
    if (secPub(s, 'skills')) Object.assign(o, { field: s.field, skills: s.skills, gapsX: s.gapsX, wrap: s.wrap });
    if (secPub(s, 'tools')) Object.assign(o, { tools: s.tools, toolsX: s.toolsX, toolBase: s.toolBase, toolBuy: s.toolBuy });
    for (const k of ['mission', 'secret', 'story', 'persons', 'merit']) if (secPub(s, k)) o[k] = s[k];
    if (secPub(s, 'merit')) Object.assign(o, { meritBase: s.meritBase, meritGain: s.meritGain, meritRank: s.meritRank });
    o.secretsX = (s.secretsX || []).filter(x => xSecretPub(s, x));
    o.hid = {};
    for (const [k] of ROWS) {
      if (!secPub(s, k)) {
        o[k] = [];
        o.lock[k] = 1;
        continue;
      }
      o[k] = (s[k] || []).filter(x => x.pub).map(x => (BOX_LISTS.includes(k) ? boxPubOf(x) : x));
      o.hid[k] = (s[k] || []).length - o[k].length;
    }
    o.vis = s.vis || {};
    return o;
  }
  const gapsOf = s => {
    const g = X().fieldGaps(s.field);
    (s.gapsX || []).forEach((v, i) => {
      if (v) g[i] = true;
    });
    return g;
  };

  /* ----- 읽기 · 초안 ----- */
  const key = (view, id) => view + '/' + id;
  const canFull = (view, id) => N().gm() || (!KINDS[view].npc && N().me() === id);
  function stored(view, id) {
    const K = KINDS[view];
    if (K.npc) return canFull(view, id) ? N().data('sgn', id) : N().data('sgnp', id);
    const full = canFull(view, id) ? (N().data('pcp', id) || {}).sg : null;
    return full || (N().data('pc', id) || {}).sg || null;
  }
  function sheetOf(view, id) {
    const base = stored(view, id) || {};
    const head = KINDS[view].npc ? {} : N().data('pc', id) || {};
    return U.draft[key(view, id)] || Object.assign(blank(head.name), { img: head.image || '' }, base);
  }
  function draftOf(view, id) {
    const k = key(view, id);
    if (!U.draft[k]) U.draft[k] = N().clone(sheetOf(view, id));
    return U.draft[k];
  }
  /* 12-22 망령 「시트 … ui, 조작 등 개선」: 한 단계 되돌리기 — 고치기 직전의 초안을 past 에 쌓는다(null = 초안이 없던 때).
     고치는 곳은 draftOf 가 아니라 editOf 로 초안을 받는다. 글 칸은 칸을 옮길 때 한 번만 쌓는다(onInput) */
  const PAST_MAX = 40;
  function editOf(view, id) {
    const k = key(view, id);
    U.past[k] = (U.past[k] || []).concat(U.draft[k] ? JSON.stringify(U.draft[k]) : null).slice(-PAST_MAX);
    U.typing = '';
    return draftOf(view, id);
  }
  function undo(view, id) {
    const k = key(view, id);
    const past = U.past[k] || [];
    if (!past.length) return;
    const now = JSON.stringify(U.draft[k]);
    let before = past.pop();
    while (before === now && past.length) before = past.pop();
    if (before) U.draft[k] = JSON.parse(before);
    else delete U.draft[k];
    U.typing = '';
    N().render();
  }
  function dropDraft(view, id) {
    delete U.draft[key(view, id)];
    delete U.past[key(view, id)];
    U.typing = '';
  }
  function ids(view) {
    if (!KINDS[view].npc) return N().list('pc');
    return N().list(N().gm() ? 'sgn' : 'sgnp');
  }
  /* 온 시트는 본인 · GM 만 읽는 문서에, 공개 사본은 pubOf 가 거른 것만. head = PC 공개 문서에 같이 고칠 칸(이름 · 그림 · 스탠딩) */
  async function writeSheet(view, id, s, head) {
    if (KINDS[view].npc) {
      if (!(await N().put('sgn', id, s, 'gm'))) return false;
      if (s.open) await N().put('sgnp', id, pubOf(s), 'pub');
      else if (N().doc('sgnp', id)) await N().del('sgnp', id);
      return true;
    }
    const priv = Object.assign({}, N().data('pcp', id) || {}, { sg: s });
    const pub = Object.assign({}, N().data('pc', id) || {}, head, { sg: pubOf(s) });
    return (await N().put('pcp', id, priv, 'pl:' + id)) && (await N().put('pc', id, pub));
  }
  async function save(view, id) {
    const s = U.draft[key(view, id)];
    if (!s) return;
    const head = { name: s.name, image: s.img, stands: s.stands || [], standActive: +s.standActive || 0 };
    if (!(await writeSheet(view, id, s, head))) return;
    dropDraft(view, id);
    N().toast('저장했어요');
    N().render();
  }
  /* 12-01 17:35 망령 (시노비 도안 · 핸드아웃 배부) 「둘 다」: 도안(js/sg_plan.js)의 「시트에 넣기」 — 그 PC 닌자 시트의 사명 · 비밀만 고쳐 저장한다.
     저장 길은 save 와 같다: 온 시트는 pcp(그 PL 과 GM 만), 공개 사본은 pubOf 가 거른 것만 pc 에. 비밀 칸의 공개 설정(secPub)은 건드리지 않는다 */
  async function handout(id, mission, secret) {
    const head = N().data('pc', id) || {};
    const sheet = N().clone(Object.assign(blank(head.name), { img: head.image || '' }, stored('sgpc', id) || {}));
    Object.assign(sheet, { mission, secret });
    /* 12-14 전체 검토: 도안은 사명을 「공개」라고 적는데 시트 기본값이 비공개(12-13)라 배부한 사명이 남에게 안 보였다 — 공개를 따로 정한 적 없는 시트만 사명 칸을 연다 */
    if (mission && (sheet.vis || {}).mission == null) sheet.vis = Object.assign({}, sheet.vis, { mission: true });
    dropDraft('sgpc', id);
    return writeSheet('sgpc', id, sheet, {});
  }
  /* 12-23 망령 「프라이즈랑 에니그마는 도안에서 시트쪽으로 복사해서 가져오는 기능」: row = 시트 줄 꼴(js/sg_box.js sheetRowOf — 고른 조각만 들어 있다).
     같은 이름이 이미 있으면 고른 조각만 새 글로 덮고, 시트에서 정해 둔 공개 설정은 그대로 둔다 */
  function mergeBox(s, list, row) {
    const old = (s[list] || []).find(x => x.n === row.n);
    if (!old) {
      const pub = ROWS.find(x => x[0] === list)[2];
      s[list] = (s[list] || []).concat(Object.assign({ fx: '', secret: '', secretsX: [] }, N().clone(row), { pub }));
      return;
    }
    if (row.fx != null) old.fx = row.fx;
    if (row.secret != null) old.secret = row.secret;
    for (const x of row.secretsX || []) {
      const same = (old.secretsX || []).find(y => y.n === x.n);
      if (same) same.t = x.t;
      else old.secretsX = (old.secretsX || []).concat(N().clone(x));
    }
  }
  /* 보고 있는 시트의 초안에 넣기(저장은 시트에서) */
  function takeBox(view, id, list, row) {
    mergeBox(editOf(view, id), list, row);
    paint();
    markDirty(view, id);
  }
  /* 도안에서 바로 그 시트에 저장. 고치는 중이던 초안이 있으면 초안에도 같이 넣어, 나중에 그 초안을 저장해도 빠지지 않는다 */
  async function putBox(view, id, list, row) {
    const head = KINDS[view].npc ? {} : N().data('pc', id) || {};
    const sheet = N().clone(Object.assign(blank(head.name), { img: head.image || '' }, stored(view, id) || {}));
    mergeBox(sheet, list, row);
    if (U.draft[key(view, id)]) mergeBox(editOf(view, id), list, row);
    return writeSheet(view, id, sheet, {});
  }
  async function create(view) {
    const npc = KINDS[view].npc;
    const name = await N().promptBox(npc ? '새 NPC · 요마 이름' : '새 닌자 이름', '', '');
    if (name == null || !name.trim()) return;
    const id = N().uid(npc ? 'sn' : 'p');
    const s = blank(name.trim());
    if (npc) await N().put('sgn', id, s, 'gm');
    else {
      await N().put('pc', id, { name: s.name, image: '', player: '', sub: '', order: N().list('pc').length, log: [], sg: pubOf(s) }, 'pub');
      await N().put('pcp', id, { sg: s }, 'pl:' + id);
    }
    U.sel[view] = id;
    N().render();
  }
  async function remove(view, id) {
    const s = sheetOf(view, id);
    if (!(await N().confirmBox(`「${s.name || '(이름 없음)'}」 시트를 지울까요?`, '지우기'))) return;
    dropDraft(view, id);
    if (KINDS[view].npc) {
      await N().del('sgn', id);
      if (N().doc('sgnp', id)) await N().del('sgnp', id);
    } else {
      await N().del('pcp', id);
      await N().del('pc', id);
    }
    U.sel[view] = '';
    N().render();
  }

  /* ----- 그리기 조각 ----- */
  const text = (s, f, E, ph, cls) =>
    E
      ? `<input type="text" class="${cls || ''}" data-f="${f}" value="${esc(s[f] || '')}" placeholder="${esc(ph || '')}">`
      : `<span class="sgv">${esc(s[f] || '—')}</span>`;
  const area = (s, f, E, ph) =>
    E
      ? `<textarea data-f="${f}" rows="3" placeholder="${esc(ph || '')}">${esc(s[f] || '')}</textarea>`
      : `<div class="sgv pre">${esc(s[f] || '—')}</div>`;
  const pick = (s, f, E, opts, blankLabel) =>
    E
      ? `<select data-f="${f}">${opts.map(o => `<option value="${esc(o)}" ${o === (s[f] || '') ? 'selected' : ''}>${esc(o || blankLabel || '')}</option>`).join('')}</select>`
      : `<span class="sgv">${esc(s[f] || blankLabel || '—')}</span>`;
  const lab = (name, html) => `<label class="lbl"><span>${esc(name)}</span>${html}</label>`;
  const eye = (on, attr, E) =>
    E
      ? `<button type="button" class="sgeye ${on ? 'on' : ''}" ${attr} title="${on ? '모두에게 공개 — 눌러서 숨기기' : '나와 GM 만 — 눌러서 공개'}">${on ? '👥 공개' : '🔒 비공개'}</button>`
      : '';
  const secHead = (s, key2, E, extra) =>
    `<div class="sgsec"><b>${esc(SECS.find(x => x[0] === key2)[1])}</b>${eye(secPub(s, key2), `data-secvis="${key2}"`, E)}${extra || ''}</div>`;
  const hidden = name => `<div class="sgsec"><b>${esc(name)}</b><span class="small dim">🔒 비공개</span></div>`;

  const COND_MARK = { true: ['ok', '✓'], false: ['no', '✗'], null: ['', '?'] };
  function condHtml(s) {
    const checks = X().schoolChecks(s);
    if (!checks) return '';
    return `<span class="small dim">유파 조건</span>${checks.map(c => `<span class="sgcond ${COND_MARK[c.ok][0]}" title="${c.ok == null ? '자동으로 못 읽는 조건이에요 — 직접 확인해 주세요' : ''}">${COND_MARK[c.ok][1]} ${esc(c.text)}</span>`).join('')}`;
  }
  /* 시트의 인법 한 줄이 DB 의 습득 제한(유파 · 하위유파 · 계급)에 걸리면 경고 칩 */
  function blockChips(s, name) {
    const d = X().find('ninpo', name);
    return d
      ? X()
          .ninpoBlocks(d, s)
          .map(t => `<span class="sgcond no" title="이 시트의 유파 · 계급으로는 습득 제한에 걸려요">⚠ ${esc(t)}</span>`)
          .join('')
      : '';
  }
  /* 12-01 망령 「개선 개선 개선」: 시트 한 줄 셈 — 특기 · 인법(타입별) · 오의 수와 배경 공적점 합계 (계급별 한도는 따지지 않고 수만 보여 준다) */
  /* 통솔력과 이 캐릭터를 주인으로 둔 종자(NPC 시트의 분류 「종자」 · 주인 칸이 이 이름) — GM 에게만 NPC 시트가 보이므로 PL 화면에는 통솔력만 */
  function leadChip(s) {
    const lead = X().leadOf(s.rank);
    const mine = (N().list('sgn') || [])
      .map(row => N().data('sgn', row.id || row) || {})
      .filter(npc => npc.kind === '종자' && npc.master && npc.master === s.name);
    return `<span class="sgcond ${mine.length > lead ? 'no' : ''}" title="한 장면에 낼 수 있는 종자 수">통솔력 ${lead}${mine.length ? ` · 종자 ${mine.length}명 (${esc(mine.map(npc => npc.name).join(' · '))})` : ''}</span>`;
  }
  function countsHtml(s) {
    const byType = t => (s.ninpo || []).filter(n => n.type === t).length;
    const pts = (s.bg || []).reduce((sum, b) => sum + (parseInt(b.pt, 10) || 0), 0);
    const rank = X().rankChecks(s);
    const chip = r => {
      const fine = r.upTo ? r.have <= r.max : r.have === r.max;
      return `<span class="sgcond ${fine ? 'ok' : 'no'}" title="${esc(s.rank)} 한도">${fine ? '✓' : r.have > r.max ? '⚠ 넘침' : '모자람'} ${esc(r.label)} ${r.have} / ${r.max}</span>`;
    };
    const free = s.kind && s.kind !== '닌자';
    const chips = free
      ? `<span class="small dim">분류 「${esc(s.kind)}」 — 계급 한도는 따지지 않아요</span>${leadChip(s)}`
      : rank
        ? rank.rows.map(chip).join('') +
          `<span class="sgcond">${rank.merit ? `공적점 ${rank.merit}점 소비` : '공적점 소비 없음'}</span>${leadChip(s)}`
        : '<span class="small dim">이 계급의 한도는 아직 표에 없어요</span>';
    return `<div class="row sgcounts">${chips}</div><div class="small dim">인법 공격 ${byType('공격')} · 서포트 ${byType('서포트')} · 장비 ${byType('장비')} · 배경 ${(s.bg || []).length} (공적점 합계 ${pts > 0 ? '+' : ''}${pts})</div>`;
  }
  /* 12-01 망령 「여기도 좀 제대로 꾸며놓으시고요」: 머리칸 = 큰 초상 + 이름 줄(이름 · 유파 · 계급) + 신상 칸 + 긴 글 칸(법식 · 숙적), 그 아래 「작성 점검」 상자 */
  /* 12-01 망령 「유파는 왜 리스트업이 안되는 것이고」: 유파는 DB 유파 표에서 고른다(적어 넣는 칸 + 자동완성이 아니라 목록). 표에 없는 이름이 이미 적혀 있으면 그것도 목록에 남긴다.
     DB 를 아직 못 읽었으면 적는 칸으로 */
  /* 12-01 17:31 망령 「유파는 리스트업 저렇게 하지 말고 마찬가지로 목록 UI 뜨게 하자고」: 고르는 칸(select) 대신 단추 → 인법과 같은 고르기 창(pickSchool — 법식 · 숙적 · 조건이 보인다) */
  function schoolPick(s, E) {
    if (!E) return `<span class="sgv">${esc(s.school || '—')}</span>`;
    if (!X().DB.school.length) return `<input type="text" data-f="school" value="${esc(s.school || '')}" placeholder="유파 이름">`;
    return `<button type="button" class="btn sgpickbtn" data-schoolpick>${esc(s.school || '유파 고르기')}</button>`;
  }
  function pickSchool(view, id) {
    const line = (label, text) => (text ? `${label} — ${text}` : '');
    /* 17:36 망령 「유파 고르기도 필터 좀 넣어」 · 18:54 「유파는 필터에 대표적으로 팩션으로 나누면 되잖아」: 대표 유파(유파 표의 faction 칸 — 12-01 20:40 새 시트로 바꾸며 이름 앞머리 대신 칸으로) · 6대/하위/고류(tier 칸) · 습득 조건이 있는지로 거른다
       (gate 는 이 창에서만 쓰는 칸. 특기분야는 대표 유파와 일대일이라 필터에서 뺐다 — 줄에는 그대로 보인다) */
    const all = X().DB.school.map(d =>
      Object.assign({}, d, {
        fx: [line('법식', d.rule), line('숙적', d.foe), line('조건', d.cond)].filter(Boolean).join('\n'),
        faction: d.faction || '그 밖',
        tier: d.tier || '그 밖',
        gate: d.cond && d.cond !== '없음' ? '조건 있음' : '조건 없음'
      })
    );
    const filters = [
      ['faction', '대표 유파'],
      ['tier', '6대 · 하위 · 고류'],
      ['gate', '습득 조건']
    ];
    const P = {
      key: 'school',
      name: '유파',
      types: [],
      filters,
      metas: x => (x.field ? [`특기분야 ${x.field}`] : []),
      has: (sheet, x) => sheet.school === x.n
    };
    openPicker({
      P,
      all,
      sheet: () => sheetOf(view, id),
      add: x => {
        const sheet = editOf(view, id);
        sheet.school = x.n;
        fillSchool(sheet);
        N().closeModal();
        paint();
        markDirty(view, id);
      }
    });
  }
  /* 12-01 17:31 망령 「신념은 리스트업 시켜둬」: 신념 여섯(12-01 22:06 망령이 준 표와 같음 — 풀이는 DB 의 gloss). 이미 다른 글이 적혀 있으면 그것도 목록에 남는다(pick 이 그대로 둔다) */
  const BELIEFS = ['', '흉', '율', '아', '정', '충', '화'];
  /* 12-01 망령 「포켓몬 처럼 카드랄까 닌자 두루마리 같은 느낌으로 꾸며도 되잖아」: 머리칸은 두루마리 한 폭 — 위아래 축(sgrod) 사이 종이에 초상 액자 · 붓글씨 이름 · 계급 낙관.
     고칠 때의 칸은 상자가 아니라 밑줄만 (css/sg.css .sgscroll) */
  /* 12-14 전체 검토: 종자의 주인은 이름을 손으로 적어야 했고, 웹툴은 이름이 글자까지 같아야 잇는다 — 이 캠페인의 닌자 · NPC 이름에서 고른다(이미 적힌 다른 이름은 목록에 남긴다) */
  function masterNames(s) {
    const names = N()
      .list('pc')
      .concat(N().list('sgn'))
      .map(d => (d.sg && d.sg.name) || d.name || '')
      .filter(name => name && name !== s.name);
    return [...new Set(['', ...names, s.master || ''])];
  }
  function headHtml(s, E, npc) {
    const school = schoolPick(s, E);
    const port = `<div class="sgport ${E ? 'updz' : ''}" data-port ${E ? 'data-cut="포트레이트"' : ''}><div class="pv" style="${s.img ? `background-image:url('${cssu(s.img)}')` : ''}"></div>${E ? '<b>＋ 그림</b>' : ''}</div>`;
    const top = E
      ? `<div class="sgidtop">${lab('이름', text(s, 'name', E, '닌자의 이름', 'sgbig'))}${lab('유파', school)}${lab('계급', pick(s, 'rank', E, RANKS))}${npc ? lab('분류', pick(s, 'kind', E, NPC_KINDS)) : ''}${lab('토큰 크기', pick(s, 'size', E, TOKEN_SIZES, '보통'))}</div>`
      : `<div class="sgtitle"><b>${esc(s.name || '(이름 없음)')}</b>${s.rank ? `<span class="sgseal">${esc(s.rank)}</span>` : ''}<span class="sgschool">${esc(s.school || '')}${npc && s.kind ? ' · ' + esc(s.kind) : ''}</span></div>`;
    const beliefNote = s.belief ? X().glossOf('신념', s.belief) : '';
    const who = `<div class="sgfields">${lab('연령', text(s, 'age', E))}${lab('성별', text(s, 'sex', E))}${lab('대외적 신분', text(s, 'cover', E))}${lab('신념', pick(s, 'belief', E, BELIEFS.includes(s.belief || '') ? BELIEFS : BELIEFS.concat(s.belief)))}</div>${beliefNote ? `<div class="small dim">신념 「${esc(s.belief)}」 — ${esc(beliefNote)}</div>` : ''}`;
    const master = npc && s.kind === '종자' ? lab('주인', pick(s, 'master', E, masterNames(s))) : '';
    const long = `<div class="sgfields wide">${lab('법식', text(s, 'rule', E))}${lab('숙적', text(s, 'foe', E))}${master}</div>`;
    const headLocked = !E && (s.lock || {}).head;
    const cond = condHtml(s);
    const check = `<div class="sgcheck"><div class="sgcheckh"><b>${E ? '작성 점검' : '시트'}</b>${E ? `<span class="small dim">유파 · 신상</span>${eye(secPub(s, 'head'), 'data-secvis="head"', E)}` : ''}<span class="sp"></span>${E ? `<button type="button" class="btn xs ghost" data-stands title="웹툴 무대에 서는 누끼 그림 · 표정">스탠딩 ${(s.stands || []).length || ''}</button>` : ''}<button type="button" class="btn xs" data-brief>한 장 요약</button>${E ? '<button type="button" class="btn xs ghost" data-school title="DB 의 유파 표에서 법식 · 숙적 · 특기분야를 채워요">유파 값 채우기</button>' : ''}</div>${E ? countsHtml(s) : ''}${cond ? `<div class="row sgcounts">${cond}</div>` : ''}</div>`;
    return `<div class="sgscroll"><i class="sgrod"></i><div class="sghead">${port}<div class="sgid">${top}${headLocked ? '<div class="small dim">🔒 유파 · 신상 비공개</div>' : who + long}</div></div><i class="sgrod"></i></div>${check}`;
  }
  function lifeHtml(s, E) {
    const boxes = X()
      .FIELDS.map(f => {
        const lost = (s.life || {})[f] === false;
        return `<button type="button" class="sglife ${lost ? 'off' : ''}" ${E ? `data-life="${f}"` : 'disabled'}>${f}</button>`;
      })
      .join('');
    const ex = Array.from({ length: +s.exLife || 0 }, (_, i) => {
      const lost = i >= (+s.exLife || 0) - (+s.exLost || 0);
      return `<button type="button" class="sglife ex ${lost ? 'off' : ''}" ${E ? `data-exlost="${i}"` : 'disabled'}>추가</button>`;
    }).join('');
    const chips = (s.hencho || [])
      .map((h, i) => {
        const d = X().find('hencho', h) || {};
        return `<div class="sghen"><b>${esc(d.icon || '')} ${esc(h)}</b><span class="small">${esc(d.fx || '')}</span>${d.cure ? `<span class="sgmeta">회복 《${esc(d.cure)}》</span>` : ''}${E ? `<button type="button" data-hdel="${i}" aria-label="상태이상 빼기">×</button>` : ''}</div>`;
      })
      .join('');
    return `<div class="sgsec"><b>생명력 · 상태이상</b>${E ? `<span class="row" style="gap:4px"><span class="small dim">추가 생명력</span><button type="button" class="btn xs ghost" data-ex="-1">−</button><b>${+s.exLife || 0}</b><button type="button" class="btn xs ghost" data-ex="1">＋</button></span><span class="sp"></span><button type="button" class="btn xs" data-pick="hencho">＋ 상태이상 걸기</button>` : ''}</div>
    <div class="sglifes">${boxes}${ex}</div>
    <div class="sghens">${chips || '<span class="small dim">상태이상 없음</span>'}</div>`;
  }
  function skillHtml(s, E) {
    const gaps = gapsOf(s);
    const own = new Set(s.skills || []);
    const tv = name => (U.judge ? X().target(name, s.skills, gaps, s.wrap) : null);
    const gapCell = i => `<button type="button" class="sggap ${gaps[i] ? 'on' : ''}" ${E ? `data-gap="${i}"` : 'disabled'} aria-label="갭"></button>`;
    const head = X()
      .FIELDS.map(
        (f, c) =>
          `${gapCell(c)}<button type="button" class="sgfh ${s.field === f ? 'on' : ''}" ${E ? `data-field="${f}"` : 'disabled'} title="${esc([X().glossOf('분야', f), E ? '눌러서 특기분야로 정하기' : ''].filter(Boolean).join(' — '))}">${f}</button>`
      )
      .join('');
    const rows = X()
      .SKILLS.map((row, r) => {
        const cells = row
          .map((name, c) => {
            const t = tv(name);
            return `<span class="sggapcol ${gaps[c] ? 'on' : ''}"></span><button type="button" class="sgsk ${own.has(name) ? 'on' : ''}" data-skill="${esc(name)}" title="${esc(X().glossOf('특기', name))}">${esc(name)}${t ? `<i>${t.value}</i>` : ''}</button>`;
          })
          .join('');
        return `<span class="sgrn">${r + 2}</span>${cells}`;
      })
      .join('');
    return `${secHead(s, 'skills', E, `<span class="sp"></span><span class="small dim">특기 ${own.size}개</span><label class="chk small"><input type="checkbox" data-judge ${U.judge ? 'checked' : ''}> 목표값 보기</label>${E ? `<label class="chk small" title="마계공학처럼 표의 양 끝(요술 · 기술)이 이어질 때"><input type="checkbox" data-wrap ${s.wrap ? 'checked' : ''}> 양 끝 이어짐</label>` : ''}`)}
    <div class="sgskwrap"><div class="sgskill"><span class="sgrn"></span>${head}${rows}</div></div>`;
  }
  /* 12-13 닌구 아래 「기본 소지 · 공적점으로 얻음」 — 공적점 셈(meritOf)에 쓴다 */
  const numField = (s, f, E, ph) =>
    E
      ? `<input type="number" class="n" data-f="${f}" value="${esc(s[f] == null ? '' : String(s[f]))}" placeholder="${esc(ph || '0')}">`
      : `<span class="sgv">${esc(s[f] === '' || s[f] == null ? ph || '0' : String(s[f]))}</span>`;
  function toolCountHtml(s, E) {
    const m = X().meritOf(s);
    return `<div class="row sgtoolcnt"><label class="lbl"><span>기본 소지 닌구</span>${numField(s, 'toolBase', E, '2')}</label><label class="lbl"><span>공적점으로 얻은 닌구</span>${numField(s, 'toolBuy', E)}</label><span class="small dim" data-meritcalc="tool">개당 ${m.toolCost}점 · 닌구 소비 ${m.tools}점</span></div>`;
  }
  /* 공적점 칸: 기본 · 획득 · 계급(기타) 소비는 손으로, 배경 · 닌구 소비와 남은 점수는 셈 */
  function meritCalc(s) {
    const m = X().meritOf(s);
    const odd = m.odd.length ? ` · 셈에서 뺀 배경 ${m.odd.map(n => `「${esc(n)}」`).join(' ')}` : '';
    return `소비 ${m.spent}점 = 배경 ${m.bg} + 닌구 ${m.tools} + 계급 · 기타 ${m.rank} · <b>남은 공적점 ${m.left}점</b> (기본 ${m.base} + 획득 ${m.gain} − 소비 ${m.spent})${odd}`;
  }
  function meritHtml(s, E) {
    const fields = `<div class="sgfields">${lab('기본 공적점', numField(s, 'meritBase', E))}${lab('획득 공적점', numField(s, 'meritGain', E))}${lab('계급 · 기타 소비', numField(s, 'meritRank', E))}</div>`;
    const memo = E || s.merit ? `<div class="sgmeritmemo">${lab('메모', text(s, 'merit', E, '공적점 메모'))}</div>` : '';
    return `${secHead(s, 'merit', E)}${fields}<div class="small sgmeritcalc" data-meritcalc="all">${meritCalc(s)}</div>${memo}`;
  }
  function toolHtml(s, E) {
    const num = (name, val, attr) =>
      `<span class="sgtool"><b>${esc(name)}</b>${E ? `<button type="button" class="btn xs ghost" ${attr}="-1">−</button>` : ''}<i>${val}</i>${E ? `<button type="button" class="btn xs ghost" ${attr}="1">＋</button>` : ''}</span>`;
    const base = TOOLS.map(t => num(t, +(s.tools || {})[t] || 0, `data-tool="${t}" data-d`)).join('');
    const extra = (s.toolsX || [])
      .map((t, i) =>
        E
          ? `<span class="sgtool"><input type="text" data-li="toolsX|${i}|n" value="${esc(t.n || '')}" placeholder="특수닌구"><input type="number" class="n" data-li="toolsX|${i}|c" value="${+t.c || 0}"><button type="button" class="btn xs ghost danger" data-del="toolsX|${i}">×</button></span>`
          : `<span class="sgtool" title="${esc((X().find('tool', t.n) || {}).fx || '')}"><b>${esc(t.n || '')}</b><i>${+t.c || 0}</i></span>`
      )
      .join('');
    return `${secHead(s, 'tools', E, E ? '<span class="sp"></span><button type="button" class="btn xs" data-pick="tool">DB 에서 고르기</button><button type="button" class="btn xs ghost" data-add="toolsX">＋ 직접 적기</button>' : '')}<div class="row sgtoolrow">${base}${extra}</div>${toolCountHtml(s, E)}`;
  }
  const targetChip = (s, skill) => {
    const t = skill && X().POS[skill] ? X().target(skill, s.skills, gapsOf(s), s.wrap) : null;
    return t ? `<span class="sgtv" title="${t.d ? `《${esc(t.by)}》에서 ${t.d}칸` : '가진 특기'}">목표 ${t.value}</span>` : '';
  };
  const modList = text =>
    String(text || '')
      .split(/[,·/]+/)
      .map(v => v.trim())
      .filter(Boolean);
  /* 12-01 망령 「UI를 이렇게 투박하게 해둘 이유는 없잖아」: 줄은 읽는 카드로 보이고, 「고치기」를 눌러야 이름표 붙은 입력 칸이 펼쳐진다 (U.open) */
  const field = (label, html, cls) => `<label class="sgf ${cls || ''}"><span>${label}</span>${html}</label>`;
  const inputOf = (list, i, f, val, ph) => `<input type="text" data-li="${list}|${i}|${f}" value="${esc(val || '')}" placeholder="${esc(ph || '')}">`;
  const selectOf = (list, i, f, val, options) =>
    `<select data-li="${list}|${i}|${f}">${options.map(o => `<option ${o === (val || '') ? 'selected' : ''}>${o}</option>`).join('')}${val && !options.includes(val) ? `<option selected>${esc(val)}</option>` : ''}</select>`;
  const areaOf = (list, i, f, val, ph) =>
    `<textarea data-li="${list}|${i}|${f}" rows="3" placeholder="${esc(ph || '')}">${esc(val || '')}</textarea>`;
  function skillSelect(list, i, val) {
    const groups = X()
      .FIELDS.map(
        (f, c) =>
          `<optgroup label="${f}">${X()
            .SKILLS.map(row => `<option ${row[c] === val ? 'selected' : ''}>${row[c]}</option>`)
            .join('')}</optgroup>`
      )
      .join('');
    return `<select data-li="${list}|${i}|skill"><option value="">없음 · 자유</option>${groups}${val && !X().POS[val] ? `<option selected>${esc(val)}</option>` : ''}</select>`;
  }
  const meta = text => (text ? `<span class="sgmeta">${esc(text)}</span>` : '');
  /* 12-01 망령 「그냥 클릭해서 변경창에 들어가거나 드래그로 순서조절 정도는 되어야지」: 카드 머리를 누르면 펼쳐지고, 끌어서 순서를 바꾼다. 손가락 화면에서는 ▲▼.
     12-01 망령 「드래그칸 … 하지 말고 그냥 아무거나 누를 수 있게」: 손잡이를 없애고 줄 어디를 잡아도 끌린다 — 접힌 줄은 카드 통째로, 펼친 줄은 머리만(칸 안 글을 고를 수 있게) */
  function rowCard(list, i, x, E, head, body, form) {
    const open = E && U.open.has(`${list}|${i}`);
    const grab = E ? `draggable="true" data-grip="${list}|${i}"` : '';
    const tools = E
      ? `<span class="sgrtools"><span class="sgmove"><button type="button" class="btn xs ghost" data-move="${list}|${i}|-1" aria-label="위로">▲</button><button type="button" class="btn xs ghost" data-move="${list}|${i}|1" aria-label="아래로">▼</button></span>${eye(x.pub, `data-pubt="${list}|${i}"`, true)}<button type="button" class="btn xs ${open ? '' : 'ghost'}" data-edit="${list}|${i}">${open ? '접기' : '고치기'}</button><button type="button" class="btn xs ghost danger" data-del="${list}|${i}" aria-label="지우기">×</button></span>`
      : '';
    return `<div class="sgrow ${open ? 'open' : ''} ${E ? 'can' : ''}" ${E ? `data-row="${list}|${i}"` : ''} ${open ? '' : grab}><div class="sgrh" ${open ? grab : ''}><b class="sgname">${esc(x.n || '(이름 없음)')}</b>${head}${tools}</div>${body}${open ? `<div class="sgform">${form}</div>` : ''}</div>`;
  }
  /* 줄 번호가 밀리므로 그 목록의 펼친 줄은 모두 접는다 */
  function foldRows(list) {
    [...U.open].filter(k => k.startsWith(list + '|')).forEach(k => U.open.delete(k));
  }
  function dropRow(s, list, i) {
    s[list].splice(i, 1);
    foldRows(list);
  }
  function moveRow(s, list, from, to) {
    const rows = s[list] || [];
    if (from === to || to < 0 || to >= rows.length) return false;
    rows.splice(to, 0, rows.splice(from, 1)[0]);
    foldRows(list);
    return true;
  }
  /* 끌어 놓기: 줄을 잡아 같은 목록의 다른 줄 위에 놓는다 */
  let DRAG = null;
  function onDrag(e, view) {
    const row = e.target.closest && e.target.closest('.sgrow[data-row]');
    if (e.type === 'dragstart') {
      const grip = e.target.closest('[data-grip]');
      if (!grip) return;
      DRAG = grip.dataset.grip;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', DRAG);
      const card = grip.closest('.sgrow');
      e.dataTransfer.setDragImage(card, 12, 12);
      return;
    }
    if (e.type === 'dragend') {
      DRAG = null;
      $$('.sgrow.over', ROOT || document).forEach(r => r.classList.remove('over'));
      return;
    }
    if (!DRAG || !row || row.dataset.row.split('|')[0] !== DRAG.split('|')[0]) return;
    e.preventDefault();
    if (e.type === 'dragover') {
      $$('.sgrow.over', row.parentNode).forEach(r => r !== row && r.classList.remove('over'));
      return row.classList.add('over');
    }
    const [list, from] = DRAG.split('|');
    const id = U.sel[view];
    DRAG = null;
    if (!moveRow(editOf(view, id), list, +from, +row.dataset.row.split('|')[1])) return;
    paint();
    markDirty(view, id);
  }
  const fxText = text => (text ? `<div class="sgfx pre">${esc(text)}</div>` : '');
  function ninpoRow(s, x, i, E) {
    const auto = X().ninpoAutoText(x);
    /* 예전에 넣은 줄에는 free 표시가 없다 — DB 의 같은 이름 인법이 《자유》면 같이 알린다 */
    const needSkill = !x.skill && (x.free || (X().find('ninpo', x.n) || {}).skill === '자유');
    const skillMeta = needSkill ? '<span class="sgcond no">⚠ 《자유》 — 지정특기를 골라요</span>' : meta(`《${x.skill || '없음'}》`);
    const head = `<span class="tag sgt-${esc(x.type || '')}">${esc(x.type || '')}</span>${skillMeta}${meta(`간격 ${x.range || '없음'}`)}${meta(`코스트 ${x.cost || '없음'}`)}${targetChip(s, x.skill)}${blockChips(s, x.n)}`;
    const body = `${fxText(x.fx)}${x.memo ? `<div class="small dim pre sgflavor">${esc(x.memo)}</div>` : ''}${auto ? `<div class="small dim">웹툴 자동: ${esc(auto)}</div>` : ''}`;
    const form = `${field('인법명', inputOf('ninpo', i, 'n', x.n), 'w2')}${field('타입', selectOf('ninpo', i, 'type', x.type, ['공격', '서포트', '장비']))}${field('지정특기', skillSelect('ninpo', i, x.skill))}${field('간격', inputOf('ninpo', i, 'range', x.range))}${field('코스트', inputOf('ninpo', i, 'cost', x.cost))}${field('효과', areaOf('ninpo', i, 'fx', x.fx), 'full')}${field('코멘트 · 연출 대사 <i>웹툴에서 쓸 때 채팅과 연출에 함께 나와요</i>', areaOf('ninpo', i, 'memo', x.memo), 'full')}${field('자동화 구문 <i>비우면 효과 글을 읽어요 — 접근전2 · 사격전1 · 집단전1 · 상태이상:마비 · 회피-2 · 명중+1 · 범위(여럿) · 범위2(2명까지) · 스페셜11 · 스페셜-1</i>', inputOf('ninpo', i, 'auto', x.auto, '예: 접근전1 상태이상:마비'), 'full')}`;
    return rowCard('ninpo', i, x, E, head, body, form);
  }
  /* 12-01 망령 「오의는 리스트 중에서 고를 수 있게 · 장점/단점 커스텀 · 각각의 효과도 보여줘야」: 강점 · 결점은 칩으로, 칩마다 개조 DB 의 효과 글 */
  function modChips(x, i, E) {
    const chips = (fieldName, type) =>
      modList(x[fieldName])
        .map((name, k) => {
          const row = X().find('mod', name);
          return `<div class="sgmod ${type === '강점' ? 'str' : 'weak'}"><b>${type} · ${esc(name)}</b><span class="small">${esc(row ? row.fx : '직접 적은 개조')}</span>${E ? `<button type="button" data-moddel="${i}|${fieldName}|${k}" aria-label="빼기">×</button>` : ''}</div>`;
        })
        .join('');
    return chips('str', '강점') + chips('weak', '결점');
  }
  /* 12-01 망령 「오의는 간파 판정으론 … 공용 설정으로 할게 아니라, 오의마다 간파 판정을 요구하게 하는 것을 개별로 설정」: 오의 줄마다 insight(간파 판정 필요) 칸 — 웹툴 sg_room 이 읽는다 */
  function ougiRow(s, x, i, E) {
    const info = (X().OUGI_INFO.find(o => o[0] === x.fx) || [])[1] || '';
    const tint = X().ougiTint(x);
    const deco = `${x.mark ? `<span class="sgmark" style="${tint ? `color:${tint};border-color:${tint}` : ''}">${esc(x.mark)}</span>` : ''}${x.sub ? `<span class="sgsub" style="${tint ? `color:${tint}` : ''}">${esc(x.sub)}</span>` : ''}`;
    const head = `${deco}<span class="tag sgt-오의" style="${tint ? `background:${tint};border-color:${tint}` : ''}">${esc(x.fx || '효과 없음')}</span>${meta(`《${x.skill || '없음'}》`)}${x.insight ? meta('간파 판정 필요') : ''}${targetChip(s, x.skill)}`;
    const body = `${info ? `<div class="sgfx">${esc(info)}</div>` : ''}<div class="sgmods">${modChips(x, i, E)}</div>${
      E
        ? `<div class="row" style="gap:6px;margin-top:4px"><button type="button" class="btn xs" data-modpick="${i}|str">＋ 강점</button><button type="button" class="btn xs" data-modpick="${i}|weak">＋ 결점</button></div>`
        : ''
    }${x.desc ? `<div class="small dim pre">${esc(x.desc)}</div>` : ''}${x.cut ? `<div class="sgcut" style="background-image:url('${cssu(x.cut)}')" title="컷인 그림"></div>` : ''}`;
    const decoForm = `${field('빛깔', selectOf('ougi', i, 'tint', x.tint, [''].concat(Object.keys(X().OUGI_TINTS))))}${field('빛깔 직접 <i>#rrggbb</i>', inputOf('ougi', i, 'tintHex', x.tintHex, '#c8553d'))}${field('문양', selectOf('ougi', i, 'mark', x.mark, [''].concat(X().OUGI_MARKS)))}${field('효과음 <i>웹툴 컷인</i>', selectOf('ougi', i, 'se', x.se, [''].concat(Object.keys(X().OUGI_SOUNDS))))}${field('부제 <i>이름 옆 · 컷인에 작게</i>', inputOf('ougi', i, 'sub', x.sub), 'w2')}${field('컷인 그림 <i>비우면 초상</i>', `<span class="row" style="gap:6px">${inputOf('ougi', i, 'cut', x.cut, '그림 주소')}<button type="button" class="btn xs" data-ougicut="${i}">그림 올리기</button></span>`, 'full')}`;
    const form = `${field('오의명', inputOf('ougi', i, 'n', x.n), 'w2')}${field(
      '효과',
      selectOf('ougi', i, 'fx', x.fx, [''].concat(X().OUGI_INFO.map(o => o[0])))
    )}${field('지정특기', skillSelect('ougi', i, x.skill))}${field('코멘트 · 연출 대사 <i>웹툴에서 쓸 때 컷인 · 채팅 · 연출에 함께 나와요</i>', areaOf('ougi', i, 'desc', x.desc), 'full')}${field(
      '오의 정보',
      `<label class="chk small"><input type="checkbox" ${x.insight ? 'checked' : ''} data-lc="ougi|${i}|insight"> 간파 판정이 필요해요 <i>켜면 웹툴에서 이 오의를 보는 것만으로는 정보를 못 얻고, 지정특기로 간파 판정에 성공해야 얻어요</i></label>`,
      'full'
    )}${decoForm}`;
    return rowCard('ougi', i, x, E, head, body, form);
  }
  function bgRow(s, x, i, E) {
    const head = `<span class="tag sgt-${esc(x.type || '')}">${esc(x.type || '')}</span>${meta(`공적점 ${x.pt || 0}`)}`;
    const form = `${field('배경명', inputOf('bg', i, 'n', x.n), 'w2')}${field('타입', selectOf('bg', i, 'type', x.type, ['장점', '단점']))}${field('공적점', inputOf('bg', i, 'pt', x.pt))}${field('효과', areaOf('bg', i, 'fx', x.fx), 'full')}`;
    return rowCard('bg', i, x, E, head, fxText(x.fx), form);
  }
  /* 12-01 망령 「세션 중 본인이 다른 소지품이나 프라이즈 획득하는건?」: 프라이즈 줄 (특수 닌자도구는 닌구 칸의 「＋ 특수닌구」) */
  const prizeRow = (s, x, i, E) => boxRow('prize', '프라이즈 이름', '효과 · 공개 글', x, i, E);
  const enigmaRow = (s, x, i, E) => boxRow('enigma', '에니그마 이름', '공개 글', x, i, E);
  function boxRow(list, nameLabel, textLabel, x, i, E) {
    const form = `${field(nameLabel, inputOf(list, i, 'n', x.n), 'w2')}${field(textLabel, areaOf(list, i, 'fx', x.fx), 'full')}${boxSecretForm(list, x, i)}`;
    return rowCard(list, i, x, E, '', fxText(x.fx) + boxSecretView(x, E), form);
  }
  /* 줄에 보이는 비밀들. 고칠 수 있는 사람에게는 조각마다 공개인지도 */
  function boxSecretView(x, E) {
    const mark = pub => (E ? `<span class="small dim">${pub ? '👥 공개' : '🔒 비공개'}</span>` : '');
    const one = (name, value, pub) =>
      value ? `<div class="sgboxsec"><b class="small">${esc(name)}</b> ${mark(pub)}<div class="pre">${esc(value)}</div></div>` : '';
    return one('비밀', x.secret, x.secretPub) + (x.secretsX || []).map(extra => one(extra.n || '추가 비밀', extra.t, extra.pub)).join('');
  }
  function boxSecretForm(list, x, i) {
    const at = `${list}|${i}`;
    const extra = (x.secretsX || [])
      .map(
        (row, k) =>
          `<div class="sgxsecret"><div class="row">${inputOf(list, i, `secretsX.${k}.n`, row.n, '추가 비밀')}${eye(row.pub, `data-boxpub="${at}|${k}"`, true)}<button type="button" class="btn xs ghost danger" data-boxdel="${at}|${k}" aria-label="이 추가 비밀 지우기">×</button></div>${areaOf(list, i, `secretsX.${k}.t`, row.t, '추가 비밀 내용')}</div>`
      )
      .join('');
    return `<div class="sgboxform"><div class="row"><b class="small">비밀</b>${eye(x.secretPub, `data-boxpub="${at}|secret"`, true)}<span class="sp"></span><button type="button" class="btn xs ghost" data-boxadd="${at}">＋ 추가 비밀</button></div>${areaOf(list, i, 'secret', x.secret, '비밀 내용')}${extra}</div>`;
  }
  /* 비밀 칸 단추: ＋ 추가 비밀 · 지우기 · 공개 / 비공개 */
  function editBox(s, D) {
    const [list, i, which] = (D.boxadd || D.boxdel || D.boxpub).split('|');
    const row = s[list][+i];
    if (D.boxadd) row.secretsX = (row.secretsX || []).concat({ n: '추가 비밀', t: '', pub: false });
    else if (D.boxdel) row.secretsX.splice(+which, 1);
    else if (which === 'secret') row.secretPub = !row.secretPub;
    else row.secretsX[+which].pub = !row.secretsX[+which].pub;
  }
  /* 12-01 21:13 망령 「안한 것 계속 계속 해」 — 페르소나(규칙 19.01): 앞면 【위장】 · 뒷면 【진실】. 줄의 공개 = 그 【진실】이 밝혀졌는지(밝혀지면 모두가 본다 — 확산 정보) */
  const PERSONA_TYPES = ['걸어 다니는 재액', '증식자', '이인'];
  function personaRow(s, x, i, E) {
    const head = `${x.type ? `<span class="tag">${esc(x.type)}</span>` : ''}${x.guise ? meta(`위장 — ${x.guise}`) : ''}`;
    const form = `${field('【진실】 이름', inputOf('persona', i, 'n', x.n), 'w2')}${field('분류', selectOf('persona', i, 'type', x.type, PERSONA_TYPES))}${field('【위장】 (겉보기)', inputOf('persona', i, 'guise', x.guise), 'full')}${field('【진실】의 효과', areaOf('persona', i, 'fx', x.fx), 'full')}`;
    return rowCard('persona', i, x, E, head, fxText(x.fx), form);
  }
  /* 의식 인법(규칙 21): 자료가 시트에도 규칙 자료에도 없어 직접 적는다 — 운도(성공해야 하는 의식의 종류 수) · 염도(지금 값) · 의식(줄마다 《특기》 연출, 성공한 줄은 앞에 ✓) · 효과 */
  function riteRow(s, x, i, E) {
    const head = `${meta(`운도 ${x.undo || '—'}`)}${meta(`염도 ${x.yeom || 0}`)}`;
    const form = `${field('의식 인법 이름', inputOf('rite', i, 'n', x.n), 'w2')}${field('운도', inputOf('rite', i, 'undo', x.undo))}${field('염도 (지금)', inputOf('rite', i, 'yeom', x.yeom))}${field('의식 — 줄마다 《특기》 연출 · 성공하면 앞에 ✓', areaOf('rite', i, 'steps', x.steps), 'full')}${field('효과', areaOf('rite', i, 'fx', x.fx), 'full')}`;
    return rowCard('rite', i, x, E, head, fxText([x.steps, x.fx].filter(Boolean).join('\n')), form);
  }
  const ROW_HTML = { ninpo: ninpoRow, ougi: ougiRow, bg: bgRow, prize: prizeRow, enigma: enigmaRow, persona: personaRow, rite: riteRow };
  function listHtml(s, list, E) {
    const name = ROWS.find(x => x[0] === list)[1];
    if (!E && (s.lock || {})[list]) return hidden(name);
    const locked = !secPub(s, list);
    const rows = (s[list] || []).map((x, i) => ROW_HTML[list](s, x, i, E)).join('');
    const hid = !E && s.hid && s.hid[list] ? `<div class="small dim">🔒 비공개 ${name} ${s.hid[list]}개</div>` : '';
    /* 12-01 19:47 망령 「인법은 줄마다가 아니라 전체 비공개/공개 설정도 넣어두고 · 배경 프라이즈도」: 목록 머리에 「모두 공개 · 모두 비공개」 — 그 목록의 줄 전부를 한 번에(줄마다 고치는 것은 그대로) */
    const open = (s[list] || []).filter(x => x.pub).length;
    const all =
      E && (s[list] || []).length
        ? `<button type="button" class="btn xs ghost" data-puball="${list}|1" title="이 목록의 줄을 모두 공개로">모두 공개</button><button type="button" class="btn xs ghost" data-puball="${list}|0" title="이 목록의 줄을 모두 비공개로">모두 비공개</button>`
        : '';
    const fromPlan = BOX_LISTS.includes(list) ? `<button type="button" class="btn xs" data-boxtake="${list}">도안에서 가져오기</button>` : '';
    const tools = E
      ? `<span class="sp"></span>${all}${fromPlan}${PICK[list] ? `<button type="button" class="btn xs" data-pick="${list}">DB 에서 고르기</button>` : ''}<button type="button" class="btn xs ghost" data-add="${list}">${PICK[list] ? '＋ 직접 적기' : '＋ 새 줄'}</button>`
      : '';
    const note = E && locked ? '목록 전체 비공개 — 줄 공개와 상관없이 숨겨요' : `${E ? `공개 ${open}개 · ` : ''}줄마다 공개를 정해요`;
    return `<div class="sgsec"><b>${name}</b>${eye(!locked, `data-secvis="${list}"`, E)}<span class="small dim">${(s[list] || []).length}개 · ${note}</span>${tools}</div>${rows}${hid}`;
  }
  /* 12-01 19:59 망령 「UI 꼬라지 … 이게 최선이니?」: 인물란은 한 줄 칸 나열이 아니라 인물마다 카드 — 이름 / 얻은 정보(거처 · 비밀 · 오의 알약 단추) / 감정(플러스 여섯 · 마이너스 여섯 칩 — EMOS 가 플러스 · 마이너스 차례) / 메모.
     보기에서는 감정 낙관(플러스 풀빛 · 마이너스 붉은빛)과 얻은 정보만 */
  const EMO_PLUS = EMOS.filter((e, k) => e && k % 2 === 1);
  const EMO_MINUS = EMOS.filter((e, k) => e && k % 2 === 0);
  const emoSide = name => (EMO_PLUS.includes(name) ? 'plus' : EMO_MINUS.includes(name) ? 'minus' : '');
  const PERSON_INFO = [
    ['loc', '거처'],
    ['secret', '비밀'],
    ['ougi', '오의']
  ];
  function personEditHtml(p, i) {
    const pills = PERSON_INFO.map(
      ([f, label]) =>
        `<label class="sgpill"><input type="checkbox" ${p[f] ? 'checked' : ''} data-lc="persons|${i}|${f}"><span>${label}</span></label>`
    ).join('');
    const chip = (name, side) =>
      `<label class="sgechip ${side}"><input type="radio" name="sgemo_${i}" value="${esc(name)}" ${name === (p.emo || '') ? 'checked' : ''} data-li="persons|${i}|emo"><span>${esc(name || '없음')}</span></label>`;
    const other = p.emo && !emoSide(p.emo) ? chip(p.emo, '') : '';
    return `<div class="sgpc"><div class="sgpch">${inputOf('persons', i, 'n', p.n, '인물 이름')}<button type="button" class="btn xs ghost danger" data-del="persons|${i}" aria-label="이 인물 지우기">×</button></div><div class="sgpcr"><small>얻은 정보</small>${pills}</div><div class="sgpcr"><small>감정</small><div class="sgemos"><div class="six">${EMO_PLUS.map(e => chip(e, 'plus')).join('')}</div><div class="six">${EMO_MINUS.map(e => chip(e, 'minus')).join('')}</div><div>${chip('', '')}${other}</div></div></div>${inputOf('persons', i, 'etc', p.etc, '메모')}</div>`;
  }
  function personViewHtml(p) {
    const got = PERSON_INFO.filter(([f]) => p[f])
      .map(([, label]) => `<span class="sgpill on"><span>${label}</span></span>`)
      .join('');
    return `<div class="sgpc view"><div class="sgpch"><b>${esc(p.n || '')}</b>${p.emo ? `<span class="sgeseal ${emoSide(p.emo)}">${esc(p.emo)}</span>` : ''}</div>${got ? `<div class="sgpcr"><small>얻은 정보</small>${got}</div>` : ''}${p.etc ? `<div class="small dim">${esc(p.etc)}</div>` : ''}</div>`;
  }
  function personHtml(s, E) {
    const cards = (s.persons || []).map((p, i) => (E ? personEditHtml(p, i) : personViewHtml(p))).join('');
    return `${secHead(s, 'persons', E, E ? '<span class="sp"></span><button type="button" class="btn xs ghost" data-add="persons">＋ 인물</button>' : '')}${cards ? `<div class="sgpcs">${cards}</div>` : '<div class="sgnone">아직 없어요 — 웹툴에서 감정을 맺거나 정보를 얻으면 여기에 적혀요</div>'}`;
  }
  /* 12-22: 시트가 길어(휴대폰 일곱 화면) 저장 띠에 묶음 바로가기를 둔다. 묶음은 그려진 소제목(.sgsec)에서 읽는다 — 도안(js/sg_plan.js)도 같이 쓴다 */
  const JUMP_NAV = '<nav class="sgjump" aria-label="묶음 바로가기"></nav>';
  function fillJump(pane, short) {
    const nav = $('.sgjump', pane);
    if (!nav) return;
    nav.innerHTML = $$('.sgsec>b', pane)
      .map(
        (title, i) =>
          `<button type="button" class="chip" data-jump="${i}">${esc(short ? title.textContent.split(' · ')[0] : title.textContent)}</button>`
      )
      .join('');
  }
  function jumpTo(pane, index) {
    const bar = $('.sgbar', pane);
    const title = $$('.sgsec', pane)[index];
    title.style.scrollMarginTop = `calc(var(--topgap, 58px) + ${bar.offsetHeight + 6}px)`;
    title.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function sheetHtml(view, id) {
    const E = canFull(view, id);
    const s = sheetOf(view, id);
    const npc = KINDS[view].npc;
    const dirty = !!U.draft[key(view, id)];
    const shown = E ? null : stored(view, id) || {};
    const has = k => E || k in shown;
    const bar = E
      ? `<div class="sgbar ${dirty ? 'dirty' : ''}"><span class="small sgbarnote">${dirty ? '고친 것이 있어요 — 저장해야 올라가요' : '눈 단추로 칸마다 공개 · 비공개를 정해요'}</span><span class="sp"></span>${npc ? `<label class="chk small"><input type="checkbox" data-open ${s.open ? 'checked' : ''}> PL 에게 보이기</label>` : ''}<button type="button" class="btn xs ghost danger" data-delchar>지우기</button><button type="button" class="btn xs ghost" data-undo ${dirty ? '' : 'disabled'} title="바로 앞에 고친 것 하나만 되돌려요">↶ 한 단계</button><button type="button" class="btn xs ghost" data-revert ${dirty ? '' : 'disabled'} title="저장한 뒤로 고친 것을 모두 버려요">모두 되돌리기</button><button type="button" class="btn sm pri" data-save ${dirty ? '' : 'disabled'}>저장</button>${JUMP_NAV}</div>`
      : `<div class="sgbar">${JUMP_NAV}</div>`;
    const merit = has('merit') ? meritHtml(s, E) : hidden('공적점');
    return `${bar}${headHtml(s, E, npc)}${lifeHtml(s, E)}
    ${has('skills') ? skillHtml(s, E) : hidden('특기')}
    ${has('tools') ? toolHtml(s, E) : hidden('닌구')}
    ${listHtml(s, 'ninpo', E)}${listHtml(s, 'ougi', E)}${listHtml(s, 'bg', E)}${listHtml(s, 'prize', E)}${listHtml(s, 'enigma', E)}${listHtml(s, 'persona', E)}${listHtml(s, 'rite', E)}
    ${has('mission') ? `${secHead(s, 'mission', E)}${area(s, 'mission', E, '사명')}` : hidden('사명')}
    ${secretHtml(s, E, has('secret'))}
    ${has('persons') ? personHtml(s, E) : hidden('인물란')}
    ${has('story') ? `${secHead(s, 'story', E)}${area(s, 'story', E, '설정 · 백스토리')}` : hidden('설정')}
    ${merit}`;
  }
  /* 12-13 「비밀도 새로운 비밀칸 추가하는 기능이 있으면 좋을 듯 — 비밀 → 추가 비밀 같은 게 있는 경우도」: 비밀 칸 아래 추가 비밀(secretsX: {n 이름, t 내용, pub}).
     12-21: 공개는 칸마다 눈 단추로(xSecretPub) — 비밀 칸이 잠겨 있어도 공개한 추가 비밀은 보인다. 웹툴에서 비밀을 넘기면 추가 비밀도 함께 간다(sg_room secretOf) */
  function xSecretHtml(s, x, i, E) {
    if (!E) return `<div class="sgxsecret"><b class="small">${esc(x.n || '추가 비밀')}</b><div class="sgv pre">${esc(x.t || '—')}</div></div>`;
    const head = `${inputOf('secretsX', i, 'n', x.n, '추가 비밀')}${eye(xSecretPub(s, x), `data-pubt="secretsX|${i}"`, E)}<button type="button" class="btn xs ghost danger" data-del="secretsX|${i}" aria-label="이 추가 비밀 지우기">×</button>`;
    return `<div class="sgxsecret"><div class="row">${head}</div>${areaOf('secretsX', i, 't', x.t, '추가 비밀 내용')}</div>`;
  }
  function secretHtml(s, E, mainShown) {
    const add = E ? '<span class="sp"></span><button type="button" class="btn xs ghost" data-add="secretsX">＋ 추가 비밀</button>' : '';
    const extra = (s.secretsX || []).map((x, i) => xSecretHtml(s, x, i, E)).join('');
    if (!mainShown) return extra ? `${hidden('비밀')}${extra}` : hidden('비밀');
    return `${secHead(s, 'secret', E, add)}${area(s, 'secret', E, '비밀')}${extra}`;
  }
  function cardHtml(view, c, cur) {
    const s = sheetOf(view, c.id);
    const lost = X().FIELDS.filter(f => (s.life || {})[f] === false).length;
    const mine = !KINDS[view].npc && N().me() === c.id;
    return `<button type="button" class="sgcard ${c.id === cur ? 'on' : ''}" data-sel="${esc(c.id)}"><span class="por" style="${s.img ? `background-image:url('${cssu(s.img)}')` : ''}"></span><span><b>${esc(s.name || c.name || '(이름 없음)')}</b>${mine ? '<span class="tag me">나</span>' : ''}${U.draft[key(view, c.id)] ? '<span class="tag">고치는 중</span>' : ''}<small class="dim">${esc([s.school, s.rank].filter(Boolean).join(' · ') || (KINDS[view].npc ? s.kind || '' : ''))}</small><small>생명력 ${6 - lost + (+s.exLife || 0) - (+s.exLost || 0)}${(s.hencho || []).length ? ' · ' + esc(s.hencho.join(' ')) : ''}</small></span></button>`;
  }
  function paint() {
    const pane = ROOT && $('.sgsheet', ROOT);
    if (!pane) return;
    const view = ROOT.dataset.sgview;
    const id = U.sel[view];
    const top = pane.scrollTop;
    pane.innerHTML = id ? sheetHtml(view, id) : '<div class="empty">왼쪽에서 시트를 골라요.</div>';
    pane.scrollTop = top;
    fillJump(pane, true);
    const port = $('[data-port].updz', pane);
    if (port)
      N().bindDrop(port, async files => {
        try {
          editOf(view, id).img = await N().upload(files[0], 'face', 'sg');
          paint();
        } catch (e) {
          N().toast('올리기 실패: ' + e.message);
        }
      });
  }
  /* 12-13: 공개 사본(pc.sg · sgnp)은 저장할 때만 새로 만든다 — 숨기는 규칙이 바뀌면(기본 비공개 · 목록 잠금) 옛 사본에 보이던 것이 그대로 남는다.
     GM 이 시트 탭을 열면 한 번, 온 시트로 다시 만든 사본과 다른 것만 다시 쓴다. 견줄 때는 열쇠 순서를 맞춘다(저장소가 순서를 바꾼다) */
  const REPUB = new Set();
  const canon = v =>
    JSON.stringify(v, (k, x) =>
      x && typeof x === 'object' && !Array.isArray(x)
        ? Object.fromEntries(
            Object.keys(x)
              .sort()
              .map(q => [q, x[q]])
          )
        : x
    );
  async function refreshPub(view) {
    const list = ids(view);
    if (!N().gm() || REPUB.has(view) || !list.length) return;
    REPUB.add(view);
    const npc = KINDS[view].npc;
    let n = 0;
    for (const c of list) {
      const full = npc ? N().data('sgn', c.id) : (N().data('pcp', c.id) || {}).sg;
      if (!full || (npc && !full.open)) continue;
      const fresh = pubOf(full);
      const cur = npc ? N().data('sgnp', c.id) : (N().data('pc', c.id) || {}).sg;
      if (canon(cur) === canon(fresh)) continue;
      const ok = npc
        ? await N().put('sgnp', c.id, fresh, 'pub')
        : await N().put('pc', c.id, Object.assign({}, N().data('pc', c.id) || {}, { sg: fresh }));
      if (ok) n++;
    }
    if (n) N().toast(`공개 사본 ${n}장을 지금 공개 설정대로 다시 만들었어요`);
  }
  function renderSheets(el, view) {
    const npc = KINDS[view].npc;
    const L = ids(view)
      .slice()
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    if (!U.sel[view] || !L.some(c => c.id === U.sel[view])) U.sel[view] = (L.find(c => c.id === N().me()) || L[0] || {}).id || '';
    const title = npc ? 'NPC · 요마' : '닌자 시트';
    const add = N().gm() ? `<button type="button" class="btn sm pri" data-new>＋ ${npc ? 'NPC · 요마' : '닌자'}</button>` : '';
    const dbNote = X().DB.ninpo.length ? '' : `<span class="small dim">시노비 DB 가 비어 있어요 — 「시노비 DB」에서 가져와요</span>`;
    el.innerHTML = `<div class="toolbar"><h2>${title}</h2><span class="note">${L.length}명</span>${dbNote}<span class="sp"></span>${add}</div>
    <div class="sgwrap" data-keep><div class="sglist">${L.map(c => cardHtml(view, c, U.sel[view])).join('') || `<div class="empty">${N().gm() ? '「＋」로 시트를 만들어요.' : '아직 공개된 시트가 없어요.'}</div>`}</div><div class="sgsheet pcsheet"></div></div>`;
    ROOT = el;
    el.dataset.sgview = view;
    paint();
    refreshPub(view);
    el.addEventListener('click', e => onClick(e, view));
    el.addEventListener('input', e => onInput(e, view));
    el.addEventListener('change', e => onChange(e, view));
    for (const type of ['dragstart', 'dragover', 'drop', 'dragend']) el.addEventListener(type, e => onDrag(e, view));
    if (!X().DB.ready)
      X()
        .load()
        .then(() => ROOT === el && el.isConnected && N().render());
  }

  /* ----- 고치기 ----- */
  const NEW_ROW = {
    ninpo: { n: '', type: '공격', skill: '', range: '', cost: '', fx: '', memo: '' },
    ougi: { n: '', skill: '', fx: '', str: '', weak: '', desc: '' },
    bg: { n: '', type: '장점', pt: '', fx: '' },
    prize: { n: '', fx: '', secret: '', secretsX: [] },
    enigma: { n: '', fx: '', secret: '', secretsX: [] },
    persona: { n: '', type: '이인', guise: '', fx: '' },
    rite: { n: '', undo: '', yeom: '', steps: '', fx: '' }
  };
  function addRow(s, list) {
    if (list === 'toolsX') s.toolsX = (s.toolsX || []).concat({ n: '', c: 1 });
    else if (list === 'secretsX') s.secretsX = (s.secretsX || []).concat({ n: '추가 비밀', t: '', pub: false });
    else if (list === 'persons') s.persons = (s.persons || []).concat({ n: '', loc: false, secret: false, ougi: false, emo: '', etc: '' });
    else {
      const pub = ROWS.find(x => x[0] === list)[2];
      const row = Object.assign({}, NEW_ROW[list]);
      s[list] = (s[list] || []).concat(Object.assign(row, { pub }));
    }
  }
  function fillSchool(s) {
    const d = X().schoolOf(s);
    if (!d) return N().toast('DB 유파 표에 그 이름이 없어요');
    s.rule = d.rule || s.rule;
    s.foe = d.foe || s.foe;
    if (!s.field) s.field = d.field || '';
    N().toast(`「${d.n}」 값을 채웠어요${d.cond && d.cond !== '없음' ? ' — 조건: ' + d.cond : ''}`);
  }
  function showTarget(s, name) {
    const t = X().target(name, s.skills, gapsOf(s), s.wrap);
    N().toast(t ? `《${name}》 판정 — 목표값 ${t.value}${t.d ? ` (《${t.by}》에서 ${t.d}칸)` : ' (가진 특기)'}` : '가진 특기가 없어요');
  }
  /* 누르면 초안을 고치는 단추들 (data-…) */
  /* 오의 컷인 그림 올리기: 파일을 골라 올리고 그 줄의 cut 에 주소를 적는다 */
  /* 12-13 (웹툴 피드백) 「포켓몬처럼 누끼된 스탠딩을 넣을 수 있는 게 좋을 듯」: 닌자 시트의 스탠딩 · 표정(stands · standActive) — 학생증 창과 같은 칸(js/stand_edit.js).
     PC 는 저장할 때 공개 문서(pc)의 stands 로, NPC 는 시트(sgn)와 공개 사본(sgnp)에 — 웹툴이 닌자를 불러올 때 읽는다(sg_room 02_load sheetList). 그림은 늘 보인다 */
  function openStands(view, id) {
    const s = N().clone(sheetOf(view, id));
    const md = N().openModal(
      `<div class="mhead"><h2>스탠딩 · 표정</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><p class="small dim" style="margin:0 0 8px">웹툴 RP 무대 · 플롯 대사창에 서는 그림이에요. 누끼(투명 배경) PNG · WebP 를 올리고, 말할 때 「@표정 이름」으로 바꿔요. ★ 은 기본 표정 — 없으면 초상으로 세워요. 고친 뒤 시트의 「저장」까지 눌러야 들어가요.</p>${window.NT_STAND.html()}<div class="row" style="margin-top:10px"><span class="sp"></span><button type="button" class="btn pri" data-stok>넣기</button></div>`,
      'wide'
    );
    const ed = window.NT_STAND.mount({ box: $('[data-stbox]', md), dz: $('[data-stdz]', md), id, stands: s.stands, active: s.standActive });
    $('[data-stok]', md).onclick = () => {
      if (ed.changed()) {
        const got = ed.get();
        Object.assign(editOf(view, id), { stands: got.stands, standActive: got.active });
        markDirty(view, id);
      }
      N().closeModal();
      paint();
    };
  }
  function uploadCut(view, id, index) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.onchange = async () => {
      if (!input.files[0]) return;
      try {
        editOf(view, id).ougi[index].cut = await N().upload(input.files[0], 'ougi', 'sg');
        paint();
        markDirty(view, id);
      } catch (e) {
        N().toast('올리기 실패: ' + e.message);
      }
    };
    input.click();
  }
  const EDIT_KEYS = [
    'life',
    'exlost',
    'ex',
    'hdel',
    'field',
    'gap',
    'skill',
    'tool',
    'add',
    'del',
    'pubt',
    'puball',
    'secvis',
    'school',
    'moddel',
    'move',
    'boxadd',
    'boxdel',
    'boxpub'
  ];
  function onClick(e, view) {
    const id0 = U.sel[view];
    const b = e.target.closest('button');
    /* 12-01 17:32 망령 (인법 · 오의 줄 그림) 「이건 클릭하면 편집창 들어가게 해줘도 되잖아」: 줄의 머리뿐 아니라 줄 어디를 눌러도 고치는 칸이 열리고 닫힌다(고치는 칸 안 · 단추 · 입력 칸은 빼고) */
    const head = !b && !e.target.closest('input, select, textarea, label, .sgform') && e.target.closest('.sgrow[data-row]');
    if (head && id0 && canFull(view, id0)) {
      const rowKey = head.dataset.row;
      U.open[U.open.has(rowKey) ? 'delete' : 'add'](rowKey);
      return paint();
    }
    if (!b) return;
    const D = b.dataset;
    if (D.sel != null) {
      U.sel[view] = D.sel;
      return N().render();
    }
    if (D.new != null) return create(view);
    if (!id0) return;
    if (D.jump != null) return jumpTo($('.sgsheet', ROOT), +D.jump);
    if (D.brief != null) return openBrief(view, id0);
    if (D.skill != null && !canFull(view, id0)) return showTarget(sheetOf(view, id0), D.skill);
    if (!canFull(view, id0)) return;
    if (D.save != null) return save(view, id0);
    if (D.delchar != null) return remove(view, id0);
    if (D.revert != null) {
      dropDraft(view, id0);
      return N().render();
    }
    if (D.undo != null) return undo(view, id0);
    if (D.pick != null) return pickBox(view, id0, D.pick);
    if (D.boxtake != null) return window.NT_SG_BOX.openTake(view, id0, D.boxtake);
    if (D.modpick != null) return pickMod(view, id0, D.modpick);
    if (D.schoolpick != null) return pickSchool(view, id0);
    if (D.ougicut != null) return uploadCut(view, id0, +D.ougicut);
    if (D.stands != null) return openStands(view, id0);
    if (D.edit != null) {
      U.open[U.open.has(D.edit) ? 'delete' : 'add'](D.edit);
      return paint();
    }
    if (!EDIT_KEYS.some(k => D[k] != null)) return;
    const s = editOf(view, id0);
    if (D.life != null) s.life = Object.assign({}, s.life, { [D.life]: (s.life || {})[D.life] === false });
    else if (D.exlost != null) s.exLost = (+s.exLost || 0) + (+D.exlost >= (+s.exLife || 0) - (+s.exLost || 0) ? -1 : 1);
    else if (D.ex != null) {
      s.exLife = Math.max(0, (+s.exLife || 0) + +D.ex);
      s.exLost = Math.min(+s.exLost || 0, s.exLife);
    } else if (D.hdel != null) s.hencho.splice(+D.hdel, 1);
    else if (D.field != null) s.field = s.field === D.field ? '' : D.field;
    else if (D.gap != null) {
      s.gapsX = Array.from({ length: 6 }, (_, i) => !!(s.gapsX || [])[i]);
      s.gapsX[+D.gap] = !s.gapsX[+D.gap];
    } else if (D.skill != null) {
      s.skills = (s.skills || []).includes(D.skill) ? s.skills.filter(x => x !== D.skill) : (s.skills || []).concat(D.skill);
    } else if (D.tool != null) s.tools = Object.assign({}, s.tools, { [D.tool]: Math.max(0, (+(s.tools || {})[D.tool] || 0) + +D.d) });
    else if (D.add != null) {
      addRow(s, D.add);
      U.open.add(`${D.add}|${s[D.add].length - 1}`);
    } else if (D.del != null) {
      const [list, i] = D.del.split('|');
      dropRow(s, list, +i);
    } else if (D.move != null) {
      const [list, i, step] = D.move.split('|');
      if (!moveRow(s, list, +i, +i + +step)) return;
    } else if (D.moddel != null) {
      const [index, field, k] = D.moddel.split('|');
      s.ougi[+index][field] = modList(s.ougi[+index][field])
        .filter((_, n) => n !== +k)
        .join(', ');
    } else if (D.pubt != null) {
      const [list, i] = D.pubt.split('|');
      const row = s[list][+i];
      row.pub = list === 'secretsX' ? !xSecretPub(s, row) : !row.pub;
    } else if (D.puball != null) {
      const [list, on] = D.puball.split('|');
      s[list] = (s[list] || []).map(x => Object.assign({}, x, { pub: on === '1' }));
    } else if (D.secvis != null) s.vis = Object.assign({}, s.vis, { [D.secvis]: !secPub(s, D.secvis) });
    else if (D.school != null) fillSchool(s);
    else if (D.boxadd || D.boxdel || D.boxpub) editBox(s, D);
    paint();
    markDirty(view, id0);
  }
  /* 글 칸은 다시 그리지 않는다(커서가 튀지 않게) — 초안에만 담고 저장 띠 · 카드 꼬리표만 켠다 */
  function markDirty(view, id) {
    const bar = ROOT && $('.sgbar', ROOT);
    if (bar && !bar.classList.contains('dirty')) paint();
    const card = ROOT && $(`.sgcard[data-sel="${CSS.escape(id)}"]`, ROOT);
    if (card && !$('.tag:not(.me)', card)) card.querySelector('b').insertAdjacentHTML('afterend', '<span class="tag">고치는 중</span>');
  }
  /* 숫자를 적는 동안 다시 그리지 않으므로(입력 칸 초점) 공적점 셈 줄만 고친다 */
  function refreshMerit(s) {
    const all = $('[data-meritcalc="all"]', ROOT);
    if (all) all.innerHTML = meritCalc(s);
    const tool = $('[data-meritcalc="tool"]', ROOT);
    if (tool) {
      const m = X().meritOf(s);
      tool.textContent = `개당 ${m.toolCost}점 · 닌구 소비 ${m.tools}점`;
    }
  }
  /* 줄의 칸에 값 적기 — 칸 이름이 「secretsX.0.t」 꼴이면 그 안쪽 칸에 */
  function setCell(row, name, value) {
    const steps = name.split('.');
    const last = steps.pop();
    steps.reduce((at, step) => at[step], row)[last] = value;
  }
  function onInput(e, view) {
    const id = U.sel[view];
    const t = e.target;
    if (!id || !canFull(view, id) || t.type === 'checkbox' || t.tagName === 'SELECT') return;
    const cell = t.dataset.f || t.dataset.li;
    if (cell && U.typing !== cell) {
      editOf(view, id);
      U.typing = cell;
    }
    if (t.dataset.f) {
      draftOf(view, id)[t.dataset.f] = t.value;
      refreshMerit(draftOf(view, id));
    } else if (t.dataset.li) {
      const [list, i, f] = t.dataset.li.split('|');
      setCell(draftOf(view, id)[list][+i], f, t.type === 'number' ? +t.value || 0 : t.value);
    } else return;
    const bar = $('.sgbar', ROOT);
    if (bar && !bar.classList.contains('dirty')) {
      bar.classList.add('dirty');
      $$('[data-save],[data-revert],[data-undo]', bar).forEach(x => (x.disabled = false));
    }
  }
  function onChange(e, view) {
    const id = U.sel[view];
    const t = e.target;
    if (t.dataset.judge != null) {
      U.judge = t.checked;
      return paint();
    }
    if (!id || !canFull(view, id)) return;
    if (t.type !== 'checkbox' && t.tagName !== 'SELECT') {
      if (t.dataset.li && /\|skill$/.test(t.dataset.li)) paint();
      return;
    }
    const s = editOf(view, id);
    if (t.dataset.f) s[t.dataset.f] = t.value;
    else if (t.dataset.li) {
      const [list, i, f] = t.dataset.li.split('|');
      s[list][+i][f] = t.value;
    } else if (t.dataset.lc) {
      const [list, i, f] = t.dataset.lc.split('|');
      s[list][+i][f] = t.checked;
    } else if (t.dataset.wrap != null) s.wrap = t.checked;
    else if (t.dataset.open != null) s.open = t.checked;
    else return;
    paint();
    markDirty(view, id);
  }

  /* ----- 한 장 요약 ----- */
  /* 12-01 망령 「캐릭터 한장 요약 기능도 만들고」: 지금 보는 사람에게 보이는 칸만으로 한 장을 만든다(비공개 칸은 PL 요약에 안 나온다).
     화면은 19:46 부터 카드 모양(briefHtml). 19:52 망령 「글로 복사는 필요 없고 PNG 내보내기」: 글로 복사를 빼고 PNG 저장 · 디코로(cardshot.js NT_CARD — 던전 요약과 같은 길) */
  /* 12-01 19:46 망령 「시트 한장요약은 꼬라지가 왜 이래?」: 화면은 글 표가 아니라 카드로 — 머리(초상 · 이름 · 유파 · 계급 칩) / 왼쪽 생명력 칸 · 상태이상 · 특기(분야별) · 닌구 · 인물 · 사명 · 비밀 /
     오른쪽 인법 카드(분류 빛깔 띠 · 지정특기 · 목표값 · 간격 · 코스트 · 효과) · 오의 카드(꾸밈 빛깔 · 문양) · 배경 · 프라이즈 */
  const briefChip = (text, cls) => `<span class="sgbc ${cls || ''}">${esc(text)}</span>`;
  const briefSec = (title, body) => (body ? `<section class="sgbs"><h4>${title}</h4>${body}</section>` : '');
  function briefLifeHtml(s) {
    const pips = X()
      .FIELDS.map(f => `<i class="${(s.life || {})[f] === false ? 'off' : ''}">${f}</i>`)
      .join('');
    const extra = Array.from({ length: +s.exLife || 0 }, (unused, k) => `<i class="ex ${k < (+s.exLost || 0) ? 'off' : ''}">추가</i>`).join('');
    return `<div class="sgbpips">${pips}${extra}</div>`;
  }
  /* 12-01 20:00 망령 「특기는 표를 첨부해줘야지」 「오의도 효과를 적어줘야 되고」: 요약 아래에 특기표(가진 특기 칠 · 칸마다 목표값 · 잃은 분야 흐리게),
     오의 카드에는 효과 풀이(sg_db OUGI_INFO) */
  /* 12-01 20:28 망령 「특기표를 가장 위에 넣고 그 아래쪽에 배치시키고 특기는 중복할 필요 없겠지」: 특기표는 머리 바로 아래 맨 위에, 나머지 칸은 그 아래 —
     가진 특기는 표에 칠해져 있으므로 분야별 특기 칩 칸은 뺐다 */
  function briefTableHtml(s) {
    if (!('skills' in s)) return '';
    const own = new Set(s.skills || []);
    const lost = f => (s.life || {})[f] === false;
    const head = X()
      .FIELDS.map(f => `<b class="${lost(f) ? 'off' : ''}" title="${esc(X().glossOf('분야', f))}">${f}</b>`)
      .join('');
    const rows = X()
      .SKILLS.map(
        (row, r) =>
          `<span class="n">${r + 2}</span>${row
            .map((k, c) => {
              const t = X().target(k, s.skills, gapsOf(s), s.wrap);
              return `<span class="${own.has(k) ? 'own' : ''} ${lost(X().FIELDS[c]) ? 'off' : ''}" title="${esc(X().glossOf('특기', k))}">${esc(k)}${t ? `<i>${t.value}</i>` : ''}</span>`;
            })
            .join('')}`
      )
      .join('');
    return `<section class="sgbs"><h4>특기표 <small>칸의 숫자는 목표값</small></h4><div class="sgbtable"><span class="n"></span>${head}${rows}</div></section>`;
  }
  function briefArtHtml(s, x, kind) {
    const t = x.skill && X().POS[x.skill] ? X().target(x.skill, s.skills, gapsOf(s), s.wrap) : null;
    const tint = kind === '오의' ? X().ougiTint(x) : '';
    const metas = [
      x.skill ? `《${x.skill}》` : '',
      kind === '오의' ? '' : `간격 ${x.range || '없음'}`,
      kind === '오의' ? '' : `코스트 ${x.cost || '없음'}`,
      x.str ? `강점 ${x.str}` : '',
      x.weak ? `결점 ${x.weak}` : ''
    ]
      .filter(Boolean)
      .map(m => `<span class="sgbm">${esc(m)}</span>`)
      .join('');
    const tag = kind === '오의' ? x.fx || '오의' : x.type || '';
    const effect = kind === '오의' ? (X().OUGI_INFO.find(row => row[0] === x.fx) || [])[1] || '' : x.fx || '';
    return `<div class="sgbn k-${esc(kind === '오의' ? '오의' : x.type || '')}" ${tint ? `style="--oc:${esc(tint)}"` : ''}><div class="sgbnh">${x.mark ? `<i class="sgbmark">${esc(x.mark)}</i>` : ''}<b>${esc(x.n || '')}</b>${tag ? `<span class="tag sgt-${esc(kind === '오의' ? '오의' : x.type || '')}">${esc(tag)}</span>` : ''}${t ? `<span class="sgbgoal">목표 ${t.value}</span>` : ''}${metas}</div>${effect ? `<p>${esc(effect)}</p>` : ''}${x.desc || x.memo ? `<p class="dim">「${esc(x.desc || x.memo)}」</p>` : ''}</div>`;
  }
  /* 비밀 · 추가 비밀 글 — 시트의 비밀 칸과 프라이즈 · 에니그마 줄이 같이 쓴다 */
  const secretLines = (secret, extra) =>
    [secret, ...(extra || []).filter(x => x.t).map(x => `【${x.n || '추가 비밀'}】\n${x.t}`)]
      .filter(Boolean)
      .map(t => `<p class="pre sgbsecret">${esc(t)}</p>`)
      .join('');
  function briefHtml(s) {
    const tools = TOOLS.map(t => [t, +(s.tools || {})[t] || 0])
      .concat((s.toolsX || []).map(t => [t.n, +t.c || 0]))
      .filter(t => t[1] > 0)
      .map(t => briefChip(`${t[0]} ×${t[1]}`))
      .join('');
    const persons = (s.persons || [])
      .map(p => briefChip([p.n, p.emo, p.loc && '거처', p.secret && '비밀', p.ougi && '오의'].filter(Boolean).join(' · '), p.emo ? 'emo' : ''))
      .join('');
    const plain = list =>
      list
        .map(
          x =>
            `<div class="sgbn"><div class="sgbnh"><b>${esc(x.n || '')}</b>${x.type ? `<span class="tag sgt-${esc(x.type)}">${esc(x.type)}</span>` : ''}</div>${x.fx ? `<p>${esc(x.fx)}</p>` : ''}${secretLines(x.secret, x.secretsX)}</div>`
        )
        .join('');
    const left = [
      briefSec('생명력', briefLifeHtml(s)),
      briefSec('상태이상', (s.hencho || []).map(h => briefChip(h, 'bad')).join('')),
      briefSec('닌구', tools),
      briefSec('인물 · 감정', persons),
      briefSec('사명', s.mission ? `<p class="pre">${esc(s.mission)}</p>` : ''),
      briefSec('비밀', secretLines(s.secret, s.secretsX))
    ].join('');
    const right = [
      briefSec('인법', (s.ninpo || []).map(x => briefArtHtml(s, x, '인법')).join('')),
      briefSec('오의', (s.ougi || []).map(x => briefArtHtml(s, x, '오의')).join('')),
      briefSec('배경', plain(s.bg || [])),
      briefSec('프라이즈', plain(s.prize || [])),
      briefSec('에니그마', plain(s.enigma || [])),
      briefSec('페르소나', plain(s.persona || [])),
      briefSec(
        '의식 인법',
        plain(
          (s.rite || []).map(x => ({ n: x.n, type: `운도 ${x.undo || '—'} · 염도 ${x.yeom || 0}`, fx: [x.steps, x.fx].filter(Boolean).join('\n') }))
        )
      )
    ].join('');
    const chips = [s.school && `${s.school}${s.sub ? ' ' + s.sub : ''}`, s.rank, s.cover && `신분 ${s.cover}`, s.belief && `신념 ${s.belief}`]
      .filter(Boolean)
      .map(c => briefChip(c))
      .join('');
    return `<div class="sgbrief"><div class="sgbh"><span class="por" style="${s.img ? `background-image:url('${cssu(s.img)}')` : ''}"></span><div><h3>${esc(s.name || '(이름 없음)')}</h3><div class="sgbline">${chips}</div></div></div>${briefTableHtml(s)}<div class="sgbcols"><div>${left}</div><div>${right}</div></div></div>`;
  }
  /* 12-01 19:48 망령 「한장 요약엔 공개 설정 된 것만 나오는거랑 전부 다 나오는거 두가지 버전 고를 수 있게」: 온 시트를 가진 사람(본인 · GM)에게는 「전부 / 공개된 것만」 단추 —
     공개판은 남에게 보이는 사본(pubOf)과 같은 것. 공개 사본만 받은 사람(s.hid 가 있음)은 고를 것이 없다. PNG · 디코로도 지금 보는 판으로 */
  function openBrief(view, id) {
    const full = sheetOf(view, id);
    const canPick = !full.hid;
    let onlyPublic = false;
    const shown = () => (onlyPublic ? pubOf(full) : full);
    const md = N().openModal(
      `<div class="mhead"><h2>한 장 요약</h2><span class="sp"></span>${canPick ? '<span data-briefmode><button type="button" class="sgsegb sel" data-mode="all">전부</button><button type="button" class="sgsegb" data-mode="pub">공개된 것만</button></span>' : ''}<button class="btn ghost" data-briefpng>PNG 저장</button><button class="btn ghost" data-briefdc title="이어 둔 웹툴 방의 디스코드로 보내요">디코로</button><button class="btn ghost" data-x>닫기</button></div><div data-briefbody>${briefHtml(full)}</div>`,
      'wide'
    );
    md.querySelectorAll('[data-mode]').forEach(
      button =>
        (button.onclick = () => {
          onlyPublic = button.dataset.mode === 'pub';
          md.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('sel', b === button));
          $('[data-briefbody]', md).innerHTML = briefHtml(shown());
        })
    );
    const card = () => $('[data-briefbody] .sgbrief', md);
    const foot = () => `${full.name || ''} · ${onlyPublic ? '공개된 것만' : '전부'}`;
    $('[data-briefpng]', md).onclick = () => window.NT_CARD.png(card(), `${full.name || '닌자'}_한장요약`, foot());
    $('[data-briefdc]', md).onclick = e =>
      window.NT_CARD.dc(e.currentTarget, card(), {
        id: id,
        title: full.name || '닌자',
        sub: '한 장 요약',
        who: { n: full.name || '', img: full.img || '' },
        foot: foot()
      });
  }

  /* ----- DB 에서 고르기 (인법 · 배경 · 상태이상 · 오의 개조) ----- */
  /* 12-13 망령 「드롭다운에 퇴마편x2로 찐빠난」: 퇴마편 거르개의 이름표(= 「전체」 칸)가 값과 같아 두 줄이 똑같이 보였다 */
  const TOMA_FILTER = ['toma', '퇴마편 구분'];
  /* 12-01 망령 「인법도 고르기 UI 개선하고 필터링도 좀 더 제대로」 「변조도 단순 리스트업 해두니까 효과도 잘 모르겠고」:
     고르기 창 하나(openPicker)를 목록마다 표(PICK)로 쓴다. filters = [칸, 이름표] — 값 목록은 DB 에서 뽑는다 */
  /* 「특기 분야」 필터 값: 지정특기의 분야 · 자유/가변/없음은 그대로 · 특기를 여럿 적은 것 등은 「그 밖」으로 모은다(값이 서른 가지로 흩어지던 것) */
  const FREE_SKILLS = ['자유', '가변', '없음'];
  const fieldOf = x => {
    if (X().POS[x.skill]) return X().FIELDS[X().POS[x.skill][1]];
    return FREE_SKILLS.includes(x.skill || '없음') ? x.skill || '없음' : '그 밖';
  };
  const PICK = {
    ninpo: {
      name: '인법',
      types: ['공격', '서포트', '장비'],
      filters: [
        ['school', '유파'],
        ['sub', '하위유파'],
        ['field', '특기 분야'],
        ['range', '간격'],
        ['cost', '코스트'],
        ['rank', '계급 제한'],
        ['book', '룰북'],
        TOMA_FILTER
      ],
      metas: x => [
        `《${x.skill || '없음'}》`,
        `간격 ${x.range || '없음'}`,
        `코스트 ${x.cost || '없음'}`,
        `${x.school}${x.sub && x.sub !== '-' ? ' ' + x.sub : ''}`,
        x.rank && x.rank !== '-' ? x.rank : '',
        x.book,
        x.toma
      ],
      blocks: (x, sheet) => X().ninpoBlocks(x, sheet),
      okLabel: '배울 수 있는 것만',
      has: (s, x) => (s.ninpo || []).some(r => r.n === x.n),
      add: (s, x, pub) =>
        (s.ninpo = (s.ninpo || []).concat({
          n: x.n,
          type: x.type,
          skill: x.skill === '자유' || x.skill === '없음' ? '' : x.skill,
          free: x.skill === '자유' || undefined,
          range: x.range,
          cost: x.cost,
          fx: x.fx,
          pub
        }))
    },
    bg: {
      name: '배경',
      types: ['장점', '단점'],
      filters: [['pt', '공적점'], ['limit', '제한'], ['book', '룰북'], TOMA_FILTER],
      metas: x => [`공적점 ${x.pt}`, x.limit, x.book, x.toma],
      has: (s, x) => (s.bg || []).some(r => r.n === x.n),
      add: (s, x, pub) => (s.bg = (s.bg || []).concat({ n: x.n, type: x.type, pt: x.pt, fx: x.fx, pub }))
    },
    /* 12-01 20:33 망령 「다 새로 만들어서 넣어」: 특수 닌자도구 · 요마무기를 DB(tool)에서 골라 닌구 칸(toolsX)에 넣는다 — 기본 닌자도구 셋은 칸이 따로 있어 뺀다(from) */
    tool: {
      name: '닌구',
      types: ['특수 닌자도구', '요마무기', '특전'],
      filters: [
        ['buy', '구매'],
        ['book', '룰북']
      ],
      metas: x => [x.pt ? `${x.ptLabel} ${x.pt}` : '', x.need ? `재료 ${x.need}` : '', x.buy, x.book],
      from: rows => rows.filter(x => !TOOLS.includes(x.n)),
      has: (s, x) => (s.toolsX || []).some(r => r.n === x.n),
      add: (s, x) => (s.toolsX = (s.toolsX || []).concat({ n: x.n, c: 1 }))
    },
    persona: {
      name: '페르소나',
      types: PERSONA_TYPES,
      filters: [['book', '룰북']],
      metas: x => [x.book],
      has: (s, x) => (s.persona || []).some(r => r.n === x.n),
      add: (s, x, pub) => (s.persona = (s.persona || []).concat({ n: x.n, type: x.type, guise: '', fx: x.fx, pub }))
    },
    hencho: {
      name: '상태이상',
      types: [],
      filters: [['table', '상태이상 표']],
      metas: x => [x.cure ? `회복 《${x.cure}》` : '', x.stack ? '겹침' : '', x.table],
      title: x => `${x.icon || ''} ${x.n}`,
      has: (s, x) => !x.stack && (s.hencho || []).includes(x.n),
      add: (s, x) => (s.hencho = (s.hencho || []).concat(x.n))
    }
  };
  /* 「특기 분야」 칸: 유파처럼 field 칸이 있으면 그 값, 인법처럼 없으면 지정특기의 분야 */
  const valueOf = (x, k) => String(k === 'field' && x.field == null ? fieldOf(x) : x[k] == null ? '' : x[k]);
  /* 12-13 (시노비 DB 보고 고쳤으면 하는 것) 「드롭다운이 가나다 순 — 룰북은 정발 순서대로, 계급 제한, 특기는 시트 배치 순서, 유파도 룰북 제시 순서와 PL 사용량대로, 하위유파도」:
     12-13 15:47 「하위유파 드롭다운에 있는 비전이랑 유파는 맨 위로 · 독자 유파랑 하위 유파 전용은 유파북 인법이니 맨 아래로」.
     거르개 값의 차례는 이 표 하나. 표에 없는 값은 뒤에 가나다 순. 대표 유파(faction)는 유파 차례를 같이 쓴다. 띄어쓰기 · 점은 무시하고 맞춘다(No. 9 = No.9) */
  const FILTER_ORDER = {
    book: [
      '기본 룰북',
      '인비전',
      '정인기',
      '유파북',
      '하스바 인군 유파북',
      '쿠라마신류 유파북',
      '하구레모노 유파북',
      '히라사카 기관 유파북',
      '사립 오토기 학원 유파북',
      '오니의 혈통 유파북',
      '전국편'
    ],
    rank: ['-', '중급닌자 이상', '중급닌자 지휘관 이상', '상급닌자 이상', '상급닌자 지휘관 이상', '두령'],
    field: ['없음', '기술', '체술', '인술', '모술', '전술', '요술', '가변', '자유', '그 밖'],
    school: [
      '범용',
      '하스바 인군',
      '쿠라마신류',
      '하구레모노',
      '히라사카 기관',
      '사립 오토기 학원',
      '오니의 혈통',
      '고류 유파',
      '요마',
      '혈맹',
      '헤이안',
      '외도 유파'
    ],
    sub: [
      '비전',
      '유파',
      '-',
      '츠바노미구미',
      '오오즈치군',
      '사시가네한',
      '오쿠기슈',
      '켄반제이',
      '마와리가라스',
      '바요넷',
      '마왕류',
      '연화왕권',
      '미츠쿠라반',
      '요루가오',
      'No. 9',
      '세계 닌자 연합',
      '카게에자',
      '시라누이',
      '토가메류',
      '브레멘',
      '슈라우드',
      '토코요',
      '시코메슈',
      '공안 은밀국',
      '쟈코카이 종합병원',
      '외사 N과',
      '특명 임시 교직원 파견위원회',
      '오토기 학원 학생회',
      '사립 타라오 여학원',
      '구교사 관리위원회',
      '맥퍼딘 탐정 교실',
      '츠치구모',
      '세샤',
      '마가츠비',
      '나가미미',
      '엔마스지',
      '이가',
      '코우가',
      '우라야규',
      '네고로슈',
      '슷파',
      '노키자루',
      '랏파',
      '톳파',
      '사이가슈',
      '쿠로하바키구미',
      '자토슈',
      '하치야슈',
      '야츠후사',
      '쿠로쿠와구미',
      '카와나미슈',
      '야마쿠구리',
      '카루타슈',
      '콘지키안',
      '스쿠나슈',
      '진언 타치가와류',
      '츠치미카도 가',
      '바테렌',
      '기케이류',
      'ACES',
      '반지의 귀족',
      '죄를 먹는 자',
      '용궁',
      '윤회의 뱀',
      '백기야행',
      '독자 유파',
      '하위 유파 전용'
    ]
  };
  FILTER_ORDER.faction = FILTER_ORDER.school;
  const orderKey = v => String(v).replace(/[\s.·]/g, '');
  function orderValues(k, values) {
    const keys = (FILTER_ORDER[k] || []).map(orderKey);
    const at = v => {
      const i = keys.indexOf(orderKey(v));
      return i < 0 ? keys.length : i;
    };
    return values.slice().sort((a, b) => at(a) - at(b) || a.localeCompare(b, 'ko', { numeric: true }));
  }
  /* 12-13 「선택 분류 감추기 — 어떤 걸 감출지 고르는 창, 고른 항목은 안 보이게 (히라사카만 감추는 등)」: 목록(P.key)마다 거르개 칸의 값 중 감출 것.
     고르기 창과 DB 화면이 같이 쓰고, 이 브라우저에 남는다 { 목록: { 칸: [값] } } */
  const HIDE_K = 'nt_sg_hide';
  let HIDE = null;
  function hides() {
    if (HIDE) return HIDE;
    try {
      HIDE = JSON.parse(localStorage.getItem(HIDE_K) || '{}') || {};
    } catch (e) {
      HIDE = {};
    }
    return HIDE;
  }
  function hideToggle(list, k, v) {
    const H = hides();
    const vals = new Set((H[list] || {})[k] || []);
    if (vals.has(v)) vals.delete(v);
    else vals.add(v);
    H[list] = Object.assign({}, H[list], { [k]: [...vals] });
    try {
      localStorage.setItem(HIDE_K, JSON.stringify(H));
    } catch (e) {}
  }
  const hiddenOf = P => (P.key && hides()[P.key]) || {};
  const hiddenRow = (P, x) => {
    const H = hiddenOf(P);
    return P.filters.some(([k]) => (H[k] || []).includes(valueOf(x, k)));
  };
  const rowMatch = (P, x, F) => (!F.type || x.type === F.type) && P.filters.every(([k]) => !F[k] || valueOf(x, k) === F[k]) && !hiddenRow(P, x);
  /* 감추기 판: 거르개 칸마다 값 칩(누르면 감춤 · 다시 누르면 보임) */
  function hidePanel(P, all) {
    const H = hiddenOf(P);
    const groups = P.filters
      .map(([k, label]) => {
        const values = orderValues(k, [...new Set(all.map(x => valueOf(x, k)))].filter(Boolean));
        const chips = values
          .map(
            v =>
              `<button type="button" class="chip ${(H[k] || []).includes(v) ? 'off' : ''}" data-phk="${esc(k)}" data-phv="${esc(v)}">${esc(v)}</button>`
          )
          .join('');
        return values.length > 1 ? `<div class="sghide-g"><b>${esc(label)}</b><div class="row">${chips}</div></div>` : '';
      })
      .join('');
    return `<div class="sghide"><div class="small dim">누른 분류는 목록에서 감춰요 — 다시 누르면 보여요 (이 브라우저에만 남아요)</div>${groups}</div>`;
  }
  /* 12-22: 좁은 화면은 거르개가 화면을 다 차지해서 접어 두고 「거르기 n」(n = 지금 거르는 칸 수)으로 편다 */
  function pickerBar(P, all, F) {
    const chips = P.types.length
      ? `<div class="row sgpchips">${['']
          .concat(P.types)
          .map(t => `<button type="button" class="chip ${F.type === t ? 'on' : ''}" data-ptype="${t}">${t || '전체'}</button>`)
          .join('')}</div>`
      : '';
    const selects = P.filters
      .map(([k, label]) => {
        const values = orderValues(
          k,
          [...new Set(all.filter(x => k !== 'sub' || !F.school || x.school === F.school).map(x => valueOf(x, k)))].filter(Boolean)
        );
        return `<select data-pf="${k}" data-nodirty><option value="">${label}</option>${values.map(v => `<option ${F[k] === v ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>`;
      })
      .join('');
    const checks = P.blocks
      ? `<label class="chk small"><input type="checkbox" data-pc="ok" data-nodirty ${F.ok ? 'checked' : ''}> ${P.okLabel}</label><label class="chk small"><input type="checkbox" data-pc="mine" data-nodirty ${F.mine ? 'checked' : ''}> 가진 특기만</label>`
      : '';
    const nHid = Object.values(hiddenOf(P)).reduce((n, L) => n + L.length, 0);
    const hideBtn = P.key
      ? `<button type="button" class="btn xs ${U.hideOpen ? '' : 'ghost'}" data-phide title="고른 분류(유파 · 룰북 …)를 목록에서 감춰요">분류 감추기${nHid ? ` ${nHid}` : ''}</button>`
      : '';
    const used = P.filters.filter(([k]) => F[k]).length + (F.ok ? 1 : 0) + (F.mine ? 1 : 0) + nHid;
    const fold = `<button type="button" class="btn xs sgpfold ${U.filterOpen ? '' : 'ghost'}" data-pfold>${U.filterOpen ? '거르개 접기' : `거르기${used ? ' ' + used : ''}`}</button>`;
    return `${chips}${fold}<div class="row sgpsel sgpf ${U.filterOpen ? 'open' : ''}">${selects}${checks}<button type="button" class="btn xs ghost" data-preset>필터 지우기</button>${hideBtn}</div>${P.key && U.hideOpen ? hidePanel(P, all) : ''}`;
  }
  /* 12-22: 이미 가진 줄을 또 눌러 두 번 들어가던 것 — 가진 줄에는 「빼기」 단추(drop 이 있는 목록만) */
  function pickerItem(P, x, sheet, canDrop) {
    const blocks = P.blocks ? P.blocks(x, sheet) : [];
    const has = P.has && P.has(sheet, x);
    return `<div class="sgpi ${has ? 'has' : ''}" data-pn="${esc(x.n)}" title="${has && canDrop ? '이미 가지고 있어요' : '눌러서 넣기'}"><div class="sgrh"><b class="sgname">${esc(P.title ? P.title(x) : x.n)}</b>${x.type ? `<span class="tag sgt-${esc(x.type)}">${esc(x.type)}</span>` : ''}${P.metas(x).map(meta).join('')}${blocks.map(t => `<span class="sgcond no">⚠ ${esc(t)}</span>`).join('')}<span class="sp"></span>${has ? '<span class="sgcond ok">가지고 있음</span>' : ''}${has && canDrop ? `<button type="button" class="btn xs ghost danger" data-pdrop="${esc(x.n)}">빼기</button>` : `<button type="button" class="btn xs" data-n="${esc(x.n)}">넣기</button>`}</div>${fxText(x.fx)}${x.flavor ? `<div class="small dim sgflavor">${esc(x.flavor)}</div>` : ''}</div>`;
  }
  /* cfg = { P, all, sheet(), add(x), drop(x) } — 고르기 창. 넣어도 창은 열려 있어 여러 개를 이어 넣는다 */
  function openPicker(cfg) {
    const { P, all } = cfg;
    const F = { type: '', ok: !!P.blocks, mine: false, more: 60 };
    const md = N().openModal(
      `<div class="mhead"><h2>${P.name} 고르기</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><input type="search" id="sgpQ" data-nodirty placeholder="이름 · 효과 · 특기로 찾기" style="width:100%;margin-bottom:6px"><div id="sgpB"></div><div class="small dim" id="sgpC" style="margin:4px 0"></div><div class="sgpick" id="sgpL"></div>`,
      'wide'
    );
    const draw = () => {
      const sheet = cfg.sheet();
      const q = $('#sgpQ', md).value.trim().toLowerCase();
      const own = new Set(sheet.skills || []);
      const hit = all.filter(
        x =>
          rowMatch(P, x, F) &&
          (!q || [x.n, x.fx, x.school, x.sub, x.skill, x.alias, x.limit, x.flavor].join(' ').toLowerCase().includes(q)) &&
          (!F.ok || !P.blocks(x, sheet).length) &&
          (!F.mine || !X().POS[x.skill] || own.has(x.skill))
      );
      $('#sgpB', md).innerHTML = pickerBar(P, all, F);
      $('#sgpC', md).textContent = `${hit.length}개 / 전체 ${all.length}개`;
      $('#sgpL', md).innerHTML =
        hit
          .slice(0, F.more)
          .map(x => pickerItem(P, x, sheet, !!cfg.drop))
          .join('') +
        (hit.length > F.more
          ? `<button type="button" class="btn ghost" data-pmore>${hit.length - F.more}개 더 보기</button>`
          : hit.length
            ? ''
            : '<div class="empty">맞는 것이 없어요 — 필터를 풀어 보세요</div>') +
        (cfg.custom ? `<button type="button" class="btn ghost" data-pcustom>DB 에 없는 것 직접 적기…</button>` : '');
    };
    draw();
    $('#sgpQ', md).oninput = draw;
    md.addEventListener('change', e => {
      const D = e.target.dataset;
      if (D.pf != null) {
        F[D.pf] = e.target.value;
        if (D.pf === 'school') F.sub = '';
      } else if (D.pc != null) F[D.pc] = e.target.checked;
      else return;
      F.more = 60;
      draw();
    });
    /* 12-15 망령 「해봐」(브라우저 기본 입력 창을 앱 안 창으로): 직접 이름을 적는 칸은 고르기 창 위에 겹쳐 뜨는 입력 창(promptBox) */
    const addCustom = async () => {
      const name = ((await N().promptBox('직접 적기', '', '이름을 적어 주세요')) || '').trim();
      if (!name) return;
      cfg.add({ n: name });
      if (md.isConnected) draw();
    };
    md.addEventListener('click', e => {
      /* 12-01 17:36 망령 「넣기 버튼 안눌러도 그냥 클릭하면 넣게 하면 되잖아」: 줄 어디를 눌러도 넣는다 */
      const b = e.target.closest('button') || e.target.closest('.sgpi[data-pn]');
      if (!b) return;
      const D = b.dataset;
      if (D.pn != null) {
        const item = all.find(y => y.n === D.pn);
        if (cfg.drop && P.has(cfg.sheet(), item)) return N().toast(`「${item.n}」 — 이미 가지고 있어요`);
        cfg.add(item);
        return md.isConnected && draw();
      }
      if (D.ptype != null) F.type = D.ptype;
      else if (D.pfold != null) U.filterOpen = !U.filterOpen;
      else if (D.pdrop != null) cfg.drop(all.find(y => y.n === D.pdrop));
      else if (D.phide != null) U.hideOpen = !U.hideOpen;
      else if (D.phv != null) hideToggle(P.key, D.phk, D.phv);
      else if (D.preset != null) Object.keys(F).forEach(k => (F[k] = k === 'more' ? 60 : k === 'ok' || k === 'mine' ? false : ''));
      else if (D.pmore != null) F.more += 60;
      else if (D.pcustom != null) return addCustom();
      else if (D.n != null) cfg.add(all.find(y => y.n === D.n));
      else return;
      draw();
    });
  }
  function pickBox(view, id, list) {
    const P = Object.assign({ key: list }, PICK[list]);
    const all = P.from ? P.from(X().DB[list]) : X().DB[list];
    if (!all.length) return N().toast('시노비 DB 가 비어 있어요 — 「시노비 DB」 화면에서 가져와요');
    const pub = (ROWS.find(x => x[0] === list) || [])[2];
    openPicker({
      P,
      all,
      sheet: () => sheetOf(view, id),
      add: x => {
        P.add(editOf(view, id), x, pub);
        N().toast(`「${x.n}」 넣었어요`);
        paint();
        markDirty(view, id);
      },
      drop: x => {
        const s = editOf(view, id);
        const store = list === 'tool' ? 'toolsX' : list;
        const at = s[store].findIndex(row => (row.n || row) === x.n);
        dropRow(s, store, at);
        N().toast(`「${x.n}」 뺐어요`);
        paint();
        markDirty(view, id);
      }
    });
  }
  /* 오의 줄의 「＋ 강점 / ＋ 결점」 — 그 오의 효과에 붙일 수 있는 개조만 (what = '줄 번호|str' 또는 '줄 번호|weak') */
  function pickMod(view, id, what) {
    const [index, fieldName] = what.split('|');
    const type = fieldName === 'str' ? '강점' : '결점';
    const row = () => sheetOf(view, id).ougi[+index];
    const setNames = names => (editOf(view, id).ougi[+index][fieldName] = names.join(', '));
    const P = {
      name: `오의 ${type}`,
      types: [],
      filters: [['book', '룰북']],
      metas: x => [x.limit, x.book],
      has: (_, x) => modList(row()[fieldName]).includes(x.n)
    };
    openPicker({
      P,
      all: X().modsFor(sheetOf(view, id).ougi[+index].fx, type),
      custom: true,
      sheet: () => sheetOf(view, id),
      add: x => {
        if (modList(row()[fieldName]).includes(x.n)) return N().toast('이미 붙어 있어요');
        setNames(modList(row()[fieldName]).concat(x.n));
        N().toast(`${type} 「${x.n}」 붙였어요`);
        paint();
        markDirty(view, id);
      },
      drop: x => {
        setNames(modList(row()[fieldName]).filter(name => name !== x.n));
        paint();
        markDirty(view, id);
      }
    });
  }

  /* ----- 시노비 DB 화면 ----- */
  const DBTABS = [
    ['ninpo', '인법'],
    ['bg', '배경'],
    ['mod', '오의 개조'],
    ['school', '유파'],
    ['tool', '닌구 · 요마무기'],
    ['persona', '페르소나'],
    ['enemy', '에너미'],
    ['gloss', '풀이'],
    ['hencho', '상태이상']
  ];
  const DBLINE = {
    ninpo: x =>
      `《${x.skill || '없음'}》 · 간격 ${x.range || '없음'} · 코스트 ${x.cost || '없음'} · ${x.school}${x.sub && x.sub !== '-' ? ' ' + x.sub : ''} · ${x.book}${x.toma ? ' · ' + x.toma : ''}${x.rank && x.rank !== '-' ? ' · ' + x.rank : ''}`,
    bg: x => `공적점 ${x.pt} · ${x.limit} · ${x.book}${x.toma ? ' · ' + x.toma : ''}`,
    mod: x => [x.limit, x.book].filter(Boolean).join(' · '),
    school: x => `${x.tier || ''} · 특기분야 ${x.field || '—'} · 숙적 ${x.foe || '—'} · 조건 ${x.cond || '—'}`,
    tool: x => [x.buy, x.pt ? `${x.ptLabel} ${x.pt}` : '', x.need ? `재료 ${x.need}` : '', x.book].filter(Boolean).join(' · '),
    persona: x => x.book || '',
    enemy: x => `위협도 ${x.threat} · 생명력 ${x.life} · ${x.tools}`,
    gloss: () => ''
  };
  function henchoEdit(G) {
    const autos = X().HENCHO_AUTO;
    const skills = X().SKILLS.flat();
    return (
      X()
        .DB.hencho.map(
          (h, i) =>
            `<div class="sgrow"><div class="sgrh"><input type="text" class="w0" data-hc="${i}|icon" value="${esc(h.icon || '')}" placeholder="아이콘" ${G ? '' : 'disabled'}><input type="text" class="w1" data-hc="${i}|n" value="${esc(h.n || '')}" placeholder="상태이상 이름" ${G ? '' : 'disabled'}><select data-hc="${i}|table" ${G ? '' : 'disabled'} title="굴림 표"><option value="">표 없음</option>${X()
              .HENCHO_TABLES.map(t => `<option ${t === h.table ? 'selected' : ''}>${t}</option>`)
              .join(
                ''
              )}</select><input type="number" class="n" data-hc="${i}|no" value="${+h.no || ''}" placeholder="눈" min="1" max="6" ${G ? '' : 'disabled'}><select data-hc="${i}|auto" ${G ? '' : 'disabled'}>${autos.map(([k, l]) => `<option value="${k}" ${k === (h.auto || '') ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select><select data-hc="${i}|cure" ${G ? '' : 'disabled'}><option value="">회복 특기 없음</option>${skills.map(k => `<option ${k === h.cure ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select><select data-hc="${i}|when" ${G ? '' : 'disabled'}><option value="cycle" ${h.when !== 'scene' ? 'selected' : ''}>사이클 끝 판정</option><option value="scene" ${h.when === 'scene' ? 'selected' : ''}>장면 끝에 풀림</option></select><label class="chk small"><input type="checkbox" data-hc="${i}|stack" ${h.stack ? 'checked' : ''} ${G ? '' : 'disabled'}> 겹쳐 걸림</label>${G ? `<span class="sp"></span><button type="button" class="btn xs ghost danger" data-hcdel="${i}">×</button>` : ''}</div><textarea rows="2" data-hc="${i}|fx" placeholder="효과 (룰북대로 적어요)" ${G ? '' : 'disabled'}>${esc(h.fx || '')}</textarea></div>`
        )
        .join('') +
      (G
        ? '<div class="row" style="margin-top:8px"><button type="button" class="btn sm ghost" data-hcadd>＋ 상태이상</button><span class="sp"></span><button type="button" class="btn sm pri" data-hcsave>상태이상 저장</button></div><p class="small dim">자동화 칸은 웹툴 시노비 방이 읽어요 — 막을 것을 무작위로 고르고, 사이클 끝에 회복 판정을 띄워요. 효과 글이 빈 상태이상은 룰북을 보고 채워 주세요.</p>'
        : '')
    );
  }
  /* 12-01 21:05 망령 「DB는 클릭해서 편집할 수 있게 · 따로 추가도 개별적으로 · 오리지널 요소를 만들고 싶어질 수도」 「DB도 필터링 좀 찾기 좋게 각 항목별로 정돈」:
     목록마다 표 한 줄(DBVIEW) — filters(고르는 칸) · fields(편집 창의 칸: [열쇠, 이름표, 고를 값들 또는 'area']). 위 칩은 그 목록에 있는 종류로 만든다.
     고르기 창(openPicker)과 같은 막대(pickerBar) · 같은 거르기(rowMatch)를 쓴다. GM 이 줄을 누르면 편집 창 — 고치거나 새로 만든 줄에는 own 이 붙어
     「시트 주소로」 다시 가져와도 남는다(sg_db importDataSheet) */
  /* 12-13 망령 「퇴마편 분류도」: 인법 · 배경의 퇴마편 꼬리표 칸 */
  const TOMA_FIELD = ['toma', '퇴마편', ['', '퇴마편']];
  const FIELDS_TAIL = [
    ['book', '룰북'],
    ['fx', '효과', 'area'],
    ['flavor', '개요', 'area']
  ];
  const DBVIEW = {
    ninpo: {
      filters: PICK.ninpo.filters,
      fields: [
        ['n', '인법명'],
        ['type', '타입', PICK.ninpo.types],
        ['skill', '지정 특기'],
        ['range', '간격'],
        ['cost', '코스트'],
        ['school', '유파'],
        ['sub', '하위유파'],
        ['rank', '계급 제한'],
        TOMA_FIELD
      ].concat(FIELDS_TAIL)
    },
    bg: {
      filters: PICK.bg.filters,
      fields: [['n', '배경명'], ['type', '타입', PICK.bg.types], ['pt', '공적점 (장점은 −)'], ['limit', '습득 제한'], TOMA_FIELD].concat(FIELDS_TAIL)
    },
    mod: {
      filters: [
        ['limit', '붙일 수 있는 오의'],
        ['book', '룰북']
      ],
      fields: [
        ['n', '이름'],
        ['type', '종류', ['강점', '결점', '카무나가라', '오의']],
        ['limit', '붙일 수 있는 오의']
      ].concat(FIELDS_TAIL)
    },
    school: {
      filters: [
        ['tier', '구분'],
        ['faction', '대표 유파'],
        ['field', '특기 분야']
      ],
      fields: [
        ['n', '유파 이름'],
        ['tier', '구분', ['6대 유파', '하위 유파', '고류 유파', '외도 유파']],
        ['faction', '대표 유파'],
        ['sub', '하위유파 이름'],
        ['field', '특기 분야'],
        ['foe', '숙적'],
        ['rule', '법식', 'area'],
        ['rule2', '퇴마편 법식', 'area'],
        ['cond', '조건', 'area']
      ]
    },
    tool: {
      filters: PICK.tool.filters,
      fields: [
        ['n', '이름'],
        ['type', '종류', ['닌자도구', '특수 닌자도구', '요마무기', '특전']],
        ['buy', '구매', ['', '구매 가능', '구매 불가능']],
        ['ptLabel', '점수 이름 (필요 공적점 · 강도 …)'],
        ['pt', '점수'],
        ['need', '재료']
      ].concat(FIELDS_TAIL)
    },
    persona: {
      filters: [['book', '룰북']],
      fields: [
        ['n', '이름'],
        ['type', '분류', ['걸어 다니는 재액', '증식자', '이인']]
      ].concat(FIELDS_TAIL)
    },
    enemy: {
      filters: [
        ['threat', '위협도'],
        ['life', '생명력'],
        ['tools', '닌자도구']
      ],
      fields: [
        ['n', '이름'],
        ['type', '종류'],
        ['threat', '위협도'],
        ['life', '생명력'],
        ['tools', '닌자도구'],
        ['body', '인법 및 특기', 'area'],
        ['etc', '기타', 'area'],
        ['note', '해설', 'area']
      ]
    },
    gloss: {
      filters: [],
      fields: [
        ['n', '이름 (특기 · 분야 · 신념)'],
        ['type', '종류', ['특기', '분야', '신념']],
        ['fx', '풀이', 'area']
      ]
    }
  };
  const DB_PAGE = 150;
  function dbRowHtml(tab, x, index, G) {
    const enemyBtn =
      tab === 'enemy' && G
        ? `<button type="button" class="btn xs" data-enemy="${esc(x.n)}" title="이 에너미의 특기 · 인법 · 생명력 · 닌자도구로 NPC 시트를 만들어요">NPC 시트로</button>`
        : '';
    const text = x.fx || x.body || (x.rule ? '법식 — ' + x.rule : '');
    return `<div class="sgrow ${G ? 'can' : ''}" data-dbrow="${index}" ${G ? 'title="눌러서 고치기"' : ''}><div class="sgrh"><b>${esc(x.n)}</b>${x.type ? `<span class="tag sgt-${esc(x.type)}">${esc(x.type)}</span>` : ''}${x.own ? '<span class="tag me">직접</span>' : ''}<span class="small dim">${esc(DBLINE[tab](x))}</span><span class="sp"></span>${enemyBtn}</div>${text ? `<div class="small pre">${esc(text)}</div>` : ''}${x.etc && tab === 'enemy' ? `<div class="small pre">${esc(x.etc)}</div>` : ''}${x.flavor ? `<div class="small dim">${esc(x.flavor)}</div>` : ''}</div>`;
  }
  function dbListHtml(tab, G) {
    const all = X().DB[tab] || [];
    const F = U.dbF;
    const P = { key: tab, types: [...new Set(all.map(x => x.type).filter(Boolean))], filters: DBVIEW[tab].filters };
    const q = U.dbQ.trim().toLowerCase();
    const hit = all
      .map((x, index) => [x, index])
      .filter(([x]) => rowMatch(P, x, F) && (!F.own || x.own) && (!q || Object.values(x).join(' ').toLowerCase().includes(q)));
    const rows = hit
      .slice(0, U.dbMore)
      .map(([x, index]) => dbRowHtml(tab, x, index, G))
      .join('');
    const more =
      hit.length > U.dbMore
        ? `<button type="button" class="btn ghost" data-dbmore>${hit.length - U.dbMore}개 더 보기</button>`
        : hit.length
          ? ''
          : '<div class="empty">맞는 것이 없어요 — 필터를 풀어 보세요</div>';
    const own = `<label class="chk small"><input type="checkbox" data-dbown data-nodirty ${F.own ? 'checked' : ''}> 직접 만들거나 고친 것만</label>`;
    return `<div class="sgdbbar">${pickerBar(P, all, F)}<div class="row sgpsel"><input type="search" data-dbq value="${esc(U.dbQ)}" placeholder="이름 · 효과로 찾기">${own}<span class="small dim">${hit.length}개 / 전체 ${all.length}개</span><span class="sp"></span>${G ? '<button type="button" class="btn sm pri" data-dbnew>＋ 새로 만들기</button>' : ''}</div></div><div class="sgdb" data-keep>${rows}${more}</div>`;
  }
  function renderDb(el) {
    const G = N().gm();
    const tab = U.dbTab;
    const body = tab === 'hencho' ? `<div class="sgdb" data-keep>${henchoEdit(G)}</div>` : dbListHtml(tab, G);
    el.innerHTML = `<div class="toolbar"><h2>시노비 DB</h2><span class="sp"></span>${G ? '<button type="button" class="btn sm" data-dbimp title="감우가 만든 sgdb.json 을 골라요">⇪ 파일에서 가져오기</button><button type="button" class="btn sm ghost" data-dbsheet title="구글 시트 「시노비가미 데이터 모음」에서 바로 — 목록을 통째로 바꿔요(직접 만들거나 고친 줄은 남아요)">⇪ 시트 주소로</button><input type="file" id="sgdbFile" accept=".json,application/json" multiple hidden>' : ''}<button type="button" class="btn sm ghost" data-dbre>↻ 다시 받기</button></div>
    <div class="row sgdbtabs">${DBTABS.map(([k, l]) => `<button type="button" class="chip ${k === tab ? 'on' : ''}" data-dbtab="${k}">${l} <small>${X().DB[k].length}</small></button>`).join('')}</div>
    ${body}`;
    bindDb(el);
    if (!X().DB.ready)
      X()
        .load()
        .then(() => el.isConnected && N().render());
  }
  /* DB 한 줄 편집 창 (index 가 없으면 새 줄). 칸은 DBVIEW[tab].fields */
  /* 12-14 전체 검토: 새 줄의 고르는 칸(타입 등)이 빈 값으로 저장됐다(빈 선택지가 끝에 붙어 골라져 있었음) — 값이 없으면 첫 선택지.
     적는 칸(유파 · 특기 · 룰북 …)은 그 목록에 이미 있는 값을 자동완성으로 띄운다(오타로 분류가 갈리지 않게 · DB_HINT_MAX 가지까지) */
  const DB_HINT_MAX = 150;
  function dbHints(tab, key) {
    const values = [...new Set((X().DB[tab] || []).map(x => String(x[key] == null ? '' : x[key]).trim()).filter(Boolean))];
    return key === 'n' || values.length > DB_HINT_MAX ? [] : values;
  }
  function dbFieldHtml([key, label, kind], row, tab) {
    const value = row[key] == null ? '' : String(row[key]);
    if (kind === 'area') return `<label class="wide">${label}<textarea rows="3" data-k="${key}" data-nodirty>${esc(value)}</textarea></label>`;
    if (Array.isArray(kind)) {
      const options = kind.includes(value) || !value ? kind : kind.concat(value);
      return `<label>${label}<select data-k="${key}" data-nodirty>${options.map(o => `<option ${o === value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
    }
    const hints = dbHints(tab, key);
    const list = hints.length ? `<datalist id="sgdl_${key}">${hints.map(v => `<option value="${esc(v)}">`).join('')}</datalist>` : '';
    return `<label>${label}<input type="text" data-k="${key}" data-nodirty value="${esc(value)}" ${hints.length ? `list="sgdl_${key}"` : ''}>${list}</label>`;
  }
  async function saveDbRows(tab, rows, message) {
    try {
      await X().saveList(tab, rows);
      await X().stamp();
      N().toast(message);
    } catch (err) {
      N().toast('저장 실패: ' + err.message);
    }
    N().closeModal();
    N().render();
  }
  function openDbEdit(tab, index) {
    const label = (DBTABS.find(t => t[0] === tab) || [])[1];
    const row = index == null ? {} : X().DB[tab][index];
    const md = N().openModal(
      `<div class="mhead"><h2>${label} ${index == null ? '새로 만들기' : '고치기'}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div class="sgdbform">${DBVIEW[tab].fields.map(f => dbFieldHtml(f, row, tab)).join('')}</div><div class="row" style="margin-top:10px">${index == null ? '' : '<button type="button" class="btn ghost danger" data-dbdel>지우기</button>'}<span class="sp"></span><button type="button" class="btn pri" data-dbsave>저장</button></div><p class="small dim">고치거나 새로 만든 줄은 「직접」 표시가 붙고, 시트에서 다시 가져와도 그대로 남아요.</p>`,
      'wide'
    );
    $('[data-dbsave]', md).onclick = () => {
      const made = Object.assign({}, row, { own: true });
      md.querySelectorAll('[data-k]').forEach(input => (made[input.dataset.k] = input.value.trim()));
      if (!made.n) return N().toast('이름을 적어 주세요');
      const rows = X().DB[tab].slice();
      if (index == null) rows.push(made);
      else rows[index] = made;
      saveDbRows(tab, rows, `「${made.n}」 저장했어요`);
    };
    const del = $('[data-dbdel]', md);
    if (del)
      del.onclick = async () => {
        const note = row.own ? '' : ' (시트에 있는 줄이라, 시트에서 다시 가져오면 돌아와요)';
        if (!(await N().confirmBox(`「${row.n}」을(를) DB 에서 지울까요?${note}`, '지우기'))) return;
        saveDbRows(
          tab,
          X().DB[tab].filter((unused, i) => i !== index),
          `「${row.n}」 지웠어요`
        );
      };
  }
  const resetDbFilter = () => {
    U.dbF = {};
    U.dbQ = '';
    U.dbMore = DB_PAGE;
  };
  async function importFiles(files) {
    for (const f of files) {
      try {
        const done = await X().importText(await f.text(), (k, n) => N().toast(`${k} ${n}줄 올리는 중…`));
        N().toast(`${f.name} — ${done.map(([k, n]) => `${k} ${n}`).join(' · ')} 넣었어요`);
      } catch (e) {
        N().toast(`${f.name} 가져오기 실패: ${e.message}`);
      }
    }
    N().render();
  }
  /* 링크로 볼 수 있는 구글 시트 「시노비가미 데이터 모음」을 받아 인법 · 배경 · 개조 · 닌구 · 페르소나 · 에너미 목록을 통째로 바꿔 넣는다 */
  async function importSheet() {
    const url = await N().promptBox(
      '「시노비가미 데이터 모음」 시트 주소 (링크가 있는 사람은 볼 수 있게 열려 있어야 해요)',
      '',
      'https://docs.google.com/spreadsheets/d/…'
    );
    const m = url && url.match(/\/d\/([\w-]+)/);
    if (!m) return;
    try {
      const done = await X().importDataSheet(m[1], (k, n) => N().toast(`${k} ${n}줄 올리는 중…`));
      N().toast(`${done.map(([k, n]) => `${k} ${n}`).join(' · ')} 넣었어요`);
    } catch (e) {
      N().toast(`가져오기 실패: ${e.message}`);
    }
    N().render();
  }
  /* 12-01 21:00 망령 「할거 계속 해」: 시노비 DB 의 에너미 한 줄로 NPC 시트를 만든다(GM 만 보는 sgn) — 칸은 sg_db enemySheet 가 채운다 */
  async function createFromEnemy(name) {
    const enemy = X().find('enemy', name);
    if (!enemy) return;
    const id = N().uid('sn');
    const sheet = Object.assign(blank(enemy.n), X().enemySheet(enemy));
    if (!(await N().put('sgn', id, sheet, 'gm'))) return;
    U.sel.sgnpc = id;
    N().toast(`「${enemy.n}」 NPC 시트를 만들었어요 — NPC · 요마 화면에서 고쳐요`);
  }
  function bindDb(el) {
    el.addEventListener('click', async e => {
      const b = e.target.closest('button');
      const line = !b && N().gm() && e.target.closest('[data-dbrow]');
      if (line) return openDbEdit(U.dbTab, +line.dataset.dbrow);
      if (!b) return;
      const D = b.dataset;
      if (D.dbtab) {
        U.dbTab = D.dbtab;
        resetDbFilter();
        N().render();
      } else if (D.ptype != null) {
        U.dbF.type = D.ptype;
        U.dbMore = DB_PAGE;
        N().render();
      } else if (D.pfold != null) {
        U.filterOpen = !U.filterOpen;
        N().render();
      } else if (D.phide != null || D.phv != null) {
        if (D.phv != null) hideToggle(U.dbTab, D.phk, D.phv);
        else U.hideOpen = !U.hideOpen;
        N().render();
      } else if (D.preset != null) {
        resetDbFilter();
        N().render();
      } else if (D.dbmore != null) {
        U.dbMore += DB_PAGE;
        N().render();
      } else if (D.dbnew != null) openDbEdit(U.dbTab, null);
      else if (D.enemy != null) {
        createFromEnemy(D.enemy);
      } else if (D.dbimp != null) $('#sgdbFile', el).click();
      else if (D.dbsheet != null) importSheet();
      else if (D.dbre != null) {
        await X().load(true);
        N().toast('다시 받았어요');
        N().render();
      } else if (D.hcadd != null) {
        X().DB.hencho.push({ n: '', auto: '', cure: '', stack: false, fx: '' });
        N().render();
      } else if (D.hcdel != null) {
        X().DB.hencho.splice(+D.hcdel, 1);
        N().render();
      } else if (D.hcsave != null) {
        try {
          await X().saveList(
            'hencho',
            X().DB.hencho.filter(h => h.n)
          );
          await X().stamp();
          N().toast('상태이상을 저장했어요');
        } catch (err) {
          N().toast('저장 실패: ' + err.message);
        }
        N().render();
      }
    });
    el.addEventListener('change', e => {
      const t = e.target;
      if (t.id === 'sgdbFile' && t.files.length) importFiles([...t.files]);
      else if (t.dataset.pf != null) {
        U.dbF[t.dataset.pf] = t.value;
        if (t.dataset.pf === 'school') U.dbF.sub = '';
        U.dbMore = DB_PAGE;
        N().render();
      } else if (t.dataset.dbown != null) {
        U.dbF.own = t.checked;
        N().render();
      } else if (t.dataset.hc) {
        const [i, f] = t.dataset.hc.split('|');
        X().DB.hencho[+i][f] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? +t.value || 0 : t.value;
      }
    });
    el.addEventListener('input', e => {
      const t = e.target;
      if (t.dataset.dbq == null) return;
      U.dbQ = t.value;
      clearTimeout(bindDb.timer);
      bindDb.timer = setTimeout(() => {
        N().render();
        const box = $('[data-dbq]');
        if (box) {
          box.focus();
          box.setSelectionRange(box.value.length, box.value.length);
        }
      }, 250);
    });
  }

  N().MOD.sgpc = { render: el => renderSheets(el, 'sgpc') };
  N().MOD.sgnpc = { render: el => renderSheets(el, 'sgnpc') };
  N().MOD.sgdb = { render: renderDb };
  N().guardLeave(() => Object.keys(U.draft).length > 0);
  window.NT_SG = { pubOf, gapsOf, sheetOf, handout, takeBox, putBox, eye, JUMP_NAV, fillJump, jumpTo };
})();
