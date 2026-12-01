/* ---------- 시노비가미 DB (12-01 망령 「인법 배경목록 같은건 DB로 · 저장 공간은 시노비 쪽으로 따로」) ----------
   인법 · 배경 · 개조/요마무기 · 유파 · 변조 목록. 자료는 저장소에 두지 않는다 — 공유 DB(제작기 문서 표의 kind 'sgdb')에만 있고,
   GM 이 자기 시트 사본(JSON · CSV)에서 「가져오기」로 넣는다. 받은 것은 이 브라우저의 IndexedDB 'shinobi' 에 사본으로 둔다(localStorage 안 씀).
   문서 꼴: sgdb/meta {v, at, n:{ninpo:6,…}} · sgdb/<목록>_<번호> {rows:[…]} (한 장 120줄)
   특기표 · 판정 목표값 계산(dist · target)도 여기 — 시트와 웹툴 플롯 화면이 같이 쓴다. */
'use strict';
window.NT_SG_DB = (() => {
  const KIND = 'sgdb';
  const PAGE = 120;
  const LISTS = ['ninpo', 'bg', 'mod', 'school', 'hencho'];
  const FIELDS = ['기술', '체술', '인술', '모술', '전술', '요술'];
  /* 특기표 — 줄 = 2~12, 칸 = 분야 순서 */
  const SKILLS = [
    ['기계조작', '기승술', '생존술', '의술', '병량술', '이형화'],
    ['불의 술', '포술', '잠복술', '독술', '조련술', '소환술'],
    ['물의 술', '수리검술', '도주술', '함정술', '야전술', '사령술'],
    ['침술', '손놀림', '도청술', '조사술', '지형활용', '결계술'],
    ['격납술', '신체조작', '복화술', '사기술', '의기', '봉인술'],
    ['의상술', '보법', '은신술', '대인술', '용병술', '언령술'],
    ['포승술', '주법', '변장술', '예능', '기억술', '환술'],
    ['등반술', '비행술', '조향술', '미인계', '견적술', '동술'],
    ['고문술', '격투술', '분신술', '꼭두각시술', '암호술', '천리안'],
    ['장치파괴술', '검술', '은폐술', '선동술', '전달술', '빙의술'],
    ['굴착술', '괴력', '제6감', '경제력', '인맥', '저주술']
  ];
  const POS = {};
  SKILLS.forEach((row, r) => row.forEach((name, c) => (POS[name] = [r, c])));
  /* 12-01 망령 「변조도 제대로 DB 등록해서 자동화 할 수 있게 · 아이콘이랑 같이」: 변조표 · 전국변조표 열둘.
     auto = 웹툴 자동화가 읽는 값, cure = 회복 판정 특기, when = 회복 판정을 하는 때(cycle 사이클 끝 · scene 장면 끝에 그냥 풀림), stack = 겹쳐 걸림.
     여기 글은 한 줄 요약 — 룰 원문은 GM 이 넣은 공유 DB 쪽에 있다 */
  const HENCHO_SEED = [
    { n: '고장', icon: '🔧', table: '변조표', no: 1, auto: 'tool_lock', cure: '기계조작', when: 'cycle', stack: false, fx: '닌자도구를 쓸 수 없다.' },
    {
      n: '마비',
      icon: '⚡',
      table: '변조표',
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
      table: '변조표',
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
      table: '변조표',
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
      table: '변조표',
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
      table: '변조표',
      no: 6,
      auto: 'ninpo_lock',
      cure: '저주술',
      when: 'cycle',
      stack: true,
      fx: '인법 하나를 무작위로 못 쓴다.'
    },
    {
      n: '최면',
      icon: '🌀',
      table: '전국변조표',
      no: 1,
      auto: 'battle_toll',
      cure: '의기',
      when: 'cycle',
      stack: false,
      fx: '전투 시작에 생명력 1 을 내지 않으면 탈락.'
    },
    {
      n: '불덩어리',
      icon: '🔥',
      table: '전국변조표',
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
      table: '전국변조표',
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
      table: '전국변조표',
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
      table: '전국변조표',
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
      table: '전국변조표',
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
  const HENCHO_TABLES = ['변조표', '전국변조표'];
  const DB = { ninpo: [], bg: [], mod: [], school: [], hencho: HENCHO_SEED.slice(), at: '', ready: false, loading: null };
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

  function take(src) {
    for (const k of LISTS) if (Array.isArray(src[k]) && (src[k].length || k !== 'hencho')) DB[k] = src[k];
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

  /* ----- 가져오기: 감우가 만든 JSON(sgdb.json) 또는 시트의 「…데이터모음」 CSV ----- */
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
  /* CSV 머리글 → 목록 칸 이름. 머리글에 이 낱말이 있으면 그 목록으로 읽는다 */
  const CSV_MAP = {
    ninpo: {
      key: '인법명',
      cols: {
        인법명: 'n',
        타입: 'type',
        룰북: 'book',
        간격: 'range',
        코스트: 'cost',
        상위유파: 'school',
        하위유파: 'sub',
        지정특기: 'skill',
        효과: 'fx',
        플레이버: 'flavor',
        기타사항: 'etc',
        원문: 'orig',
        '계급제한 유무': 'rank',
        '퇴마편 유무': 'toma',
        별칭: 'alias',
        습득제한: 'limit'
      }
    },
    bg: {
      key: '배경명',
      cols: { 배경명: 'n', 타입: 'type', 룰북: 'book', 공적점: 'pt', 원문: 'orig', 습득제한: 'limit', 효과: 'fx', 플레이버: 'flavor', 별칭: 'alias' }
    },
    mod: {
      key: '공적점or습득제한',
      cols: { 이름: 'n', 타입: 'type', 룰북: 'book', 공적점or습득제한: 'limit', 효과: 'fx', 플레이버: 'flavor', 원문: 'orig' }
    }
  };
  function fromCsv(text) {
    const rows = parseCsv(text);
    const head = (rows[0] || []).map(x => x.trim());
    const name = Object.keys(CSV_MAP).find(k => head.includes(CSV_MAP[k].key));
    if (!name) throw new Error('머리글을 못 알아봤어요 (인법명 · 배경명 · 공적점or습득제한 칸이 있어야 해요)');
    const cols = CSV_MAP[name].cols;
    const idx = {};
    head.forEach((h, i) => {
      if (cols[h] && idx[cols[h]] == null) idx[cols[h]] = i;
    });
    const out = rows
      .slice(1)
      .map(r => {
        const o = {};
        for (const k in idx) o[k] = (r[idx[k]] || '').trim();
        return o;
      })
      .filter(o => o.n && o.type);
    return { [name]: out };
  }
  /* 파일 글 → {ninpo?, bg?, mod?, school?, hencho?} */
  function readImport(text) {
    const t = text.trim();
    if (t.startsWith('{')) {
      const j = JSON.parse(t);
      const out = {};
      for (const k of LISTS) if (Array.isArray(j[k])) out[k] = j[k];
      return out;
    }
    return fromCsv(t);
  }
  async function importText(text, onStep) {
    const got = readImport(text);
    const names = Object.keys(got);
    if (!names.length) throw new Error('넣을 목록이 없어요');
    for (const k of names) {
      if (onStep) onStep(k, got[k].length);
      await saveList(k, got[k]);
    }
    await stamp();
    return names.map(k => [k, got[k].length]);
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
  const RANK_NEED = { '중닌 이상': 3, '중닌두 이상': 4, '상닌 이상': 5, '상닌두 이상': 6, '두령 이상': 7 };
  /* 하위유파 칸의 값 가운데 「그 유파면 누구나」인 것 · 유파 표와 이름이 다르게 적힌 것 */
  const SUB_ANY = ['-', '상위', '비전'];
  const SUB_KEY = { 쟈코카이병원: '쟈코카이' };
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
      const key = x.school === '고류유파' ? '고류' : tight(x.school);
      if (!mine.includes(key)) out.push(x.school + ' 인법');
    }
    if (x.sub && !SUB_ANY.includes(x.sub) && !mine.includes(SUB_KEY[x.sub] || tight(x.sub))) out.push(x.sub + ' 전용');
    const need = RANK_NEED[x.rank];
    if (need != null && RANK_ORDER.indexOf(sheet.rank) < need) out.push(x.rank);
    return out;
  }
  /* 12-01 망령 「중닌 특기 6 인법 접공+4개 오의 1개 · 중닌두가 공적점 10점에 인법 하나 추가 · 상닌이 공적점 20에 특기 7에 인법 접공+6개에 오의 2개」
     12-01 망령 「배경 갯수제한은 캐매시, 각 세션마다 장단점 각 1개까지 습득가능, 중닌은 최대 각 2개 보유, 계급 오를때마다 최대치 하나 추가」 — bg = 장점 · 단점 각각의 최대(upTo: 그 이하면 됨).
     12-01 망령이 준 계급표(쿠사 1/4/없음 … 두령 8/8/3 · 공적점 10/20/50/100 소비). 인법 수는 접근전공격을 뺀 수. 배경 한도는 중급닌자 2 부터 계급마다 +1 (그 아래 계급은 따지지 않는다) */
  const RANK_LIMIT = {
    쿠사: { skills: 4, ninpo: 1, ougi: 0, merit: 0 },
    하급닌자: { skills: 5, ninpo: 2, ougi: 0, merit: 0 },
    '하급닌자 지휘관': { skills: 5, ninpo: 3, ougi: 0, merit: 0 },
    중급닌자: { skills: 6, ninpo: 4, ougi: 1, merit: 0, bg: 2 },
    '중급닌자 지휘관': { skills: 6, ninpo: 5, ougi: 1, merit: 10, bg: 3 },
    상급닌자: { skills: 7, ninpo: 6, ougi: 2, merit: 20, bg: 4 },
    '상급닌자 지휘관': { skills: 7, ninpo: 7, ougi: 2, merit: 50, bg: 5 },
    두령: { skills: 8, ninpo: 8, ougi: 3, merit: 100, bg: 6 }
  };
  const FREE_NINPO = '접근전공격';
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
        { label: '배경 단점', have: (sheet.bg || []).filter(b => b.type === '단점').length, max: limit.bg, upTo: true }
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
    ['불사신', '1D6 − 이 오의를 쓴 횟수만큼 생명력(또는 변조) 회복'],
    ['절대방어', '생명력 감소를 4점까지 줄인다'],
    ['완전성공', '판정을 굴리지 않고 성공(달성치 10)'],
    ['판정방해', '누군가 굴린 판정 주사위 하나를 1로 바꾼다'],
    ['추가인법', '정해 둔 인법을 쓸 수 있게 된다']
  ];
  /* 그 오의 효과에 붙일 수 있는 개조(강점 · 약점) — 개조 DB 의 습득제한 글에 효과 이름이 있거나 「모든 오의」, 「X 이외」면 X 만 빼고 */
  function modsFor(fx, type) {
    return DB.mod.filter(m => {
      if (m.type !== type) return false;
      const limit = String(m.limit || '');
      if (/이외/.test(limit)) return !limit.split('이외')[0].includes(fx);
      return !fx || limit.includes(fx) || /모든 오의/.test(limit);
    });
  }
  /* ----- 인법 자동화 (12-01 망령 「4판이나 포켓몬처럼 자동화 구문 넣어볼만한거 있으면 넣어봐」) -----
     웹툴 시노비 방이 인법을 쓸 때 읽는 값: {dmg:[{kind,n}], hencho:[이름], evadeMod, hitMod}.
     시트 인법 줄의 「자동화 구문」이 있으면 그것을, 없으면 효과 글을 읽는다(조건이 붙은 문장은 건너뛴다).
     구문: 접근전2 · 사격전1 · 집단전1 · 변조:마비 · 회피-2 · 명중+1  (띄어쓰기나 쉼표로 여럿)
     12-01 망령 「범위계가 아닌 인법은 한 명만 · 스페셜치도 정할 수 있게」: 범위(상대를 원하는 만큼) · 범위2(2명까지) — 없으면 상대는 한 명.
     스페셜11(이 인법 판정의 스페셜치를 11 로) · 스페셜-1(스페셜치를 1 줄임) */
  const AUTO_TOKEN = [
    [/^(접근전|사격전|집단전)(\d)$/, (a, m) => a.dmg.push({ kind: m[1], n: +m[2] })],
    [/^변조[:：](.+)$/, (a, m) => a.hencho.push(m[1])],
    [/^회피([+-]\d)$/, (a, m) => (a.evadeMod += +m[1])],
    [/^명중([+-]\d)$/, (a, m) => (a.hitMod += +m[1])],
    [/^범위(\d*)$/, (a, m) => (a.many = +m[1] || 99)],
    [/^스페셜(\d\d?)$/, (a, m) => (a.special = +m[1])],
    [/^스페셜([+-]\d)$/, (a, m) => (a.specialMod += +m[1])]
  ];
  const AUTO_READ = [
    [/(접근전|사격전|집단전)\s*대미지를?\s*(\d)점/g, m => m[1] + m[2]],
    [/변조 「(.+?)」/g, m => '변조:' + m[1]],
    [/회피판정에는?[^.]{0,20}?(-\d)의 수정/g, m => '회피' + m[1]],
    [/명중판정에[^.]{0,10}?(\+\d)의 수정/g, m => '명중' + m[1]],
    [/^.*?(?:원하는 만큼|전원).*$/g, () => '범위'],
    [/(\d)명까지|캐릭터 (\d)명을 대상/g, m => (+(m[1] || m[2]) > 1 ? '범위' + (m[1] || m[2]) : '')],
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
    [/^특별히 없음$/, () => true],
    [/인법 【(.+?)】[를을] 습득/, (m, sheet) => (sheet.ninpo || []).some(n => n.n === m[1])],
    [/성별이 여성/, (m, sheet) => /여/.test(sheet.sex || '')],
    [/특기분야를 「(.+?)」/, (m, sheet) => sheet.field === m[1]],
    [
      /「(기술|체술|인술|모술|전술|요술)」 ?(?:특기 하나|중 무언가 하나)/,
      (m, sheet) => fieldSkills(m[1]).some(k => (sheet.skills || []).includes(k))
    ],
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
    return String(d.cond || '특별히 없음')
      .replace(/,\s*혹은/g, ' 혹은')
      .split(/,\s*/)
      .map(text => ({ text: text.trim(), ok: condPart(text.trim(), sheet) }));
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
    load,
    saveList,
    stamp,
    importText,
    readImport,
    dist,
    target,
    fieldGaps,
    find,
    schoolOf,
    ninpoBlocks,
    schoolChecks,
    rankChecks,
    ninpoAuto,
    ninpoAutoText,
    OUGI_INFO,
    modsFor
  };
})();
