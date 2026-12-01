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
      if (force || (stamp && stamp !== (cache && cache.at))) {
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

  return {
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
    find
  };
})();
