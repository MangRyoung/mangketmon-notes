/* ---------- 시노비가미 DB (12-01 망령 「인법 배경목록 같은건 DB로 · 저장 공간은 시노비 쪽으로 따로」) ----------
   인법 · 배경 · 개조(기믹) · 유파 · 상태이상 · 닌구(요마무기 포함) · 페르소나 · 에너미 목록. 자료는 저장소에 두지 않는다 — 공유 DB(제작기 문서 표의 kind 'sgdb')에만 있고,
   GM 이 자기 시트 사본(JSON · CSV)에서 「가져오기」로 넣는다. 받은 것은 이 브라우저의 IndexedDB 'shinobi' 에 사본으로 둔다(localStorage 안 씀).
   문서 꼴: sgdb/meta {v, at, n:{ninpo:6,…}} · sgdb/<목록>_<번호> {rows:[…]} (한 장 120줄)
   특기표 · 판정 목표값 계산(dist · target)도 여기 — 시트와 웹툴 플롯 화면이 같이 쓴다. */
'use strict';
window.NT_SG_DB = (() => {
  const KIND = 'sgdb';
  const PAGE = 120;
  /* 12-01 20:33 망령 「다 새로 만들어서 넣어」: 닌구(tool — 닌자도구 · 특수 닌자도구 · 요마무기) · 페르소나(persona) · 에너미(enemy) 목록을 더했다 */
  const LISTS = ['ninpo', 'bg', 'mod', 'school', 'hencho', 'tool', 'persona', 'enemy', 'gloss'];
  const FIELDS = ['기술', '체술', '인술', '모술', '전술', '요술'];
  /* 특기표 — 줄 = 2~12, 칸 = 분야 순서 */
  /* 12-01 20:40 망령 「새 시트로 통째로 교체」: 특기 이름을 개정판 번역(「시노비가미 데이터 모음」 시트 · 규칙 자료)으로 — 66칸 가운데 열넷이 바뀌었다(자리는 그대로). 그 전에 만든 시트는 그날 새 이름으로 옮겨 적었다 */
  const SKILLS = [
    ['기기술', '기승술', '생존술', '의술', '병량술', '이형화'],
    ['불의 술', '포술', '잠복술', '독술', '동물사역', '소환술'],
    ['물의 술', '수리검술', '도주술', '함정술', '야전술', '사령술'],
    ['침술', '손놀림', '도청술', '조사술', '지형활용', '결계술'],
    ['암기', '신체조작', '복화술', '사기술', '의지', '봉인술'],
    ['의상술', '보법', '은형술', '대인술', '용병술', '언령술'],
    ['포승술', '주법', '변장술', '예능', '기억술', '환술'],
    ['등반술', '비행술', '향술', '미인계', '색적술', '동술'],
    ['고문술', '격투술', '분신술', '괴뢰술', '암호술', '천리안'],
    ['손괴술', '도검술', '은폐술', '유언비어', '전달술', '빙의술'],
    ['굴삭술', '괴력', '제육감', '경제력', '인맥', '주술']
  ];
  const POS = {};
  SKILLS.forEach((row, r) => row.forEach((name, c) => (POS[name] = [r, c])));
  /* 12-01 망령 「변조도 제대로 DB 등록해서 자동화 할 수 있게 · 아이콘이랑 같이」: 상태이상 표 · 전국 상태이상 표 열둘.
     auto = 웹툴 자동화가 읽는 값, cure = 회복 판정 특기, when = 회복 판정을 하는 때(cycle 사이클 끝 · scene 장면 끝에 그냥 풀림), stack = 겹쳐 걸림.
     여기 글은 한 줄 요약 — 룰 원문은 GM 이 넣은 공유 DB 쪽에 있다 */
  const HENCHO_SEED = [
    {
      n: '고장',
      icon: '🔧',
      table: '상태이상 표',
      no: 1,
      auto: 'tool_lock',
      cure: '기기술',
      when: 'cycle',
      stack: false,
      fx: '닌자도구를 쓸 수 없다.'
    },
    {
      n: '마비',
      icon: '⚡',
      table: '상태이상 표',
      no: 2,
      auto: 'skill_lock',
      cure: '신체조작',
      when: 'cycle',
      stack: true,
      fx: '특기 하나를 무작위로 못 쓴다.'
    },
    {
      n: '중상',
      icon: '🩸',
      table: '상태이상 표',
      no: 3,
      auto: 'dmg_on_judge',
      cure: '생존술',
      when: 'cycle',
      stack: false,
      fx: '명중 · 정보 · 감정 판정마다 접근전 대미지 1.'
    },
    {
      n: '행방불명',
      icon: '🌫',
      table: '상태이상 표',
      no: 4,
      auto: 'absent',
      cure: '경제력',
      when: 'cycle',
      stack: false,
      fx: '남의 장면에 나올 수 없다.'
    },
    {
      n: '망각',
      icon: '💭',
      table: '상태이상 표',
      no: 5,
      auto: 'emo_lock',
      cure: '기억술',
      when: 'cycle',
      stack: true,
      fx: '감정 하나를 무작위로 없는 것으로 본다.'
    },
    {
      n: '저주',
      icon: '🧿',
      table: '상태이상 표',
      no: 6,
      auto: 'ninpo_lock',
      cure: '주술',
      when: 'cycle',
      stack: true,
      fx: '인법 하나를 무작위로 못 쓴다.'
    },
    {
      n: '최면',
      icon: '🌀',
      table: '전국 상태이상 표',
      no: 1,
      auto: 'battle_toll',
      cure: '의지',
      when: 'cycle',
      stack: false,
      fx: '전투 시작에 생명력 1 을 내지 않으면 탈락.'
    },
    {
      n: '불덩어리',
      icon: '🔥',
      table: '전국 상태이상 표',
      no: 2,
      auto: 'fumble_up',
      cure: '',
      when: 'scene',
      stack: true,
      fx: '펌블치 +1, 펌블이면 접근전 대미지 1.'
    },
    {
      n: '맹독',
      icon: '☠',
      table: '전국 상태이상 표',
      no: 3,
      auto: 'round_odd',
      cure: '독술',
      when: 'cycle',
      stack: true,
      fx: '라운드 끝 1D6 홀수면 생명력 1 감소.'
    },
    {
      n: '기아',
      icon: '🍚',
      table: '전국 상태이상 표',
      no: 4,
      auto: 'round_even',
      cure: '병량술',
      when: 'cycle',
      stack: true,
      fx: '라운드 끝 1D6 짝수면 생명력 1 감소.'
    },
    {
      n: '잔류물',
      icon: '🗡',
      table: '전국 상태이상 표',
      no: 5,
      auto: 'no_heal',
      cure: '고문술',
      when: 'cycle',
      stack: false,
      fx: '생명력을 회복할 수 없다.'
    },
    {
      n: '야망',
      icon: '👑',
      table: '전국 상태이상 표',
      no: 6,
      auto: 'hit_up',
      cure: '빙의술',
      when: 'cycle',
      stack: false,
      fx: '명중 판정 +1, 그 밖의 판정 -1.'
    }
  ];
  const HENCHO_AUTO = [
    ['', '손으로 처리'],
    ['tool_lock', '닌자도구 못 씀'],
    ['skill_lock', '특기 하나 막힘 (무작위)'],
    ['ninpo_lock', '인법 하나 막힘 (무작위)'],
    ['emo_lock', '감정 하나 막힘 (무작위)'],
    ['dmg_on_judge', '명중 · 정보 · 감정 판정마다 접근전 대미지 1'],
    ['absent', '남의 장면에 못 나옴'],
    ['battle_toll', '전투 시작에 생명력 1 을 내거나 탈락'],
    ['fumble_up', '펌블치 +1 · 펌블이면 접근전 대미지 1'],
    ['round_odd', '라운드 끝 1D6 홀수면 생명력 1'],
    ['round_even', '라운드 끝 1D6 짝수면 생명력 1'],
    ['no_heal', '생명력 회복 못 함'],
    ['hit_up', '명중 +1 · 그 밖의 판정 -1']
  ];
  const HENCHO_TABLES = ['상태이상 표', '전국 상태이상 표'];
  const DB = {
    ninpo: [],
    bg: [],
    mod: [],
    school: [],
    hencho: HENCHO_SEED.slice(),
    tool: [],
    persona: [],
    enemy: [],
    gloss: [],
    at: '',
    ready: false,
    loading: null
  };
  /* 12-01 22:10 망령이 준 특기 · 분야 · 신념 풀이: 목록 gloss {n, type: '특기' | '분야' | '신념', fx} — 특기표 칸과 신념 칸에 풍선으로 띄운다 (없으면 '') */
  const glossOf = (type, name) => (DB.gloss.find(x => x.type === type && x.n === name) || {}).fx || '';
  const store = () => window.NT_STORE;

  /* ----- 이 브라우저 사본 (IndexedDB 'shinobi') ----- */
  function idb() {
    return new Promise((res, rej) => {
      const q = indexedDB.open('shinobi', 1);
      q.onupgradeneeded = () => q.result.createObjectStore('kv');
      q.onsuccess = () => res(q.result);
      q.onerror = () => rej(q.error);
    });
  }
  async function kvGet(key) {
    try {
      const d = await idb();
      return await new Promise(res => {
        const q = d.transaction('kv').objectStore('kv').get(key);
        q.onsuccess = () => res(q.result || null);
        q.onerror = () => res(null);
      });
    } catch (e) {
      return null;
    }
  }
  async function kvSet(key, val) {
    try {
      const d = await idb();
      await new Promise(res => {
        const t = d.transaction('kv', 'readwrite');
        t.objectStore('kv').put(val, key);
        t.oncomplete = res;
        t.onerror = res;
      });
    } catch (e) {}
  }

  /* 12-18: 공유 DB 에 계급 칸이 비어 있는 인법(옛 꼴로 가져온 줄)은 효과 글에서 다시 읽는다 — 시트를 다시 가져오지 않아도 습득 제한이 걸리게 */
  const withFxRank = row => (row.rank && row.rank !== '-' ? row : { ...row, rank: rankInFx(row.fx) });
  function take(src) {
    for (const k of LISTS) if (Array.isArray(src[k]) && (src[k].length || k !== 'hencho')) DB[k] = src[k];
    DB.ninpo = DB.ninpo.map(withFxRank);
    if (!DB.hencho.length) DB.hencho = HENCHO_SEED.slice();
    DB.at = src.at || '';
  }
  async function fetchShared() {
    const docs = await store().makerDocs(KIND);
    const meta = (docs.find(d => d.id === 'meta') || {}).data || {};
    const out = { at: meta.at || '' };
    for (const k of LISTS) {
      out[k] = docs
        .filter(d => d.id.startsWith(k + '_'))
        .sort((a, b) => a.id.localeCompare(b.id))
        .flatMap(d => (d.data && d.data.rows) || []);
    }
    return out;
  }
  /* 사본을 먼저 쓰고, 공유 DB 의 찍힌 시각(meta.at)이 다르면 새로 받는다 */
  function load(force) {
    if (DB.loading && !force) return DB.loading;
    DB.loading = (async () => {
      const cache = await kvGet('db');
      if (cache && !DB.ready) take(cache);
      let stamp = '';
      try {
        const m = await store().makerGet(KIND, 'meta');
        stamp = (m && m.data && m.data.at) || '';
      } catch (e) {}
      /* 사본이 없으면 찍힌 시각을 못 읽었어도 한 번은 받는다 */
      if (force || !cache || (stamp && stamp !== cache.at)) {
        const got = await fetchShared();
        take(got);
        await kvSet('db', got);
      }
      DB.ready = true;
      return DB;
    })();
    return DB.loading;
  }
  /* 목록 하나를 공유 DB 에 쓴다 (GM) — 남은 옛 장은 빈 장으로 덮는다 */
  async function saveList(name, rows) {
    const old = (await store().makerIds(KIND)).filter(id => id.startsWith(name + '_'));
    const pages = Math.max(1, Math.ceil(rows.length / PAGE));
    for (let i = 0; i < pages; i++) {
      await store().makerPut(KIND, name + '_' + String(i).padStart(2, '0'), { rows: rows.slice(i * PAGE, (i + 1) * PAGE) });
    }
    for (const id of old) if (+id.slice(name.length + 1) >= pages) await store().makerPut(KIND, id, { rows: [] });
    DB[name] = rows;
  }
  async function stamp() {
    const at = new Date().toISOString();
    const n = {};
    for (const k of LISTS) n[k] = DB[k].length;
    await store().makerPut(KIND, 'meta', { v: 1, at, n });
    DB.at = at;
    const copy = { at };
    for (const k of LISTS) copy[k] = DB[k];
    await kvSet('db', copy);
  }

  /* ----- 프라이즈 · 에니그마의 조각 (도안 sgplan 의 prizes · enigmas 줄) ----- */
  /* 12-23 망령 「프라이즈랑 에니그마도 추가비밀 · 공개 비공개(전체 비밀 추가비밀마다) · PC들한테 보여주는 기능」:
     줄 하나 = 조각 여럿 — 'pub'(이름 · 공개 글 = 줄 전체의 잠금) · 'secret' · 'x0' 'x1' …(추가 비밀 secretsX: {n, t, to}).
     조각마다 보여 준 사람 목록(to · secretTo · secretsX[].to)에 PC id 나 SEEN_ALL 이 들어간다. 'pub' 을 못 보는 사람은 나머지 조각도 못 본다.
     PL 은 도안을 못 읽으므로 보여 준 것만 따로 담은 문서(kind sgshow)를 읽는다 — 세션 노트 js/sg_box.js 와 웹툴 sg_room/10_plan.js 가 같이 쓴다 */
  const SHOW_KIND = 'sgshow';
  const SEEN_ALL = 'all';
  const BOX_LISTS = ['prizes', 'enigmas'];
  const boxPieces = row => [
    { key: 'pub', name: '이름 · 공개 글', text: row.pub || '', to: row.to || [] },
    { key: 'secret', name: '비밀', text: row.secret || '', to: row.secretTo || [] },
    ...(row.secretsX || []).map((x, i) => ({ key: 'x' + i, name: x.n || '추가 비밀', text: x.t || '', to: x.to || [] }))
  ];
  const seenBy = (to, who) => to.includes(SEEN_ALL) || to.includes(who);
  function setPieceTo(row, key, to) {
    if (key === 'pub') row.to = to;
    else if (key === 'secret') row.secretTo = to;
    else row.secretsX[+key.slice(1)].to = to;
  }
  /* 보여 주기 · 가리기. 비밀 조각을 보여 주면 이름 · 공개 글도 그 사람에게 같이 보인다 */
  function showPiece(row, key, who, on) {
    const { to } = boxPieces(row).find(piece => piece.key === key);
    setPieceTo(row, key, to.filter(x => x !== who).concat(on ? who : []));
    if (on && key !== 'pub' && !seenBy(row.to || [], who)) row.to = (row.to || []).concat(who);
  }
  function boxViewOf(row, who) {
    if (!seenBy(row.to || [], who)) return null;
    const view = { n: row.n || '', pub: row.pub || '' };
    if (row.secret && seenBy(row.secretTo || [], who)) view.secret = row.secret;
    const extra = (row.secretsX || []).filter(x => x.t && seenBy(x.to || [], who)).map(x => ({ n: x.n || '', t: x.t }));
    if (extra.length) view.secretsX = extra;
    return view;
  }
  function shownTo(plan, who) {
    const data = { made: plan.made || 0 };
    for (const list of BOX_LISTS) data[list] = (plan[list] || []).map(row => boxViewOf(row, who)).filter(Boolean);
    return data;
  }
  /* 도안 하나 → PL 이 읽을 문서들: 모두에게 보인 것은 「도안 id」(공개), 그보다 더 본 PC 는 「도안 id~PC id」(그 PL 만) */
  function shownDocs(planId, plan) {
    const all = shownTo(plan, SEEN_ALL);
    const docs = BOX_LISTS.some(list => all[list].length) ? [{ id: planId, vis: 'pub', data: all }] : [];
    const people = new Set(BOX_LISTS.flatMap(list => (plan[list] || []).flatMap(row => boxPieces(row).flatMap(piece => piece.to))));
    people.delete(SEEN_ALL);
    for (const who of people) {
      const own = shownTo(plan, who);
      if (JSON.stringify(own) !== JSON.stringify(all)) docs.push({ id: `${planId}~${who}`, vis: 'pl:' + who, data: own });
    }
    return docs;
  }
  /* 이미 올라가 있는 문서(have: [{id, data}])와 견줘 달라진 것만 쓰고, 이제 아무것도 안 보이는 것은 지운다. plan 이 없으면(도안을 지움) 모두 지운다 */
  async function syncShown({ planId, plan, have, put, del }) {
    const want = plan ? shownDocs(planId, plan) : [];
    const mine = have.filter(doc => doc.id === planId || doc.id.startsWith(planId + '~'));
    for (const old of mine) if (!want.some(doc => doc.id === old.id)) await del(old.id);
    for (const doc of want) {
      const old = mine.find(x => x.id === doc.id);
      if (!old || !sameShown(old.data, doc.data)) await put(doc.id, doc.data, doc.vis);
    }
  }
  /* 서버(jsonb)는 열쇠 차례를 바꿔 돌려주므로 줄의 칸을 정한 차례로 꺼내 견준다 */
  function sameShown(a, b) {
    const flat = data =>
      JSON.stringify(
        BOX_LISTS.map(list => (data[list] || []).map(row => [row.n, row.pub, row.secret || '', (row.secretsX || []).map(x => [x.n, x.t])]))
      );
    return flat(a) === flat(b);
  }

  /* ----- 가져오기: 감우가 만든 JSON(sgdb.json) · 구글 시트 「시노비가미 데이터 모음」 ----- */
  function parseCsv(text) {
    const rows = [];
    let row = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else if (ch !== '\r') cell += ch;
    }
    if (cell || row.length) {
      row.push(cell);
      rows.push(row);
    }
    return rows;
  }
  /* ----- 가져오기: 구글 시트 「시노비가미 데이터 모음」 (12-01 20:29 망령 「여기 DB에 넣을만한 참고 자료 더 많이 있어」 · 20:40 「새 시트로 통째로 교체」) -----
     시트마다 「종류」 칸이 첫 칸이고, 중간에 「○○ 유파북」 같은 한 칸짜리 구분 줄과 머리글 줄이 다시 나온다(dataRows 가 걸러 책 이름 · 머리글과 함께 준다).
     DATA_SHEETS = [시트 gid, 읽는 함수] — 시트를 통째로 복사해도 gid 는 그대로다. 유파 표는 시트에 없어 따로 넣는다(JSON) */
  const blank = value => (['없음', '-', 'x'].includes(value) ? '' : value);
  function dataRows(text) {
    const out = [];
    let book = '기본 룰북';
    let head = [];
    for (const raw of parseCsv(text)) {
      const row = raw.map(cell => cell.trim());
      const filled = row.filter(Boolean);
      if (!filled.length) continue;
      if (row[0] === '종류') head = row;
      else if (filled.length === 1) book = filled[0];
      else out.push({ book, head, row });
    }
    return out;
  }
  /* 「종류」 칸(유파 줄바꿈 하위유파) → [유파, 하위유파] */
  const KIND_SCHOOL = { 범용인법: '범용', '범용 인법': '범용', '혈맹 인법': '혈맹', '요마 인법': '요마', '헤이안 인법': '헤이안' };
  const KIND_RENAME = { 고류인법: '고류 유파', '하위 유파 전용 범용': '하위 유파 전용' };
  function kindSchool(kind) {
    if (KIND_SCHOOL[kind]) return [KIND_SCHOOL[kind], '-'];
    const [school, sub] = kind.split('\n');
    return [KIND_RENAME[school] || school, KIND_RENAME[sub] || sub || '-'];
  }
  const NINPO_TYPES = ['공격', '서포트', '장비'];
  /* 12-18 망령 「DB 인법들 계급제한 검사 한번 쫙」: 효과 글의 계급 제한 꼴 — 「이 인법은 두령만」(반혼) · 「이 효과는 …」(망망대해 · 기술 봉인) ·
     「… 사용할 수 있다」(인수 소환)도 읽는다. [정규식, 계급 칸 값] — 새 꼴이 생기면 줄을 더한다 */
  const RANK_IN_FX = [
    [/이 (?:인법은|효과는) ((?:하급|중급|상급)닌자(?: 지휘관)?|두령) 이상이라면 (?:습득|사용)할 수 있다/, m => m[1] + ' 이상'],
    [/이 인법은 두령만 습득할 수 있다/, () => '두령']
  ];
  function rankInFx(fx) {
    for (const [re, label] of RANK_IN_FX) {
      const m = String(fx || '').match(re);
      if (m) return label(m);
    }
    return '-';
  }
  /* 이름 끝의 「(퇴)」 = 퇴마편 꼬리표, 「※」 = 시트의 표시 — 이름에서는 떼고 칸으로 옮긴다
     12-13 망령 「퇴마편 분류도 추가」: 퇴마편 인법은 기본 룰북 · 인비전 · 정인기에 고루 있어서 룰북(book)은 그대로 두고 toma 칸에 「퇴마편」으로 적는다 */
  function ninpoRow(row, bookNames) {
    const [school, sub] = kindSchool(row[0]);
    const fx = row[6] || '';
    return {
      n: row[1]
        .replace(/\s*\(퇴\)\s*$/, '')
        .replace('※', '')
        .trim(),
      type: row[2],
      skill: row[3] || '',
      range: blank(row[4] || ''),
      cost: blank(row[5] || ''),
      fx,
      flavor: row[7] || '',
      school,
      sub,
      rank: rankInFx(fx),
      toma: /\(퇴\)/.test(row[1]) ? '퇴마편' : '',
      etc: row[1].includes('※') ? '※' : '-',
      book: bookNames.has(row[1]) ? '유파북' : '기본 룰북'
    };
  }
  function readNinpoSheet(text, bookText) {
    const bookNames = new Set(dataRows(bookText || '').map(d => d.row[1]));
    const seen = new Set();
    const out = [];
    for (const { row } of dataRows(text)) {
      if (!NINPO_TYPES.includes(row[2])) continue;
      const made = ninpoRow(row, bookNames);
      const key = [made.n, made.school, made.sub].join('|');
      if (!seen.has(key)) out.push(made);
      seen.add(key);
    }
    return out;
  }
  /* 공적점: 장점은 쓰는 점수라 음수로 둔다(시트 점검이 합을 낸다) */
  /* 12-13 망령 「(배경도 퇴마편을) 인법처럼 꼬리표로」: 시트의 「퇴마편」 구분 줄은 룰북이 아니라 toma 꼬리표로 — 룰북은 기본 룰북(인비전 · 정인기는 keepBook 이 지킨다) */
  const readBgSheet = text =>
    dataRows(text)
      .filter(d => ['장점', '단점'].includes(d.row[0]))
      .map(({ book, row }) => ({
        n: row[1],
        type: row[0],
        pt: row[0] === '장점' && /^\d+$/.test(row[2]) ? '-' + row[2] : row[2] || '',
        limit: row[3] || '',
        fx: row[4] || '',
        flavor: row[5] || '',
        book: book === '퇴마편' ? '기본 룰북' : book,
        toma: book === '퇴마편' ? '퇴마편' : ''
      }));
  /* 기믹(오의 개조): 종류는 시트대로 강점 · 결점 · 카무나가라 · 오의 (12-01 20:51 망령 — 화면 용어도 새 번역으로: 결점 · 상태이상 · 오의 파훼) */
  const readModSheet = text =>
    dataRows(text).map(({ book, row }) => ({
      n: row[1],
      type: row[0],
      limit: blank(row[2] || ''),
      fx: row[3] || '',
      flavor: row[4] || '',
      book
    }));
  /* 닌구 시트는 머리글이 세 가지 — 「강도 · 재료 · 효과」 꼴인 줄은 다섯째 칸이 효과다 */
  function toolRow({ book, head, row }) {
    const [buy, type] = row[0].includes('\n') ? row[0].split('\n') : ['', row[0]];
    const hasNeed = head[3] === '재료' || !!row[4];
    return {
      n: row[1],
      type,
      buy,
      pt: row[2] || '',
      ptLabel: hasNeed ? '강도' : head[2] || '',
      need: hasNeed ? row[3] || '' : '',
      fx: hasNeed ? row[4] || '' : row[3] || '',
      flavor: blank(row[5] || ''),
      book
    };
  }
  const readToolSheet = text => dataRows(text).map(toolRow);
  const readPersonaSheet = text => dataRows(text).map(({ book, row }) => ({ n: row[1], type: row[0], fx: row[2] || '', flavor: row[3] || '', book }));
  const readEnemySheet = text =>
    dataRows(text).map(({ row }) => ({
      n: row[1],
      type: row[0],
      threat: row[2] || '',
      life: row[3] || '',
      tools: row[4] || '',
      body: row[5] || '',
      etc: blank(row[6] || ''),
      note: row[7] || '',
      rel: row[8] || ''
    }));
  const DATA_BOOK_GID = 873634117;
  const DATA_SHEETS = [
    ['ninpo', 941146508, readNinpoSheet],
    ['bg', 1921210558, readBgSheet],
    ['mod', 429832604, readModSheet],
    ['tool', 757243485, readToolSheet],
    ['persona', 1098469459, readPersonaSheet],
    ['enemy', 78969071, readEnemySheet]
  ];
  async function sheetCsv(sheetId, gid) {
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`);
    if (!r.ok) throw new Error('시트를 못 읽었어요 (' + r.status + ')');
    return r.text();
  }
  /* 12-01 21:05 망령 「DB는 클릭해서 편집 · 따로 추가도」: GM 이 직접 만들거나 고친 줄(own)은 시트에서 다시 가져와도 남긴다 — 같은 이름의 시트 줄 자리에 넣고, 시트에 없는 것은 끝에 */
  function keepOwn(old, fresh) {
    const own = old.filter(row => row.own);
    const byName = new Map(own.map(row => [row.n, row]));
    const names = new Set(fresh.map(row => row.n));
    return fresh.map(row => byName.get(row.n) || row).concat(own.filter(row => !names.has(row.n)));
  }
  /* 12-13 망령 「인비전/정인기 인법도 기본 룰북으로 분류된 거 같네요」: 새 시트에는 룰북 칸이 없어 인비전 · 정인기가 다 기본 룰북으로 들어온다.
     시트가 「기본 룰북」이라고 한 줄은 지금 DB 의 같은 줄(이름 · 유파 · 하위유파)에 적힌 다른 룰북을 지킨다 — 다시 가져와도 분류가 안 사라지게 */
  const rowKey = row => [row.n, row.school || '', row.sub || ''].join('|');
  function keepBook(old, fresh) {
    const books = new Map(old.filter(row => row.book && row.book !== '기본 룰북').map(row => [rowKey(row), row.book]));
    return fresh.map(row => (row.book === '기본 룰북' && books.has(rowKey(row)) ? { ...row, book: books.get(rowKey(row)) } : row));
  }
  /* 시트 여섯 장을 읽어 목록마다 통째로 바꿔 넣는다 → [[목록, 줄 수]] */
  async function importDataSheet(sheetId, onStep) {
    const bookText = await sheetCsv(sheetId, DATA_BOOK_GID);
    const done = [];
    for (const [name, gid, read] of DATA_SHEETS) {
      const fresh = read(await sheetCsv(sheetId, gid), bookText);
      if (!fresh.length) throw new Error(name + ' 시트에서 읽은 줄이 없어요');
      const rows = keepOwn(DB[name], keepBook(DB[name], fresh));
      if (onStep) onStep(name, rows.length);
      await saveList(name, rows);
      done.push([name, rows.length]);
    }
    await stamp();
    return done;
  }
  /* 파일 글(감우가 만든 JSON) → {ninpo?, bg?, …} — 12-01 20:40 새 시트로 바꾸며 옛 「데이터모음」 CSV 읽기는 뺐다(번역이 섞인다) */
  function readImport(text) {
    const j = JSON.parse(text.trim());
    const out = {};
    for (const k of LISTS) if (Array.isArray(j[k])) out[k] = j[k];
    return out;
  }
  async function importText(text, onStep) {
    const got = readImport(text);
    const names = Object.keys(got);
    if (!names.length) throw new Error('넣을 목록이 없어요');
    /* 12-14 전체 검토: 파일로 가져오면 목록을 통째로 갈아 끼워, 직접 만들거나 고친 줄(own)이 사라졌다 — 시트 주소로 가져올 때처럼 직접 줄은 지킨다(keepOwn) */
    const done = [];
    for (const k of names) {
      const rows = keepOwn(DB[k] || [], got[k]);
      if (onStep) onStep(k, rows.length);
      await saveList(k, rows);
      done.push([k, rows.length]);
    }
    await stamp();
    return done;
  }

  /* ----- 특기표 거리 · 목표값 -----
     gaps[i] = i 번째 분야 왼쪽 갭이 메워졌는지 (0 = 요술-기술 사이). wrap = 양 끝(요술-기술)이 이어졌는지 (마계공학 등) */
  function colCost(from, to, gaps, wrap) {
    if (from === to) return 0;
    const lo = Math.min(from, to);
    const hi = Math.max(from, to);
    let inner = 0;
    for (let g = lo + 1; g <= hi; g++) inner += gaps[g] ? 1 : 2;
    if (!wrap) return inner;
    let outer = 0;
    for (let g = hi + 1; g <= lo + 6; g++) outer += gaps[g % 6] ? 1 : 2;
    return Math.min(inner, outer);
  }
  function dist(a, b, gaps, wrap) {
    const pa = POS[a];
    const pb = POS[b];
    if (!pa || !pb) return null;
    return Math.abs(pa[0] - pb[0]) + colCost(pa[1], pb[1], gaps || [], !!wrap);
  }
  /* 가진 특기들로 skill 을 판정할 때의 목표값(5 + 가장 가까운 거리)과 대신 쓰는 특기 */
  function target(skill, owned, gaps, wrap) {
    let best = null;
    for (const s of owned || []) {
      const d = dist(skill, s, gaps, wrap);
      if (d != null && (!best || d < best.d)) best = { d, by: s };
    }
    return best ? { value: 5 + best.d, by: best.by, d: best.d } : null;
  }
  /* 특기분야 → 메워지는 갭 (그 분야의 양옆) */
  function fieldGaps(field) {
    const i = FIELDS.indexOf(field);
    const g = [false, false, false, false, false, false];
    if (i < 0) return g;
    g[i] = true;
    g[(i + 1) % 6] = true;
    return g;
  }
  const find = (list, name) => DB[list].find(x => x.n === name) || null;

  /* ----- 선결 조건 (12-01 망령 「DB 선결 조건 체크는 되있는거야? 인법/유파 전부 다」) -----
     인법: 유파 · 하위유파 · 계급 제한을 시트와 견준다. 유파: 조건 글을 COND 표로 읽는다 — 새 꼴이 생기면 표에 줄을 더한다 */
  const RANK_ORDER = ['쿠사', '하급닌자', '하급닌자 지휘관', '중급닌자', '중급닌자 지휘관', '상급닌자', '상급닌자 지휘관', '두령'];
  const RANK_NEED = { '중급닌자 이상': 3, '중급닌자 지휘관 이상': 4, '상급닌자 이상': 5, '상급닌자 지휘관 이상': 6, 두령: 7, '두령 이상': 7 };
  /* 하위유파 칸의 값 가운데 「그 유파면 누구나」인 것. SUB_LOWER = 그 유파의 하위 유파면 어디든 되는 것 */
  const SUB_ANY = ['-', '유파', '비전'];
  const SUB_LOWER = '하위 유파 전용';
  const tight = v => String(v || '').replace(/\s/g, '');
  const schoolOf = sheet =>
    DB.school.find(x => x.n === sheet.school) || DB.school.find(x => sheet.school && tight(x.n).includes(tight(sheet.school))) || null;
  /* 이 시트가 인법 x 를 배울 수 없는 까닭들 (빈 배열 = 배울 수 있음) */
  function ninpoBlocks(x, sheet) {
    const out = [];
    const mine = tight(sheet.school + ' ' + (sheet.sub || ''));
    if (x.school === '요마') {
      if (sheet.kind !== '요마') out.push('요마 인법');
    } else if (x.school && x.school !== '범용') {
      if (!mine.includes(tight(x.school))) out.push(x.school + ' 인법');
    }
    if (x.sub === SUB_LOWER) {
      if ((schoolOf(sheet) || {}).tier !== '하위 유파') out.push(x.school + ' ' + SUB_LOWER);
    } else if (x.sub && !SUB_ANY.includes(x.sub) && !mine.includes(tight(x.sub))) out.push(x.sub + ' 전용');
    const need = RANK_NEED[x.rank];
    if (need != null && RANK_ORDER.indexOf(sheet.rank) < need) out.push(x.rank);
    return out;
  }
  /* 12-01 21:00 망령 「할거 계속 해」(에너미로 NPC 시트 만들기): 에너미 자료 → 닌자 시트에 넣을 칸.
     「인법 및 특기」 글은 「인법 : [이름] <지정특기> …」 · 「특기 : 분야 / <특기> …」 꼴 — 이름의 띄어쓰기가 DB 와 달라 붙여서 견준다(시트의 「[이름[」 오타도 읽는다).
     생명력은 분야에 매이지 않는 점수(규칙 25.01)라 flat 으로 적는다 — 여섯을 넘는 만큼은 추가 생명력, 모자란 만큼은 뒤 분야부터 비우고, 분야를 잃어도 특기는 그대로 쓴다(웹툴 targetOf) */
  const ENEMY_KIND = [
    [/요마/, '요마'],
    [/보통사람/, '일반인']
  ];
  const BASIC_TOOLS = ['병량환', '신통환', '둔갑부'];
  const skillByTight = name => SKILLS.flat().find(k => tight(k) === tight(name)) || '';
  function enemyNinpo(body) {
    const line = (body.match(/인법\s*:\s*(.*)/) || [])[1] || '';
    return [...line.matchAll(/\[([^\][]+)[\][]\s*(?:<([^>]+)>)?/g)].map(m => {
      const found = DB.ninpo.find(x => tight(x.n) === tight(m[1])) || { n: m[1].trim(), type: '', range: '', cost: '', fx: '' };
      return { n: found.n, type: found.type, skill: skillByTight(m[2] || ''), range: found.range, cost: found.cost, fx: found.fx, pub: true };
    });
  }
  function enemySheet(enemy) {
    const points = +enemy.life || 0;
    const skillLine = (enemy.body.match(/특기\s*:\s*(.*)/) || [])[1] || '';
    const life = {};
    FIELDS.forEach((f, i) => {
      if (i >= points) life[f] = false;
    });
    const tools = {};
    for (const t of BASIC_TOOLS) tools[t] = enemy.tools.split(/\s+/).filter(x => x === t).length;
    return {
      kind: (ENEMY_KIND.find(row => row[0].test(enemy.type)) || [])[1] || '닌자',
      rank: RANK_ORDER.includes(enemy.type) ? enemy.type : '',
      field: FIELDS.find(f => skillLine.trim().startsWith(f)) || '',
      skills: [...skillLine.matchAll(/<([^>]+)>/g)].map(m => skillByTight(m[1])).filter(Boolean),
      life,
      exLife: Math.max(0, points - FIELDS.length),
      flat: true,
      tools,
      ninpo: enemyNinpo(enemy.body),
      story: [`에너미 「${enemy.n}」 — ${enemy.type} · 위협도 ${enemy.threat} · 생명력 ${enemy.life}`, enemy.body, enemy.etc]
        .filter(Boolean)
        .join('\n')
    };
  }
  /* 12-01 망령 「중닌 특기 6 인법 접공+4개 오의 1개 · 중닌두가 공적점 10점에 인법 하나 추가 · 상닌이 공적점 20에 특기 7에 인법 접공+6개에 오의 2개」
     12-01 망령 「배경 갯수제한은 캐매시, 각 세션마다 장단점 각 1개까지 습득가능, 중닌은 최대 각 2개 보유, 계급 오를때마다 최대치 하나 추가」 — bg = 장점 · 단점 각각의 최대(upTo: 그 이하면 됨).
     12-01 망령이 준 계급표(쿠사 1/4/없음 … 두령 8/8/3 · 공적점 10/20/50/100 소비). 인법 수는 접근전공격을 뺀 수. 배경 한도는 중급닌자 2 부터 계급마다 +1 (그 아래 계급은 따지지 않는다) */
  const RANK_LIMIT = {
    쿠사: { skills: 4, ninpo: 1, ougi: 0, merit: 0 },
    하급닌자: { skills: 5, ninpo: 2, ougi: 0, merit: 0 },
    '하급닌자 지휘관': { skills: 5, ninpo: 3, ougi: 0, merit: 0, lead: 1 },
    중급닌자: { skills: 6, ninpo: 4, ougi: 1, merit: 0, bg: 2, lead: 2 },
    '중급닌자 지휘관': { skills: 6, ninpo: 5, ougi: 1, merit: 10, bg: 3, lead: 3 },
    상급닌자: { skills: 7, ninpo: 6, ougi: 2, merit: 20, bg: 4, lead: 4 },
    '상급닌자 지휘관': { skills: 7, ninpo: 7, ougi: 2, merit: 50, bg: 5, lead: 5 },
    두령: { skills: 8, ninpo: 8, ougi: 3, merit: 100, bg: 6, lead: 6 }
  };
  /* 12-01 21:13 종자 규칙: 통솔력(lead) = 한 장면에 낼 수 있는 종자 수 — 하급닌자 지휘관 1 부터 계급마다 +1, 쿠사 · 하급닌자는 0(규칙 자료 H 명세) */
  const leadOf = rank => (RANK_LIMIT[rank] || {}).lead || 0;
  const FREE_NINPO = '접근전공격';
  /* 12-01 규칙 자료 H 명세 「닌자도구 최대 수 6개(특수 닌자도구 포함)」: 기본 셋 + 특수 닌자도구의 개수 합. 요마무기 · 특전은 닌자도구가 아니라 세지 않는다 */
  const TOOL_MAX = 6;
  const NOT_TOOL = ['요마무기', '특전'];
  function toolCount(sheet) {
    const base = Object.values(sheet.tools || {}).reduce((sum, c) => sum + (+c || 0), 0);
    const extra = (sheet.toolsX || []).filter(t => !NOT_TOOL.includes((find('tool', t.n) || {}).type)).reduce((sum, t) => sum + (+t.c || 0), 0);
    return base + extra;
  }
  /* 12-13 「닌구에는 기본 소지 닌구 입력칸이랑 공적점 소비로 얻은 닌구 갯수 입력칸 (공적점 계산용) · 공적점 칸은 기본 공적점, 획득 공적점(수동 입력),
     소비 공적점(배경과 닌구 합산)으로 · 계급 소비는 수동으로」: 시트 칸 meritBase · meritGain · meritRank(계급 · 기타 소비, 손으로) · toolBuy(공적점으로 얻은 닌구 수).
     배경은 필요 공적점 그대로 더한다(장점 −, 단점 +) — 숫자가 아닌 값(10/20/30 등)은 셈에서 빼고 odd 에 이름을 남긴다. 닌구 한 개 값은 DB 의 병량환 필요 공적점(없으면 2) */
  const num0 = v => (Number.isFinite(+v) ? +v : 0);
  function meritOf(sheet) {
    const odd = [];
    const bgSum = (sheet.bg || []).reduce((sum, b) => {
      const v = String(b.pt == null ? 0 : b.pt).trim();
      if (v !== '' && !Number.isFinite(+v)) {
        odd.push(b.n);
        return sum;
      }
      return sum + num0(v);
    }, 0);
    const toolCost = num0((find('tool', '병량환') || {}).pt) || 2;
    const bg = -bgSum;
    const tools = num0(sheet.toolBuy) * toolCost;
    const rank = num0(sheet.meritRank);
    const spent = bg + tools + rank;
    const base = num0(sheet.meritBase);
    const gain = num0(sheet.meritGain);
    return { base, gain, bg, tools, toolCost, rank, spent, left: base + gain - spent, odd };
  }
  /* 시트의 수와 계급 한도 → [{label, have, max}] + merit (계급이 표에 없으면 null) */
  function rankChecks(sheet) {
    const limit = RANK_LIMIT[sheet.rank];
    if (!limit) return null;
    const ninpo = (sheet.ninpo || []).filter(n => tight(n.n) !== FREE_NINPO).length;
    return {
      merit: limit.merit,
      rows: [
        { label: '특기', have: (sheet.skills || []).length, max: limit.skills },
        { label: '인법(접근전공격 빼고)', have: ninpo, max: limit.ninpo },
        { label: '오의', have: (sheet.ougi || []).length, max: limit.ougi },
        { label: '배경 장점', have: (sheet.bg || []).filter(b => b.type === '장점').length, max: limit.bg, upTo: true },
        { label: '배경 단점', have: (sheet.bg || []).filter(b => b.type === '단점').length, max: limit.bg, upTo: true },
        { label: '닌자도구', have: toolCount(sheet), max: TOOL_MAX, upTo: true },
        {
          label: '의식 인법(오의 수까지)',
          have: (sheet.rite || []).length,
          max: (sheet.rite || []).length ? (sheet.ougi || []).length : null,
          upTo: true
        }
      ].filter(r => r.max != null)
    };
  }
  /* 12-01 망령 「오의는 리스트 중에서 고를 수 있게 · 장점/단점 커스텀 · 각각의 효과도 보여줘야」: 오의 효과 일곱 가지와 한 줄 풀이 (수치는 웹툴 sg_room.js 의 OUGI_FX 와 같게 둔다) */
  /* 12-01 17:20 망령 「세션노트 / 웹툴 둘 다 오의는 좀 꾸미기 가능하게」 → 17:26 「둘 다」(컷인 · 카드): 오의 줄의 꾸밈 칸 — tint(빛깔 이름) · mark(문양 한 글자) ·
     sub(부제) · cut(컷인 그림 주소). 빛깔 · 문양 표는 시트(sg_ui)와 웹툴(sg_room)이 같이 읽는다 */
  const OUGI_TINTS = { 주홍: '#e4002b', 금빛: '#f59e0b', 풀빛: '#22c55e', 쪽빛: '#3b82f6', 자줏빛: '#a855f7', 먹빛: '#6b7280' };
  /* 12-01 18:40 망령 「8 해야할 일 다 하렴」(오의 빛깔 직접 고르기 · 오의마다 효과음): 직접 적은 색(tintHex — #rrggbb)이 고른 빛깔보다 먼저.
     효과음은 이름 → 웹툴 저장소의 파일(웹툴 sg_room 이 컷인 때 울린다 · 비우면 기본 소리) */
  const ougiTint = o => (/^#[0-9a-f]{6}$/i.test(o.tintHex || '') ? o.tintHex : OUGI_TINTS[o.tint] || '');
  const OUGI_SOUNDS = {
    폭발: 'sfx/ba/SE_Boom_01.mp3',
    광선: 'sfx/ba/SE_BigLaser_02.mp3',
    천둥: 'sfx/ba/SE_Thunder_01.mp3',
    강풍: 'sfx/ba/SE_StrongWind_01.mp3',
    포효: 'sfx/ba/SE_Roar_01.mp3',
    지진: 'sfx/ba/SE_Earthquake_01.mp3',
    종소리: 'sfx/ba/SE_Bell_01.mp3',
    마법: 'sfx/ba/SE_Magic_01.mp3'
  };
  const OUGI_MARKS = ['刃', '炎', '氷', '雷', '風', '影', '月', '花', '鬼', '龍', '蛇', '星'];
  const OUGI_INFO = [
    ['크리티컬히트', '사거리 1 안의 상대 1명에게 접근전 대미지 4점'],
    ['범위공격', '사거리 3 안의 상대를 원하는 만큼 골라 사격전 대미지 2점씩'],
    ['불사신', '1D6 − 이 오의를 쓴 횟수만큼 생명력(또는 상태이상) 회복'],
    ['절대방어', '생명력 감소를 4점까지 줄인다'],
    ['완전성공', '판정을 굴리지 않고 성공(달성치 10)'],
    ['판정방해', '누군가 굴린 판정 주사위 하나를 1로 바꾼다'],
    ['추가인법', '정해 둔 인법을 쓸 수 있게 된다']
  ];
  /* 그 오의 효과에 붙일 수 있는 개조(강점 · 결점) — 개조 DB 의 습득제한 글에 효과 이름이 있거나 「모든 오의」, 「X 이외」면 X 만 빼고 */
  function modsFor(fx, type) {
    return DB.mod.filter(m => {
      if (m.type !== type) return false;
      const limit = tight(m.limit);
      if (/이외/.test(limit)) return !limit.split('이외')[0].includes(fx);
      return !fx || limit.includes(fx) || /모든오의/.test(limit);
    });
  }
  /* ----- 인법 자동화 (12-01 망령 「4판이나 포켓몬처럼 자동화 구문 넣어볼만한거 있으면 넣어봐」) -----
     웹툴 시노비 방이 인법을 쓸 때 읽는 값: {dmg:[{kind,n}], hencho:[이름], evadeMod, hitMod}.
     시트 인법 줄의 「자동화 구문」이 있으면 그것을, 없으면 효과 글을 읽는다(조건이 붙은 문장은 건너뛴다).
     구문: 접근전2 · 사격전1 · 집단전1 · 상태이상:마비 · 회피-2 · 명중+1  (띄어쓰기나 쉼표로 여럿)
     12-01 망령 「범위계가 아닌 인법은 한 명만 · 스페셜치도 정할 수 있게」: 범위(상대를 원하는 만큼) · 범위2(2명까지) — 없으면 상대는 한 명.
     스페셜11(이 인법 판정의 스페셜치를 11 로) · 스페셜-1(스페셜치를 1 줄임) */
  const AUTO_TOKEN = [
    [/^(접근전|사격전|집단전)(\d)$/, (a, m) => a.dmg.push({ kind: m[1], n: +m[2] })],
    [/^(?:상태이상|변조)[:：](.+)$/, (a, m) => a.hencho.push(m[1])],
    [/^회피([+-]\d)$/, (a, m) => (a.evadeMod += +m[1])],
    [/^명중([+-]\d)$/, (a, m) => (a.hitMod += +m[1])],
    [/^범위(\d*)$/, (a, m) => (a.many = +m[1] || 99)],
    [/^스페셜(\d\d?)$/, (a, m) => (a.special = +m[1])],
    [/^스페셜([+-]\d)$/, (a, m) => (a.specialMod += +m[1])]
  ];
  const AUTO_READ = [
    [/(접근전|사격전|집단전)\s*대미지를?\s*(\d)점/g, m => m[1] + m[2]],
    [/(?:상태이상|변조) 「(.+?)」|「(.+?)」 상태이상/g, m => '상태이상:' + (m[1] || m[2])],
    [/회피 ?판정에는?[^.]{0,20}?(-\d)의 수정/g, m => '회피' + m[1]],
    [/명중 ?판정에[^.]{0,10}?(\+\d)의 수정/g, m => '명중' + m[1]],
    [/^.*?(?:원하는 만큼|전원).*$/g, () => '범위'],
    [/(\d)명까지|캐릭터 (\d)명을 (?:대상|목표)/g, m => (+(m[1] || m[2]) > 1 ? '범위' + (m[1] || m[2]) : '')],
    [/스페셜치는 (\d\d?)[이가] 된다/g, m => '스페셜' + m[1]]
  ];
  const AUTO_SKIP = /만약|경우|있으면|라면|마다|단,|대신/;
  /* 12-01 인마정인기 시트로 시험(춘향): 괄호 안 덧붙임 글의 「경우」 때문에 문장이 통째로 건너뛰어지던 것 — 괄호 안은 빼고 읽는다 */
  const AUTO_ASIDE = /\([^)]*\)/g;
  function parseAuto(text) {
    const auto = { dmg: [], hencho: [], evadeMod: 0, hitMod: 0, many: 1, special: null, specialMod: 0 };
    for (const word of String(text || '')
      .split(/[\s,·]+/)
      .filter(Boolean)) {
      for (const [re, put] of AUTO_TOKEN) {
        const m = word.match(re);
        if (m) put(auto, m);
      }
    }
    return auto;
  }
  /* 효과 글 → 구문 (사람이 고칠 수 있게 구문 꼴로 돌려준다) */
  function readAuto(fx) {
    const words = [];
    for (const sentence of String(fx || '')
      .replace(AUTO_ASIDE, '')
      .split(/[.\n]/)
      .filter(x => !AUTO_SKIP.test(x))) {
      for (const [re, word] of AUTO_READ) for (const m of sentence.matchAll(re)) words.push(word(m));
    }
    return words.filter(Boolean).join(' ');
  }
  const ninpoAutoText = row => String(row.auto || '').trim() || readAuto(row.fx);
  const ninpoAuto = row => parseAuto(ninpoAutoText(row));
  const quoted = text => [...text.matchAll(/《(.+?)》/g)].map(m => m[1]);
  const fieldSkills = field => SKILLS.map(row => row[FIELDS.indexOf(field)]);
  /* 유파 조건 글 한 토막 → 맞음(true) · 안 맞음(false) · 못 읽음(null) */
  const COND = [
    [/^없음$/, () => true],
    [/【(.+?)】 인법을 습득/, (m, sheet) => (sheet.ninpo || []).some(n => n.n === m[1])],
    [/성별이 여성/, (m, sheet) => /여/.test(sheet.sex || '')],
    [/전문 분야가 「(.+?)」/, (m, sheet) => sheet.field === m[1]],
    [
      /(기술|체술|인술|모술|전술|요술)과 (기술|체술|인술|모술|전술|요술) 분야에서 특기를 각각/,
      (m, sheet) => [m[1], m[2]].every(f => fieldSkills(f).some(k => (sheet.skills || []).includes(k)))
    ],
    [/(기술|체술|인술|모술|전술|요술) 특기(?: 분야에서|를) 아무거나/, (m, sheet) => fieldSkills(m[1]).some(k => (sheet.skills || []).includes(k))],
    [/《.+?》/, (m, sheet, text) => quoted(text).some(k => (sheet.skills || []).includes(k))]
  ];
  function condPart(text, sheet) {
    for (const [re, test] of COND) {
      const m = text.match(re);
      if (m) return test(m, sheet, text);
    }
    return null;
  }
  /* 유파 조건 → [{text, ok}] (유파가 DB 에 없으면 null) */
  function schoolChecks(sheet) {
    const d = schoolOf(sheet);
    if (!d) return null;
    return String(d.cond || '없음')
      .replace(/,\s*혹은/g, ' 혹은')
      .split(/\.\s*/)
      .map(text => text.trim())
      .filter(Boolean)
      .map(text => ({ text, ok: condPart(text, sheet) }));
  }

  return {
    OUGI_TINTS,
    OUGI_MARKS,
    OUGI_SOUNDS,
    ougiTint,
    DB,
    LISTS,
    FIELDS,
    SKILLS,
    POS,
    HENCHO_AUTO,
    HENCHO_TABLES,
    HENCHO_SEED,
    glossOf,
    load,
    saveList,
    stamp,
    importText,
    importDataSheet,
    readImport,
    dist,
    target,
    fieldGaps,
    find,
    schoolOf,
    ninpoBlocks,
    schoolChecks,
    rankChecks,
    meritOf,
    leadOf,
    enemySheet,
    ninpoAuto,
    ninpoAutoText,
    OUGI_INFO,
    modsFor,
    SHOW_KIND,
    SEEN_ALL,
    boxPieces,
    seenBy,
    showPiece,
    syncShown
  };
})();
