/* ---------- 관계도 탭 ----------
   노드 = ents (인물 · 조직 …, gx · gy 가 자리). 선 = rels {a, b, label, kind(ally|rival|neutral|''), two(양방향)}.
   GM: 노드 끌어 옮기기 · 빈 곳 더블클릭 = 새 인물 · 「선 잇기」 모드에서 노드 둘 차례로 → 관계 추가 · 선 클릭 = 고치기.
   필터: 종류 · 태그 · 편. 보이는 것만(공개) 그린다. 자리가 없는 노드는 원형으로 펼친다. */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, $$, esc, cssu } = window.NT;
  const U = { zoom: 1, px: 0, py: 0, mode: 'move', from: '', sel: '', tag: '', type: '', team: '', hl: '' };
  const RK = [
    ['', '보통', '#9aa0a6'],
    ['ally', '우호 · 협력', '#3ddc84'],
    ['rival', '적대 · 긴장', '#ff4d5e'],
    ['love', '애정 · 유대', '#ff7fa3'],
    ['secret', '비밀 · 의혹', '#c58bff']
  ];
  const rk = k => RK.find(x => x[0] === (k || '')) || RK[0];
  /* 10-26 망령: 진짜 PL 은 서버가 걸러 준 것(pub + 자기 pl:좌석)을 그대로 본다. GM 의 「PL 공개」 미리보기만 pub 으로 거른다 */
  const plView = () => N().gm() && U.view === 'pl';
  /* 10-30 망령 「관계도도 시트 옆에 넣고 수정해서 웹툴과 서로 공유」: PC · NPC 시트도 관계도 노드 (자리 gx · gy 는 그 시트 문서에 둔다).
    관계(rels)의 a · b 는 항목 id 또는 시트 id. 웹툴 관계도와는 웹툴 쪽(notes_link 「관계도 연동」)이 주고받는다 */
  const SK = ['pc', 'npc'];
  /* 10-30 망령 「PC · 객원 · NPC 로 거르기」: 시트 노드의 종류 = 시트 분류(js/cls.js). 항목 노드는 「항목」. 거르기 단추는 보드 · 선도 같이 쓴다 */
  const CL = window.NT_CLS
    ? null
    : {
        of: (k, p) => (k === 'ents' ? 'ent' : k === 'npc' ? 'npc' : 'pc'),
        name: c => ({ pc: 'PC', guest: '객원', pvp: 'PVP', npc: 'NPC' })[c] || '항목',
        color: c => ({ pc: '#d22a2a', guest: '#d9891c', pvp: '#8a5cd6', npc: '#2f6fd0' })[c] || '#8e8e8e',
        shown: () => true,
        chips: () => '',
        bindChips: () => {}
      };
  const C = () => window.NT_CLS || CL;
  /* 11-05 망령 「새 트레이너는 안 뜨게」: 이름을 아직 안 지은 빈 시트(「새 트레이너」)는 관계도에 그리지 않는다 — 시트는 그대로 */
  const blankName = n => /^\s*새 트레이너\s*\d*\s*$/.test(String(n || ''));
  /* 11-22 망령 「객원이랑 PC 들은 다 캠퍼스 소속이고 학생회도 캠퍼스 소속인데」 → 「둘 다로」: 시트 소속 = 시트 문서의 teams(그 시트 「소속」 칸)가 있으면 그것, 없으면 캠페인 설정 「분류별 기본 소속」(campInfo.data.defTeams[pc · guest · npc]) */
  const defTeams = () => ((N().ST.campInfo || {}).data || {}).defTeams || {};
  const sheetTeams = (p, c) => {
    const own = (p && Array.isArray(p.teams) ? p.teams : []).map(x => String(x || '').trim()).filter(Boolean);
    if (own.length) return own;
    const d = String(defTeams()[c] || '').trim();
    return d
      ? d
          .split(/[,，]/)
          .map(x => x.trim())
          .filter(Boolean)
      : [];
  };
  function sheetNodes() {
    const MK = window.NT_MAKER;
    return SK.flatMap(k =>
      N()
        .list(k)
        .filter(p => {
          const t = MK && MK.trainer && MK.trainer(p.id);
          return !blankName((t && t.name) || p.name);
        })
        .map(p => {
          const t = MK && MK.trainer && MK.trainer(p.id);
          const c = C().of(k, p);
          return {
            id: p.id,
            _k: k,
            _cls: c,
            title: (t && t.name) || p.name || '?',
            type: C().name(c),
            sub: [p.player, p.sub].filter(Boolean).join(' · '),
            face: (t && t.image) || p.image || p.face || '',
            gx: p.gx,
            gy: p.gy,
            sx: p.sx,
            sy: p.sy,
            _vis: p._vis,
            tags: [],
            teams: sheetTeams(p, c),
            ownTeams: (p.teams || []).length > 0,
            color: C().color(c)
          };
        })
    );
  }
  const clsOfNode = e => e._cls || (C().of ? C().of('ents', e) : 'ent'); /* 11-19: 「인물」 항목은 NPC 로 (cls.js) */
  const clsCount = () => {
    const o = { pc: 0, guest: 0, pvp: 0, npc: 0, ent: 0 };
    const D = dupSheet();
    for (const e of N()
      .list('ents')
      .concat(sheetNodes().filter(x => !D.has(x.id))))
      if (!plView() || e._vis === 'pub') o[clsOfNode(e)] = (o[clsOfNode(e)] || 0) + 1;
    return o;
  };
  const isSheet = id => !N().doc('ents', id) && SK.some(k => N().doc(k, id));
  const kOf = id => (N().doc('ents', id) ? 'ents' : SK.find(k => N().doc(k, id)) || 'ents');
  const pn = id => {
    const e = N().data('ents', id);
    if (e) return Object.assign({ id, _k: 'ents', _vis: (N().doc('ents', id) || {}).vis }, e);
    return sheetNodes().find(x => x.id === id) || null;
  };
  const ttl = id => (pn(id) || {}).title || '?';
  const patchPos = (id, gx, gy) =>
    N().patch(kOf(id), id, d => {
      d.gx = Math.round(gx);
      d.gy = Math.round(gy);
    });
  const toSheet = id => {
    const k = kOf(id);
    N().go('pc');
    setTimeout(() => window.NT_PC && NT_PC.select && NT_PC.select(k, id), 0);
  };
  /* 11-14: 인물 항목이 제작기 트레이너(mk)로 이어 둔 시트는 같은 사람이라 보드에 한 번만 — 그 시트에 직접 걸린 실이 있으면 그대로 둔다 */
  /* 11-22: 예전엔 시트에 직접 걸린 실이 있으면 시트도 그려 같은 사람이 둘 나왔다 → 이어 둔 시트는 늘 숨기고, 시트에 걸린 실은 그 인물 항목으로 옮겨 그린다(rels) */
  /* 12-10 망령 「정리 눌렀는데 이 꼬라지는」: 제작기로 잇지 않은 NPC 시트(민간인 등)와 같은 이름의 인물 항목도 같은 사람 — 이름으로도 짝지어 시트를 숨긴다 */
  const dupMap = () => {
    const M = new Map();
    const ents = N().list('ents');
    for (const e of ents) if (e.mk && !M.has(e.mk)) M.set(e.mk, e.id);
    const byName = new Map();
    for (const e of ents) {
      const nm = String(e.title || '').trim();
      if (nm && (window.NT_ENTS ? NT_ENTS.ety(e) : e.type) === '인물' && !byName.has(nm)) byName.set(nm, e.id);
    }
    for (const k of SK)
      for (const x of N().list(k)) {
        const id = byName.get(String(x.name || '').trim());
        if (id && !M.has(x.id) && ![...M.values()].includes(id)) M.set(x.id, id);
      }
    return M;
  };
  const dupSheet = () => new Set(dupMap().keys());
  const nodes = () => {
    const D = dupSheet();
    return N()
      .list('ents')
      .concat(sheetNodes().filter(x => !D.has(x.id)))
      .filter(
        e =>
          (!plView() || e._vis === 'pub') &&
          C().shown('graph', clsOfNode(e)) &&
          (!U.type || e.type === U.type) &&
          (!U.tag || (e.tags || []).includes(U.tag)) &&
          (!U.team || (e.teams || []).includes(U.team))
      );
  };
  const rels = () => {
    const M = dupMap();
    return N()
      .list('rels')
      .filter(r => !plView() || r._vis === 'pub')
      .map(r => (M.has(r.a) || M.has(r.b) ? Object.assign({}, r, { a: M.get(r.a) || r.a, b: M.get(r.b) || r.b }) : r));
  };
  const W = 1600,
    H = 1000;
  /* 12-10 망령 「정리 눌렀는데 이 꼬라지는」: 보드 크기 = 기본 2200×1400 의 캠페인 boardK 배. 카드가 많아 다 안 들어가면 정리가 키워 저장한다(카드 자리는 W×H 비율이라 그대로 따라 늘어난다) */
  const BW0 = 2200,
    BH0 = 1400;
  let BW = BW0,
    BH = BH0;
  const boardK = () => Math.max(1, Math.min(3, +((N().ST.campInfo || {}).data || {}).boardK || 1));
  function setBoardK(k) {
    BW = Math.round(BW0 * k);
    BH = Math.round(BH0 * k);
  }
  /* 카드 n 장 · 무리 g 개가 겹치지 않고 들어가는 가장 작은 배수 (지금 배수보다 작게는 안 줄인다 — 거른 카드가 겹치지 않게) */
  function needBoardK(n, g, CW, CH, M) {
    for (const k of [1, 1.25, 1.5, 1.75, 2, 2.5, 3]) {
      const cols = Math.floor((BW0 * k - 2 * M + 10) / (CW + 10));
      const rows = Math.floor((BH0 * k - 2 * M + 14) / (CH + 14));
      if (k >= boardK() && cols * rows >= Math.ceil(n * 1.2) + g) return k;
    }
    return 3;
  }
  /* 11-03: 보드 실 종류 — 보통 · 우호 · 적대 · 애정 · 비밀 저마다 색 · 점선 (board.css .str.*) */ const BK = k =>
    k === 'rival' ? 'doubt' : k === 'secret' ? 'secret' : k === 'ally' ? 'ally' : k === 'love' ? 'love' : 'tie';
  let BOARD = null;
  /* 11-14 망령 「선도 갔다 왔더니 보드 지랄남」 · 「룰이나 학칙은 빼고, 지역은 원에 넣지 말고 원 바깥에서 인물들에게 뻗어 나가야」:
    ① 선도 자리는 sx · sy 에 따로 둔다(보드는 gx · gy). 선도에서 끌거나 「자동 배치」 해도 보드 자리는 그대로.
    ② 선도에 나오는 것 = 인물 · 조직 · 이벤트 · 기타 항목 + 시트. 세계관 · 설정 · 아이템은 빼되, 소속 인물이 있는 항목(지역 · 조직 문서)은 「허브」로 원 바깥에 놓고 인물에게 살을 뻗는다.
    ③ 자리를 정한 적 없는 노드는 그릴 때마다 계산한다(같은 편끼리 붙여 둥글게 · 저장하지 않음). 허브는 끌어 둔 자리가 없으면 소속 인물들 바깥쪽 */
  const patchPosS = (id, x, y) =>
    N().patch(kOf(id), id, d => {
      d.sx = Math.round(x);
      d.sy = Math.round(y);
    });
  /* 11-22 망령 「객원이랑 PC 는 캠퍼스 소속이고 학생회도 캠퍼스 소속인데 — 이 형태론 문제」: 원 하나 대신 「소속 무리」.
    허브 = 소속 인물이 있는 항목(지역 · 조직). 소속 = 인물 · 시트의 teams 에 허브 제목(또는 허브의 다른 이름)이 있는 것.
    허브 안의 허브: 허브의 소속(teams)이나 장소(at)에 다른 허브가 있으면 그 허브의 하위(학생회 → 미사그 캠퍼스). 없으면 소속 인물이 다른 허브의 진부분집합일 때 하위.
    사람은 자기가 속한 허브 중 가장 깊은 곳 무리에 서고, 다른 소속에도 점선이 간다. 무리는 허브를 가운데 두고 둘레에 사람 · 하위 무리를 돌려 놓는다.
    소속 없는 사람은 같은 PL · 분류끼리 작은 무리. 무리끼리는 실로 많이 이어진 쪽 가까이(나선으로 빈자리, 겹침 없음). 끌어 둔 자리(sx · sy)가 있으면 그대로 */
  function svgPrep(all) {
    const ety = e => (window.NT_ENTS ? NT_ENTS.ety(e) : e.type);
    const isEnt = e => !e._k || e._k === 'ents';
    const tr = x => String(x || '').trim();
    const isPerson = e => !isEnt(e) || ety(e) === '인물';
    const cand = all.filter(e => isEnt(e) && ety(e) !== '인물');
    const candT = new Set(cand.map(e => tr(e.title)).filter(Boolean));
    const keyS = h => new Set([tr(h.title)].concat((h.teams || []).map(tr).filter(t => t && !candT.has(t))).filter(Boolean));
    const people = all.filter(isPerson);
    const memOf = h => {
      const K = keyS(h);
      return people.filter(p => p.id !== h.id && (p.teams || []).some(t => K.has(tr(t))));
    };
    const HM = new Map();
    for (const h of cand) {
      const m = memOf(h);
      if (m.length) HM.set(h.id, m);
    }
    /* 하위 허브만 있고 사람이 없는 허브도 허브로 (캠퍼스 ← 학생회만 있는 경우) */
    /* 부모 = 그 허브를 자기 소속(teams)에 적은 허브(미사그 캠퍼스 teams 에 「학생회」 — 지금 노트가 쓰는 방향) · 또는 그 허브가 소속 · 장소로 적은 허브 */
    const parentRef = h => {
      const T = (h.teams || []).map(tr);
      const A = (h.at || []).map(String);
      const ht = tr(h.title);
      const P = cand.filter(p => p.id !== h.id && (p.teams || []).map(tr).includes(ht));
      return P.concat(cand.filter(p => p.id !== h.id && !P.includes(p) && (T.includes(tr(p.title)) || A.includes(String(p.id)))));
    };
    for (let k = 0; k < 3; k++)
      for (const h of [...HM.keys()].map(id => cand.find(e => e.id === id))) for (const p of parentRef(h)) if (!HM.has(p.id)) HM.set(p.id, []);
    const list = all.filter(e => !isEnt(e) || HM.has(e.id) || ['인물', '조직', '이벤트', '기타'].includes(ety(e)));
    const body = list.filter(e => !HM.has(e.id));
    const hubs = list.filter(e => HM.has(e.id));
    const byId = Object.fromEntries(list.map(e => [e.id, e]));
    const mset = {};
    for (const h of hubs) mset[h.id] = new Set(HM.get(h.id).map(m => m.id));
    /* 부모 허브 */
    const par = {};
    for (const h of hubs) {
      const ex = parentRef(h).filter(p => HM.has(p.id));
      if (ex.length) {
        par[h.id] = ex[0].id;
        continue;
      }
      const S = mset[h.id];
      if (!S.size) continue;
      let best = null;
      for (const q of hubs) {
        if (q.id === h.id) continue;
        const Q = mset[q.id];
        if (Q.size > S.size && [...S].every(x => Q.has(x)) && (!best || Q.size < mset[best].size)) best = q.id;
      }
      if (best) par[h.id] = best;
    }
    /* 고리 끊기 */
    for (const h of hubs) {
      const seen = new Set([h.id]);
      let x = par[h.id];
      while (x) {
        if (seen.has(x)) {
          delete par[h.id];
          break;
        }
        seen.add(x);
        x = par[x];
      }
    }
    const depth = id => {
      let d = 0,
        x = par[id];
      while (x && d < 20) {
        d++;
        x = par[x];
      }
      return d;
    };
    /* 하위 허브 사람은 부모 허브 사람이기도 하다 (점선은 가장 가까운 허브에만) */
    const prim = {};
    for (const e of body) {
      let best = null;
      for (const h of hubs) {
        if (!mset[h.id].has(e.id)) continue;
        if (!best || depth(h.id) > depth(best) || (depth(h.id) === depth(best) && mset[h.id].size < mset[best].size)) best = h.id;
      }
      if (best) prim[e.id] = best;
    }
    const MK = window.NT_MAKER;
    const keyOf = e => {
      if (!isEnt(e)) {
        const d = N().data(e._k, e.id) || {};
        const t = MK && MK.trainer && MK.trainer(e.id);
        const pl = String(d.player || (t && t.pl) || '').trim();
        return pl ? 'c:' + pl : 'd:' + clsOfNode(e);
      }
      return 'b:' + (e.type || '');
    };
    /* 무리 나무 */
    const CL = {};
    const mk = (id, hub) => CL[id] || (CL[id] = { id, hub, mem: [], kids: [] });
    for (const h of hubs) mk(h.id, h);
    for (const h of hubs) if (par[h.id]) mk(par[h.id]).kids.push(CL[h.id]);
    for (const e of body) {
      if (prim[e.id]) CL[prim[e.id]].mem.push(e);
      else mk('_' + keyOf(e), null).mem.push(e);
    }
    const tops = Object.values(CL).filter(c => !(c.hub && par[c.hub.id]));
    const MW = 128; /* 사람 한 칸 폭 (원 88 + 이름) */
    const size = c => {
      if (c._r != null) return c._r;
      c.kids.forEach(size);
      const items = c.mem.map(e => ({ e, w: MW, r: MW / 2 })).concat(c.kids.map(k => ({ k, w: 2 * k._r + 44, r: k._r })));
      c.items = items;
      if (!items.length) {
        c._ring = 0;
        return (c._r = c.hub ? 70 : 0);
      }
      const P = items.reduce((s2, x) => s2 + x.w, 0);
      const maxK = c.kids.reduce((m, k) => Math.max(m, k._r), 0);
      let ring = Math.max(c.hub ? 175 : items.length > 1 ? 95 : 0, P / (2 * Math.PI), c.kids.length ? maxK + (c.hub ? 120 : 60) : 0);
      if (!c.hub && items.length === 1) ring = 0;
      c._ring = ring;
      return (c._r = ring + items.reduce((m, x) => Math.max(m, x.r), 0));
    };
    tops.forEach(size);
    const place = (c, x, y) => {
      c.x = x;
      c.y = y;
      if (c.hub) {
        c.hub._ax = Math.round(x);
        c.hub._ay = Math.round(y);
      }
      const its = c.items || [];
      if (!its.length) return;
      if (c._ring === 0) {
        const it = its[0];
        if (it.e) {
          it.e._ax = Math.round(x);
          it.e._ay = Math.round(y);
        } else place(it.k, x, y);
        return;
      }
      const P = its.reduce((s2, q) => s2 + q.w, 0);
      let a = -Math.PI / 2;
      for (const it of its) {
        const da = (it.w / P) * Math.PI * 2;
        const m = a + da / 2;
        const px = x + Math.cos(m) * c._ring * 1.18,
          py = y + Math.sin(m) * c._ring;
        if (it.e) {
          it.e._ax = Math.round(px);
          it.e._ay = Math.round(py);
        } else place(it.k, px, py);
        a += da;
      }
    };
    /* 무리끼리 실 무게 */
    const topOf = {};
    const mark = (c, t) => {
      c.mem.forEach(e => (topOf[e.id] = t));
      if (c.hub) topOf[c.hub.id] = t;
      c.kids.forEach(k => mark(k, t));
    };
    tops.forEach(t => mark(t, t.id));
    const W2 = {};
    for (const r of rels()) {
      const a = topOf[r.a],
        b = topOf[r.b];
      if (a && b && a !== b) {
        const k = a < b ? a + '|' + b : b + '|' + a;
        W2[k] = (W2[k] || 0) + 1;
      }
    }
    const wOf = (a, b) => W2[a < b ? a + '|' + b : b + '|' + a] || 0;
    const ord = tops.slice().sort((a, b) => b._r - a._r || String(a.id).localeCompare(String(b.id)));
    const placed = [];
    for (const c of ord) {
      let ax = 0,
        ay = 0;
      const lk = placed.map(o => ({ o, w: wOf(o.id, c.id) })).filter(z => z.w > 0);
      if (lk.length) {
        const sw = lk.reduce((s2, z) => s2 + z.w, 0);
        ax = lk.reduce((s2, z) => s2 + z.o.x * z.w, 0) / sw;
        ay = lk.reduce((s2, z) => s2 + z.o.y * z.w, 0) / sw;
      }
      let pos = null;
      const R0 = Math.max(c._r, 40);
      for (let rr = 0; !pos && rr < 20000; rr += 20) {
        const n = rr ? Math.max(10, Math.round(rr / 12)) : 1;
        for (let t = 0; t < n; t++) {
          const an = (t / n) * Math.PI * 2 + rr * 0.01;
          const x = ax + Math.cos(an) * rr * 1.35,
            y = ay + Math.sin(an) * rr;
          if (placed.every(o => Math.hypot((o.x - x) / 1.18, o.y - y) >= o.R + R0 + 70)) {
            pos = { x, y };
            break;
          }
        }
      }
      c.x = pos.x;
      c.y = pos.y;
      c.R = R0;
      placed.push(c);
    }
    /* 전체를 가운데로 */
    if (placed.length) {
      const x0 = Math.min(...placed.map(c => c.x - c.R * 1.18)),
        x1 = Math.max(...placed.map(c => c.x + c.R * 1.18)),
        y0 = Math.min(...placed.map(c => c.y - c.R)),
        y1 = Math.max(...placed.map(c => c.y + c.R));
      const ox = W / 2 - (x0 + x1) / 2,
        oy = H / 2 - (y0 + y1) / 2;
      for (const c of placed) place(c, c.x + ox, c.y + oy);
    }
    for (const e of list) {
      e.gx = e.sx != null ? e.sx : e._ax != null ? e._ax : W / 2;
      e.gy = e.sy != null ? e.sy : e._ay != null ? e._ay : H / 2;
    }
    const SP = [];
    for (const h of hubs) {
      for (const m of HM.get(h.id)) {
        if (!byId[m.id]) continue;
        /* 하위 허브에 이미 이어진 사람은 부모 허브 점선을 생략 */ let x = prim[m.id],
          skip = false;
        while (x && x !== h.id) {
          x = par[x];
          if (x === h.id) skip = true;
        }
        if (!skip) SP.push({ a: h.id, b: m.id });
      }
      if (par[h.id]) SP.push({ a: par[h.id], b: h.id, nest: 1 });
    }
    const xs = list.map(e => e.gx),
      ys = list.map(e => e.gy);
    const vb = list.length ? [Math.min(0, Math.min(...xs) - 130), Math.min(0, Math.min(...ys) - 110), 0, 0] : [0, 0, W, H];
    if (list.length) {
      vb[2] = Math.max(W, Math.max(...xs) + 130) - vb[0];
      vb[3] = Math.max(H, Math.max(...ys) + 130) - vb[1];
    }
    return { list, HM, SP, vb, par };
  }
  function render(el) {
    if (U.gview !== 'svg') return renderBoard(el);
    const G = N().gm();
    const all = N().list('ents');
    const SV = svgPrep(nodes());
    const list = SV.list,
      SP = SV.SP,
      HM = SV.HM;
    const ids = new Set(list.map(e => e.id));
    const rs = rels().filter(r => ids.has(r.a) && ids.has(r.b));
    const tags = [...new Set(all.flatMap(e => e.tags || []))].sort((a, b) => a.localeCompare(b, 'ko')),
      teams = [...new Set(all.flatMap(e => e.teams || []))].sort((a, b) => a.localeCompare(b, 'ko'));
    const types = window.NT_ENTS ? NT_ENTS.TYPES : [];
    const byId = Object.fromEntries(list.map(e => [e.id, e]));
    const sel = U.sel ? N().data('rels', U.sel) : null;
    const nAll = N()
        .list('ents')
        .filter(e => ['인물', '조직'].includes(e.type) || true).length,
      nPub = N()
        .list('ents')
        .filter(e => e._vis === 'pub').length,
      rPub = N()
        .list('rels')
        .filter(r => r._vis === 'pub').length,
      rAll = N().list('rels').length;
    el.innerHTML = `<div class="toolbar"><h2>관계도</h2><div class="seg"><button data-gview="board" class="${U.gview !== 'svg' ? 'on' : ''}">보드</button><button data-gview="svg" class="${U.gview === 'svg' ? 'on' : ''}">선도</button></div>${G ? `<div class="seg"><button data-gv="gm" class="${U.view !== 'pl' ? 'on' : ''}" title="GM 참고용 — 비공개 인물 · 관계까지 (점선)">🔒 GM 전체 ${nAll}·${rAll}</button><button data-gv="pl" class="${U.view === 'pl' ? 'on' : ''}" title="PL 에게 보이는 그대로 — 오레마스가 가져가는 것도 이것">👥 PL 공개 ${nPub}·${rPub}</button></div>` : ''}
   ${C().chips('graph', clsCount())}<select id="grType"><option value="">모든 종류</option>${types.map(([t]) => `<option ${U.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
   ${tags.length ? `<select id="grTag"><option value="">모든 태그</option>${tags.map(t => `<option ${U.tag === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}
   ${teams.length ? `<select id="grTeam"><option value="">모든 편</option>${teams.map(t => `<option ${U.team === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}
   ${G ? `<div class="seg"><button data-gm="move" class="${U.mode === 'move' ? 'on' : ''}">끌기</button><button data-gm="link" class="${U.mode === 'link' ? 'on' : ''}">선 잇기${U.from ? ' · 두 번째 고르기' : ''}</button></div><button class="btn xs" data-g="newnode">＋ 인물</button><button class="btn xs ghost" data-g="auto">자동 배치</button><button class="btn xs ghost" data-g="defteam" title="소속 칸이 빈 시트를 분류(PC · 객원 · NPC)마다 어느 소속으로 볼지">기본 소속</button>` : ''}
   <span class="sp"></span>${N().bulkBtns('rels', null, '관계선')}<span class="note">${list.length}명 · ${rs.length}선 · 휠 확대${G && U.view === 'pl' ? ' · <b style="color:var(--yel)">PL 이 보는 그대로</b>' : ''}</span><div class="legend">${RK.map(([k, l, c]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')}</div></div>
   <div class="split"><div class="graphwrap" id="grWrap"><svg id="grSvg" viewBox="${SV.vb.join(' ')}" style="transform:translate(${U.px}px,${U.py}px) scale(${U.zoom})">
    <defs>${RK.map(([k, , c]) => `<marker id="ar_${k || 'n'}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5 0 10z" fill="${c}"/></marker>`).join('')}</defs>
    ${SP.map(sp => {
      const a = byId[sp.a],
        b = byId[sp.b];
      if (!a || !b) return '';
      const c = a.color || NT_ENTS.tc(NT_ENTS.ety(a))[2];
      const on = !U.hl || U.hl === a.id || U.hl === b.id;
      return `<line class="spoke ${on ? '' : 'dimd'}" x1="${a.gx}" y1="${a.gy}" x2="${b.gx}" y2="${b.gy}" stroke="${c}" stroke-width="${U.hl && on ? 3 : 1.6}" stroke-dasharray="3 7" opacity="${U.hl && on ? 0.95 : 0.55}"/>`;
    }).join('')}
    ${rs
      .map(r => {
        const a = byId[r.a],
          b = byId[r.b];
        const k = rk(r.kind);
        const dx = b.gx - a.gx,
          dy = b.gy - a.gy,
          L = Math.hypot(dx, dy) || 1,
          ux = dx / L,
          uy = dy / L;
        const x1 = a.gx + ux * 46,
          y1 = a.gy + uy * 46,
          x2 = b.gx - ux * 46,
          y2 = b.gy - uy * 46;
        const mx = (x1 + x2) / 2,
          my = (y1 + y2) / 2;
        const hl = U.hl && (r.a === U.hl || r.b === U.hl);
        return `<g class="rel ${r.id === U.sel ? 'on' : ''} ${U.hl && !hl ? 'dimd' : ''}" data-rel="${esc(r.id)}"><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${k[2]}" stroke-width="${hl ? 5 : 3}" marker-end="url(#ar_${k[0] || 'n'})" ${r.two ? `marker-start="url(#ar_${k[0] || 'n'})"` : ''} ${r.kind === 'secret' || r._vis !== 'pub' ? 'stroke-dasharray="10 8"' : ''} opacity="${r._vis !== 'pub' ? 0.75 : 1}"/><line class="hit" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>${r._vis !== 'pub' ? `<text x="${mx}" y="${my + 16}" text-anchor="middle" class="lock">🔒</text>` : ''}${r.label ? `<text x="${mx}" y="${my - 8}" text-anchor="middle" transform="rotate(${((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360 > 90 && ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360 < 270 ? (Math.atan2(dy, dx) * 180) / Math.PI + 180 : (Math.atan2(dy, dx) * 180) / Math.PI} ${mx} ${my})">${esc(r.label)}</text>` : ''}</g>`;
      })
      .join('')}
    ${list
      .map(e => {
        const hub = HM.has(e.id);
        const t = NT_ENTS.tc(hub ? NT_ENTS.ety(e) : e.type);
        const c = e.color || t[2];
        const hl =
          !U.hl ||
          U.hl === e.id ||
          rs.some(r => (r.a === U.hl && r.b === e.id) || (r.b === U.hl && r.a === e.id)) ||
          SP.some(x => (x.a === U.hl && x.b === e.id) || (x.b === U.hl && x.a === e.id));
        const R0 = hub ? 58 : 44,
          im = e.face || (hub ? e.photo : '') || '';
        return `<g class="node ${hub ? 'hub' : ''} ${U.from === e.id ? 'from' : ''} ${hl ? '' : 'dimd'}" data-node="${esc(e.id)}" transform="translate(${e.gx} ${e.gy})">${hub ? `<rect x="${-R0}" y="${-R0 * 0.72}" width="${R0 * 2}" height="${R0 * 1.44}" rx="10" fill="#0b0b0d" stroke="${c}" stroke-width="4" ${e._vis !== 'pub' ? 'stroke-dasharray="6 5"' : ''}/>` : `<circle r="44" fill="#0b0b0d" stroke="${c}" stroke-width="${e._vis !== 'pub' ? 3 : 4}" ${e._vis !== 'pub' ? 'stroke-dasharray="6 5"' : ''}/>`}${im ? (hub ? `<clipPath id="cp_${esc(e.id)}"><rect x="${-R0 + 4}" y="${-R0 * 0.72 + 4}" width="${R0 * 2 - 8}" height="${R0 * 1.44 - 8}" rx="7"/></clipPath><image href="${esc(im)}" x="${-R0 + 4}" y="${-R0 * 0.72 + 4}" width="${R0 * 2 - 8}" height="${R0 * 1.44 - 8}" preserveAspectRatio="xMidYMid slice" clip-path="url(#cp_${esc(e.id)})"/>` : `<clipPath id="cp_${esc(e.id)}"><circle r="40"/></clipPath><image href="${esc(im)}" x="-40" y="-40" width="80" height="80" preserveAspectRatio="xMidYMid slice" clip-path="url(#cp_${esc(e.id)})"/>`) : `<text class="ini" y="8">${esc((e.title || '?')[0])}</text>`}${e._vis !== 'pub' ? `<text class="lock" x="${hub ? R0 - 8 : 30}" y="${hub ? -R0 * 0.72 + 4 : -30}">🔒</text>` : ''}<text class="nm" y="${hub ? R0 * 0.72 + 24 : 66}">${esc(e.title || '')}</text>${hub ? '' : ''}${e.sub ? `<text class="sb" y="${hub ? R0 * 0.72 + 42 : 84}">${esc(e.sub.length > 18 ? e.sub.slice(0, 17) + '…' : e.sub)}</text>` : ''}</g>`;
      })
      .join('')}
   </svg>${!list.length ? '<div class="empty" style="position:absolute;inset:40%">항목 탭에서 인물을 만들면 여기에 나와요.</div>' : ''}</div>
   <aside class="side" id="grSide">${sel ? relPanel(sel) : U.hl && pn(U.hl) ? nodePanel(pn(U.hl)) : `<div class="card dim small">인물을 누르면 그 사람의 관계만 밝게 보여요.${G ? ' 선을 누르면 고칠 수 있어요. 「선 잇기」에서 두 사람을 차례로 누르면 새 관계가 생겨요.' : ''}</div>`}</aside></div>`;
    bind(el, byId);
  }
  /* 11-22: 분류별 기본 소속 (GM) · 시트 소속 칸 (GM · 그 자리 PL) */
  function defTeamBox() {
    if (!N().gm()) return;
    const D = defTeams();
    const opts = [
      ...new Set(
        N()
          .list('ents')
          .filter(e => (window.NT_ENTS ? NT_ENTS.ety(e) : e.type) !== '인물')
          .map(e => String(e.title || '').trim())
          .concat(
            N()
              .list('ents')
              .flatMap(e => e.teams || [])
          )
          .filter(Boolean)
      )
    ].sort((a, b) => a.localeCompare(b, 'ko'));
    const m = N().openModal(
      `<div class="mhead"><h2>기본 소속</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><p class="small dim" style="margin:0 0 10px">시트의 「소속」 칸이 비어 있으면 분류마다 여기 적은 소속으로 봐요(선도 · 보드 무리). 여럿이면 쉼표. 시트에 소속을 적으면 그쪽이 먼저예요.</p><datalist id="dtOpts">${opts.map(o => `<option value="${esc(o)}">`).join('')}</datalist>${C()
        .L.map(
          ([c, n]) =>
            `<label class="lbl" style="display:block;margin-bottom:6px">${esc(n)}<input type="text" data-dt="${c}" list="dtOpts" value="${esc(D[c] || '')}" style="width:100%" placeholder="예: 미사그 캠퍼스"></label>`
        )
        .join('')}<div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn pri" id="dtOk">저장</button></div>`
    );
    $('#dtOk', m).onclick = async () => {
      const v = {};
      $$('[data-dt]', m).forEach(i => {
        const x = i.value.trim();
        if (x) v[i.dataset.dt] = x;
      });
      try {
        await N().campPatch({ defTeams: v });
        N().closeModal();
        N().toast('기본 소속을 저장했어요');
        N().render();
      } catch (e) {
        N().toast('저장 실패: ' + e.message);
      }
    };
  }
  async function sheetTeamEdit(id) {
    const k = kOf(id);
    if (!N().canEdit(k, id)) return;
    const d = N().data(k, id) || {};
    const v = await N().promptBox('소속 (쉼표로 여럿 · 비우면 분류 기본)', (d.teams || []).join(', '), '예: 미사그 캠퍼스, 학생회');
    if (v == null) return;
    const L = String(v)
      .split(/[,，]/)
      .map(x => x.trim())
      .filter(Boolean);
    await N().patch(k, id, x => {
      if (L.length) x.teams = L;
      else delete x.teams;
    });
    N().render();
  }
  function nodePanel(e) {
    const rs = rels().filter(r => r.a === e.id || r.b === e.id);
    const sh = e._k && e._k !== 'ents';
    const tl = (e.teams || []).join(' · ');
    const teamRow = sh
      ? `<div class="small" style="margin-top:6px">소속 <b>${esc(tl || '없음')}</b>${tl && !e.ownTeams ? ' <span class="dim">(분류 기본)</span>' : ''}${N().canEdit(e._k, e.id) ? ` <button class="linkbtn small" data-g="sheetteam" data-id="${esc(e.id)}">✎ 소속</button>` : ''}</div>`
      : '';
    return `<div class="card"><div class="row"><h3>${esc(e.title)}</h3>${N().visBadge(e._vis, e._k || 'ents', e.id)}<span class="sp"></span>${e._k && e._k !== 'ents' ? `<button class="btn xs" data-g="tosheet" data-id="${esc(e.id)}">📋 시트 보기</button>` : `<button class="btn xs" data-g="toent" data-id="${esc(e.id)}">항목 보기</button>${N().gm() ? `<button class="btn xs" data-g="editent" data-id="${esc(e.id)}">✎ 고치기</button><button class="btn xs ghost danger" data-g="delent" data-id="${esc(e.id)}">🗑 지우기</button>` : ''}`}<button class="btn xs ghost" data-g="unhl">닫기</button></div>${e.sub ? `<div class="dim small">${esc(e.sub)}</div>` : ''}${teamRow}
  <ul class="lnk" style="margin-top:8px">${
    rs
      .map(r => {
        const oid = r.a === e.id ? r.b : r.a;
        const k = rk(r.kind);
        return `<li><i class="kdot" style="background:${k[2]}"></i><button class="linkbtn" data-g="hl" data-id="${esc(oid)}">${esc(ttl(oid))}</button> <span class="small dim">${r.a === e.id ? '→' : '←'} ${esc(r.label || '')}</span>${r._vis !== 'pub' ? ' 🔒' : ''}${N().gm() ? ` <button class="linkbtn small" data-g="editrel" data-id="${esc(r.id)}">고치기</button>` : ''}</li>`;
      })
      .join('') || '<li class="dim small">관계가 없어요</li>'
  }</ul>${N().gm() && rs.length ? `<div class="row" style="gap:4px;margin-top:8px"><button class="btn xs ghost" data-g="relsall" data-id="${esc(e.id)}" data-v="pub">이 사람 관계 모두 공개</button><button class="btn xs ghost" data-g="relsall" data-id="${esc(e.id)}" data-v="gm">모두 비공개</button></div>` : ''}</div>`;
  }
  function relPanel(r) {
    const a = pn(r.a),
      b = pn(r.b);
    const k = rk(r.kind);
    return `<div class="card"><div class="row"><h3>관계</h3><span class="sp"></span>${N().gm() ? `<button class="btn xs ${r._vis === 'pub' ? '' : 'ghost'}" data-g="visrel" data-id="${esc(r.id)}">${r._vis === 'pub' ? '👁 공개' : '🔒 비공개'}</button><button class="btn xs" data-g="editrel" data-id="${esc(r.id)}">고치기</button>` : ''}<button class="btn xs ghost" data-g="unsel">닫기</button></div>
  <div class="relline"><b>${esc(a ? a.title : '?')}</b> <span style="color:${k[2]}">${r.two ? '↔' : '→'}</span> <b>${esc(b ? b.title : '?')}</b></div><div><span class="chip static" style="border-color:${k[2]};color:${k[2]}">${k[1]}</span> ${esc(r.label || '')}</div>${r.note ? `<p class="pre small" style="margin-top:6px">${esc(r.note)}</p>` : ''}${N().visBadge(r._vis, 'rels', r.id)}</div>`;
  }
  function bind(el, byId) {
    const svg = $('#grSvg', el),
      wrap = $('#grWrap', el);
    if (!svg) return;
    const apply = () => (svg.style.transform = `translate(${U.px}px,${U.py}px) scale(${U.zoom})`);
    ['grType', 'grTag', 'grTeam'].forEach(id => {
      const s = $('#' + id, el);
      if (s)
        s.onchange = () => {
          U[id === 'grType' ? 'type' : id === 'grTag' ? 'tag' : 'team'] = s.value;
          N().render();
        };
    });
    C().bindChips(el, 'graph', () => N().render());
    $$('[data-gm]', el).forEach(
      b =>
        (b.onclick = () => {
          U.mode = b.dataset.gm;
          U.from = '';
          N().render();
        })
    );
    $$('[data-gv]', el).forEach(
      b =>
        (b.onclick = () => {
          U.view = b.dataset.gv;
          U.sel = '';
          N().render();
        })
    );
    $$('[data-gview]', el).forEach(
      b =>
        (b.onclick = () => {
          U.gview = b.dataset.gview;
          N().render();
        })
    );
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-g]');
      if (!b) return;
      const k = b.dataset.g,
        id = b.dataset.id;
      if (k === 'newnode') return newNode();
      if (k === 'auto') return autoLayout();
      if (k === 'defteam') return defTeamBox();
      if (k === 'sheetteam') return sheetTeamEdit(id);
      if (k === 'visent') {
        const d = N().doc('ents', id);
        if (d) N().put('ents', id, d.data, d.vis === 'pub' ? 'gm' : 'pub');
        return;
      }
      if (k === 'visrel') {
        const d = N().doc('rels', id);
        if (d) N().put('rels', id, d.data, d.vis === 'pub' ? 'gm' : 'pub');
        return;
      }
      if (k === 'relsall') {
        const v = b.dataset.v;
        const rows = N()
          .list('rels')
          .filter(r => (r.a === id || r.b === id) && r._vis !== v)
          .map(r => ({ kind: 'rels', id: r.id, data: N().doc('rels', r.id).data, vis: v }));
        if (rows.length) N().putMany(rows);
        return;
      }
      if (k === 'toent') {
        N().go('ents');
        setTimeout(() => NT_ENTS.select(id), 0);
        return;
      }
      if (k === 'tosheet') return toSheet(id);
      if (k === 'editent') {
        NT_ENTS.edit(id);
        return;
      }
      if (k === 'delent') {
        delEnt(id);
        return;
      }
      if (k === 'unhl') {
        U.hl = '';
        N().render();
        return;
      }
      if (k === 'hl') {
        U.hl = id;
        U.sel = '';
        N().render();
        return;
      }
      if (k === 'unsel') {
        U.sel = '';
        N().render();
        return;
      }
      if (k === 'editrel') return editRel(id);
    });
    wrap.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        const r = wrap.getBoundingClientRect();
        const mx = e.clientX - r.left,
          my = e.clientY - r.top;
        const z0 = U.zoom,
          z = Math.max(0.3, Math.min(4, z0 * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
        U.px = mx - ((mx - U.px) * z) / z0;
        U.py = my - ((my - U.py) * z) / z0;
        U.zoom = z;
        apply();
      },
      { passive: false }
    );
    let pd = null;
    const toSvg = (x, y) => {
      const p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM().inverse());
      return { x: p.x, y: p.y };
    };
    /* 10-26 망령: 손가락 두 개 확대. 집는 동안은 한 손가락 끌기 · 노드 끌기를 멈춘다 */
    N().pinch(
      wrap,
      () => ({ zoom: U.zoom, px: U.px, py: U.py }),
      s => {
        U.zoom = s.zoom;
        U.px = s.px;
        U.py = s.py;
        apply();
      },
      [0.3, 4]
    );
    N().bindCtx(wrap, '.node', nd => nodeCtx(nd.dataset.node));
    wrap.addEventListener('pointerdown', e => {
      if (e.button !== 0 || wrap.dataset.pinching) return;
      const nd = e.target.closest('.node');
      pd = {
        x: e.clientX,
        y: e.clientY,
        px: U.px,
        py: U.py,
        node: nd && N().gm() && U.mode === 'move' ? nd : null,
        nodeAny: nd,
        downRel: e.target.closest('.rel'),
        moved: false,
        id: e.pointerId
      };
    });
    wrap.addEventListener('pointermove', e => {
      if (!pd) return;
      if (wrap.dataset.pinching) {
        if (pd.node && pd.moved)
          pd.node.setAttribute('transform', `translate(${(pn(pd.node.dataset.node) || {}).gx || 0} ${(pn(pd.node.dataset.node) || {}).gy || 0})`);
        pd = null;
        return;
      }
      const dx = e.clientX - pd.x,
        dy = e.clientY - pd.y;
      if (!pd.moved && Math.hypot(dx, dy) < 4) return;
      if (!pd.moved) {
        try {
          wrap.setPointerCapture(pd.id);
        } catch (x) {}
      }
      pd.moved = true;
      if (pd.node) {
        const p = toSvg(e.clientX, e.clientY);
        pd.node.setAttribute('transform', `translate(${p.x} ${p.y})`);
        pd.pt = p;
      } else {
        U.px = pd.px + dx;
        U.py = pd.py + dy;
        apply();
      }
    });
    const up = async e => {
      if (!pd) return;
      const p = pd;
      pd = null;
      try {
        wrap.releasePointerCapture(p.id);
      } catch (x) {}
      if (p.node && p.moved && p.pt) {
        await patchPosS(p.node.dataset.node, p.pt.x, p.pt.y);
        return;
      }
      if (p.moved) return;
      const nd = p.nodeAny;
      if (nd) {
        const id = nd.dataset.node;
        if (N().gm() && U.mode === 'link') {
          if (!U.from) {
            U.from = id;
            N().render();
            return;
          }
          if (U.from === id) {
            U.from = '';
            N().render();
            return;
          }
          const from = U.from;
          U.from = '';
          return newRel(from, id);
        }
        U.hl = U.hl === id ? '' : id;
        U.sel = '';
        N().render();
        return;
      }
      const rl = p.downRel;
      if (rl) {
        U.sel = rl.dataset.rel;
        U.hl = '';
        N().render();
        return;
      }
      if (U.hl || U.sel) {
        U.hl = '';
        U.sel = '';
        N().render();
      }
    };
    wrap.addEventListener('pointerup', up);
    wrap.addEventListener('pointercancel', () => {
      pd = null;
    });
    wrap.addEventListener('dblclick', e => {
      if (!N().gm() || e.target.closest('.node,.rel')) return;
      const p = toSvg(e.clientX, e.clientY);
      newNode(p, true);
    });
  }
  /* 항목(인물) 지우기 — 선도 · 보드 공용 */
  async function delEnt(id) {
    const e2 = N().data('ents', id) || {};
    const rs = N()
      .list('rels')
      .filter(r => r.a === id || r.b === id);
    if (
      !(await N().confirmBox(
        `「${e2.title || '?'}」 을(를) 지울까요?${rs.length ? ` 이어진 실 ${rs.length}개도 같이 지워져요.` : ''} 항목 탭에서도 사라져요.`,
        '지우기'
      ))
    )
      return;
    for (const r of rs) await N().del('rels', r.id);
    if (N().doc('sec', 'ent:' + id)) await N().del('sec', 'ent:' + id);
    await N().del('ents', id);
    if (U.hl === id) U.hl = '';
    N().toastUndo('지웠어요');
  }
  /* 노드(선도) · 카드(보드) 우클릭 · 길게 누르기 메뉴. startLink: 이 사람부터 실 잇기 */
  function nodeCtx(id, startLink) {
    if (isSheet(id))
      return [{ t: '📋 시트 보기', on: () => toSheet(id) }].concat(
        N().gm()
          ? [
              '-',
              {
                t: '🧵 실 잇기 시작',
                on:
                  startLink ||
                  (() => {
                    U.mode = 'link';
                    U.from = id;
                    N().render();
                  })
              }
            ]
          : []
      );
    const d = N().doc('ents', id);
    if (!d) return null;
    const G = N().gm();
    const cur = d.vis || 'pub';
    const it = [
      {
        t: '📇 항목에서 보기',
        on: () => {
          N().go('ents');
          setTimeout(() => NT_ENTS.select(id), 0);
        }
      }
    ];
    if (G) {
      it.push({ t: '✎ 고치기', on: () => NT_ENTS.edit(id) });
      it.push('-');
      [
        ['pub', '👥 모두에게'],
        ['gm', '🔒 GM만']
      ]
        .concat((N().ST.seats || []).map(s => ['pl:' + s.seat, '👤 ' + (N().seatName(s.seat) || s.seat) + ' 에게만']))
        .forEach(([v, l]) =>
          it.push({
            t: l + (v === cur ? ' ✓' : ''),
            on: async () => {
              if (v === cur) return;
              await N().put('ents', id, N().clone(d.data), v);
              N().toast('공개 범위: ' + N().visLabel(v));
            }
          })
        );
      it.push('-');
      it.push({
        t: '🧵 실 잇기 시작',
        on:
          startLink ||
          (() => {
            U.mode = 'link';
            U.from = id;
            N().render();
          })
      });
      it.push({ t: '🗑 지우기', danger: true, on: () => delEnt(id) });
    }
    return it;
  }
  async function newNode(p, svg) {
    const id = N().uid('e');
    const pt = p || { x: W / 2 + Math.random() * 200 - 100, y: H / 2 + Math.random() * 200 - 100 };
    await N().put(
      'ents',
      id,
      Object.assign(
        { type: '인물', title: '새 인물', sub: '', body: '', rows: [], tags: [], teams: [], face: '', photo: '', at: [], created: Date.now() },
        svg ? { sx: Math.round(pt.x), sy: Math.round(pt.y) } : p ? { gx: Math.round(pt.x), gy: Math.round(pt.y) } : {}
      ),
      'gm'
    );
    NT_ENTS.edit(id);
    N().armDraft('ents', id);
  }
  /* 선도 「자동 배치」 = 선도에서 끌어 둔 자리(sx · sy)를 지워 계산된 자리로 되돌린다. 보드 자리(gx · gy)는 건드리지 않는다 */
  async function autoLayout() {
    const list = nodes().filter(e => e.sx != null || e.sy != null);
    if (!list.length) return N().toast('이미 자동 배치 그대로예요');
    if (!(await N().confirmBox(`선도에서 끌어 둔 자리 ${list.length}개를 지우고 자동 배치로 되돌릴까요? (보드 자리는 그대로예요)`, '배치'))) return;
    const rows = list.map(e => {
      const k = e._k || 'ents';
      const d = N().clone(N().data(k, e.id));
      delete d.sx;
      delete d.sy;
      return { kind: k, id: e.id, data: d, vis: (N().doc(k, e.id) || {}).vis };
    });
    await N().putMany(rows);
  }
  /* opt: { vis (새 실의 공개 — 기본 GM만), stack · done (editRel 에 넘김) } */
  async function newRel(a, b, opt) {
    opt = opt || {};
    const id = N().uid('r');
    const ok = await N().put('rels', id, { a, b, label: '', kind: '', two: false, note: '' }, opt.vis || 'gm');
    if (ok === false) return;
    editRel(id, opt);
    N().armDraft('rels', id);
  }
  /* 12-11 망령 「시트 휴대폰 칸에 관계도랑 연동해서 관계 적기」: PL 은 제 시트에서 나가는 실(a = 제 자리)만 고친다 — 방향은 못 바꾸고, 공개는 「나와 GM만 · 모두」 */
  function relVisSelect(cur) {
    if (N().gm()) return N().visSelect(cur, 'rlVis', { noPl: true });
    const me = 'pl:' + N().me();
    const o = [
      [me, '👤 나와 GM만'],
      ['pub', '👥 모두']
    ];
    return `<select class="vissel" id="rlVis" data-vis title="공개 설정">${o.map(([v, l]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  }
  /* opt.stack: 다른 창 위에 쌓아 연다 (시트 휴대폰의 관계 창) · opt.done: 저장 · 지우기 뒤에 부른다 */
  function editRel(id, opt) {
    opt = opt || {};
    const r = N().data('rels', id);
    if (!r) return;
    const a = pn(r.a),
      b = pn(r.b);
    const G = N().gm();
    const md = N().openModal(
      `<div class="mhead"><h2>관계 고치기</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <div class="relline"><b>${esc(a ? a.title : '?')}</b> → <b>${esc(b ? b.title : '?')}</b> ${G ? '<button class="btn xs ghost" id="rlSwap">↔ 방향 바꾸기</button>' : ''}</div>
   <div class="mrow"><label class="lbl">관계 (선 위 글)<input id="rlLabel" type="text" value="${esc(r.label || '')}" placeholder="예: 예언에 의지해 마을을 지킨다"></label><label class="lbl">종류<select id="rlKind">${RK.map(([k, l]) => `<option value="${k}" ${k === (r.kind || '') ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label class="lbl">공개${relVisSelect(N().doc('rels', id).vis)}</label></div>
   <label class="chk"><input type="checkbox" id="rlTwo" ${r.two ? 'checked' : ''}> 양방향 (↔)</label>
   <label class="lbl" style="margin-top:6px">메모<textarea id="rlNote" rows="3">${esc(r.note || '')}</textarea></label>
   <div class="row" style="margin-top:14px"><button class="btn danger ghost sm" id="rlDel">관계 지우기</button><span class="sp"></span><button class="btn pri" id="rlOk">저장</button></div>`,
      '',
      { stack: !!opt.stack }
    );
    let A = r.a,
      B = r.b;
    if (G)
      $('#rlSwap', md).onclick = () => {
        [A, B] = [B, A];
        $('.relline b:first-child', md).textContent = ttl(A);
        $('.relline b:nth-of-type(2)', md).textContent = ttl(B);
      };
    $('#rlOk', md).onclick = async () => {
      const ok = await N().put(
        'rels',
        id,
        {
          a: A,
          b: B,
          label: $('#rlLabel', md).value.trim(),
          kind: $('#rlKind', md).value,
          two: $('#rlTwo', md).checked,
          note: $('#rlNote', md).value.trim()
        },
        $('#rlVis', md).value
      );
      if (ok === false) return;
      U.sel = id;
      N().closeModal();
      if (opt.done) opt.done();
    };
    $('#rlDel', md).onclick = async () => {
      if (!(await N().confirmBox('이 관계선을 지울까요?', '지우기'))) return;
      await N().del('rels', id);
      U.sel = '';
      N().closeModal();
      if (opt.done) opt.done();
    };
  }
  /* ---- 코르크보드 ---- */
  /* 11-05 망령 「예쁘게 정리 좀 하고 정리 버튼도 만들어」 → 17:42 「너무 1자로 세워뒀다 · 실끼리 묶어야 되니 적당히 느낌있게 · 같은 PL 의 캐릭터는 비슷한 위치에 묶으면」:
    보드 「⇲ 정리」 — 묶음(같은 PL · PL 없는 시트는 분류 · 항목은 편/종류)마다 한 무리로 모으고, 실로 많이 이어진 무리끼리 가깝게 둥글게 놓은 뒤
    살짝 힘 배치(카드끼리 밀어내기 · 실은 당기기 · 무리 중심으로 모으기)로 다듬는다. NPC 무리는 가운데. 같은 카드 · 실이면 늘 같은 자리(씨앗 고정). 실행 취소 = 옛 자리로 */
  async function tidyBoard(list) {
    if (!list || !list.length) return N().toast('정리할 카드가 없어요');
    const CW = 136,
      CH = 190,
      M = 70;
    const ids = new Set(list.map(e => e.id));
    const E = rels().filter(r => ids.has(r.a) && ids.has(r.b) && r.a !== r.b);
    const k0 = boardK();
    const MK =
      window.NT_MAKER; /* 11-14 망령 「정리 눌렀는데 꼴이 이게 뭐야」: 미사그 인물 21명이 전부 NPC 분류라 한 무리(cls:npc)로 가운데에 뭉쳤고, 밀어내기가 둥근 거리(205)라 세로로 긴 카드(136×190)가 위아래로 겹쳤다.
     → 편(소속)이 있는 카드는 편마다 한 무리 · 밀어내기는 카드 네모 크기대로 · 마지막에 겹침만 푸는 손질 · 끝나면 화면 맞춤 */
    const keyOf = e => {
      if (e.teams && e.teams[0]) return 'team:' + e.teams[0];
      if (clsOfNode(e) === 'npc') return 'cls:npc';
      if (e._k && e._k !== 'ents') {
        const d = N().data(e._k, e.id) || {};
        const t = MK && MK.trainer && MK.trainer(e.id);
        const pl = String(d.player || (t && t.pl) || '').trim();
        return pl ? 'pl:' + pl : 'cls:' + clsOfNode(e);
      }
      return 'ent:' + ((e.teams && e.teams[0]) || e.type || '기타');
    };
    const G = new Map();
    for (const e of list) {
      const k = keyOf(e);
      if (!G.has(k)) G.set(k, []);
      G.get(k).push(e);
    }
    const kOfId = {};
    for (const [k, L] of G) for (const e of L) kOfId[e.id] = k;
    const W2 = {};
    const wk = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
    for (const r of E) {
      const a = kOfId[r.a],
        b = kOfId[r.b];
      if (a !== b) W2[wk(a, b)] = (W2[wk(a, b)] || 0) + 1;
    }
    const wOf = (a, b) => W2[wk(a, b)] || 0;
    const kNeed = needBoardK(list.length, G.size, CW, CH, M);
    setBoardK(kNeed);
    /* 무리 순서: 가장 큰 무리부터, 이미 놓은 무리와 실이 많은 무리를 옆에 */
    const keys = [...G.keys()];
    const mid = keys.filter(k => k === 'cls:npc');
    let rest = keys.filter(k => !mid.includes(k)).sort((a, b) => G.get(b).length - G.get(a).length || a.localeCompare(b, 'ko'));
    const ring = [];
    if (rest.length) {
      ring.push(rest.shift());
      while (rest.length) {
        const last = ring[ring.length - 1];
        rest.sort(
          (a, b) =>
            wOf(b, last) * 2 + ring.reduce((s, x) => s + wOf(b, x), 0) - (wOf(a, last) * 2 + ring.reduce((s, x) => s + wOf(a, x), 0)) ||
            G.get(b).length - G.get(a).length
        );
        ring.push(rest.shift());
      }
    }
    /* 11-22 망령 「관계도 보드 정리가 너무 일자다」: 힘 배치가 겹침을 다 못 풀면 무리마다 격자 블록을 줄줄이 세우는 쪽으로 떨어져 늘 두 줄짜리 띠가 됐다.
     → 무리 = 엇갈린 벌집 꼴 덩어리(줄마다 반 칸 밀고 살짝 흔듦) · 덩어리는 이미 놓은 덩어리 중 실로 이어진 쪽 근처에서 나선으로 빈자리를 찾아 놓는다(겹침 없음).
     전체를 보드 가운데로. 같은 카드 · 실이면 늘 같은 자리(씨앗 고정) */
    let seed = 7;
    for (const e of list) for (const ch of e.id) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const deg = {};
    for (const r of E) {
      deg[r.a] = (deg[r.a] || 0) + 1;
      deg[r.b] = (deg[r.b] || 0) + 1;
    }
    const order = [...mid, ...ring];
    const layout = (SX, SY, GAP) => {
      /* 덩어리: 실 많은 카드가 가운데로 오게 줄을 채운다 */
      const JX = Math.min(22, (SX - CW) * 0.55),
        JY = Math.min(18, (SY - CH) * 0.3),
        BOB = Math.min(SY * 0.08, (SY - CH) * 0.3); /* 흔들림은 남는 틈 안에서만 — 겹치지 않게 */
      const blobs = order.map(k => {
        const L = G.get(k)
          .slice()
          .sort((a, b) => (deg[b.id] || 0) - (deg[a.id] || 0) || String(a.id).localeCompare(String(b.id)));
        const n = L.length;
        const c = Math.max(1, Math.min(n, Math.round(Math.sqrt(n * 1.6))));
        const r = Math.ceil(n / c);
        const rowsN = [];
        let left = n;
        for (let y = 0; y < r; y++) {
          const take = Math.ceil(left / (r - y));
          rowsN.push(take);
          left -= take;
        }
        const pts = [];
        let idx = 0;
        rowsN.forEach((cnt, y) => {
          const off = ((c - cnt) * SX) / 2 + (y % 2 ? SX * 0.28 : 0) * (r > 1 ? 1 : 0);
          for (let x = 0; x < cnt; x++) {
            pts.push({ e: L[idx++], x: off + x * SX + (rnd() - 0.5) * JX, y: y * SY + (rnd() - 0.5) * JY + (x % 2 ? BOB : 0) });
          }
        });
        const xs = pts.map(q => q.x),
          ys = pts.map(q => q.y);
        const x0 = Math.min(...xs),
          y0 = Math.min(...ys);
        pts.forEach(q => {
          q.x -= x0;
          q.y -= y0;
        });
        return { k, pts, w: Math.max(...pts.map(q => q.x)) + CW, h: Math.max(...pts.map(q => q.y)) + CH };
      });
      const placed = [];
      const hit = (x, y, b) => placed.some(o => x < o.x + o.w + GAP && x + b.w + GAP > o.x && y < o.y + o.h + GAP && y + b.h + GAP > o.y);
      for (const b of blobs) {
        let ax = BW / 2,
          ay = BH / 2;
        const lk = placed.map(o => ({ o, w: wOf(o.k, b.k) })).filter(z => z.w > 0);
        if (lk.length) {
          const sw = lk.reduce((s, z) => s + z.w, 0);
          ax = lk.reduce((s, z) => s + (z.o.x + z.o.w / 2) * z.w, 0) / sw;
          ay = lk.reduce((s, z) => s + (z.o.y + z.o.h / 2) * z.w, 0) / sw;
        } else if (placed.length) {
          /* 실이 없으면 이미 놓은 것들의 가운데 쪽 */ ax = placed.reduce((s, o) => s + o.x + o.w / 2, 0) / placed.length;
          ay = placed.reduce((s, o) => s + o.y + o.h / 2, 0) / placed.length;
        }
        let best = null;
        const a0 = rnd() * Math.PI * 2;
        for (let rr = 0; rr < Math.max(BW, BH) * 1.2 && !best; rr += 18) {
          const steps = rr ? Math.max(8, Math.round(rr / 14)) : 1;
          for (let t = 0; t < steps; t++) {
            const a = a0 + (t / steps) * Math.PI * 2;
            const x = ax + Math.cos(a) * rr * 1.35 - b.w / 2,
              y = ay + Math.sin(a) * rr - b.h / 2;
            if (!hit(x, y, b)) {
              best = { x, y };
              break;
            }
          }
        }
        placed.push(Object.assign({ k: b.k, w: b.w, h: b.h, pts: b.pts }, best || { x: ax, y: ay }));
      }
      const X0 = Math.min(...placed.map(o => o.x)),
        Y0 = Math.min(...placed.map(o => o.y)),
        X1 = Math.max(...placed.map(o => o.x + o.w)),
        Y1 = Math.max(...placed.map(o => o.y + o.h));
      return { placed, w: X1 - X0, h: Y1 - Y0, X0, Y0 };
    };
    /* 보드 안에 들어갈 때까지 간격을 줄인다 */
    let SX = CW + 34,
      SY = CH + 30,
      GAP = 70,
      R = layout(SX, SY, GAP);
    for (let k = 0; k < 14 && (R.w > BW - 2 * M || R.h > BH - 2 * M); k++) {
      SX = Math.max(CW + 8, SX - 3);
      SY = Math.max(CH + 10, SY - 2);
      GAP = Math.max(18, GAP - 5);
      seed = 7;
      for (const e of list) for (const ch of e.id) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647;
      R = layout(SX, SY, GAP);
    }
    const fits = R.w <= BW - 2 * M && R.h <= BH - 2 * M;
    const P = fits
      ? blobPos(R, CW, CH)
      : packRows(
          order.map(k => G.get(k)),
          CW,
          CH,
          M
        );
    const rows = [],
      undo = [];
    for (const e of list) {
      const k = e._k || 'ents';
      const dd = N().doc(k, e.id);
      const p = P[e.id];
      if (!dd || !p) continue;
      const gx = Math.round(((p.x - CW / 2) * W) / BW),
        gy = Math.round(((p.y - CH / 2) * H) / BH);
      if (dd.data.gx === gx && dd.data.gy === gy) continue;
      undo.push({ kind: k, id: e.id, data: N().clone(dd.data), vis: dd.vis });
      rows.push({ kind: k, id: e.id, data: Object.assign(N().clone(dd.data), { gx, gy }), vis: dd.vis });
    }
    if (!rows.length && kNeed === k0) return N().toast('이미 정리돼 있어요');
    if (kNeed !== k0) await N().campPatch({ boardK: kNeed });
    const n = rows.length ? await N().putMany(rows) : 1;
    if (!n) return;
    setTimeout(() => {
      try {
        N().fitView && N().fitView();
      } catch (e) {}
    }, 80);
    N().toast(`카드 ${rows.length}장을 묶음별로 정리했어요 (${G.size}무리)${kNeed !== k0 ? ` · 보드를 ${kNeed}배로 넓혔어요` : ''}`, {
      undo: async () => {
        if (kNeed !== k0) await N().campPatch({ boardK: k0 });
        const m = await N().putMany(undo);
        N().toast(m ? '옛 자리로 되돌렸어요' : '되돌리지 못했어요');
      }
    });
  }
  /* 무리 덩어리 배치 결과 → 카드 가운데 좌표 (보드 가운데로) */
  function blobPos(R, CW, CH) {
    const P = {};
    const ox = (BW - R.w) / 2 - R.X0,
      oy = (BH - R.h) / 2 - R.Y0;
    for (const o of R.placed) for (const q of o.pts) P[q.e.id] = { x: o.x + ox + q.x + CW / 2, y: o.y + oy + q.y + CH / 2 };
    return P;
  }
  /* 12-10 망령 「정리 눌렀는데 이 꼬라지는」: 카드가 보드에 다 안 들어가면 예전엔 가장자리로 밀어 넣어(clamp) 한쪽에 수북이 쌓였다.
     → 무리 차례대로 줄을 채우는 격자로. 줄이 보드 높이를 넘으면 줄 간격만 좁혀 사진을 겹쳐 꽂듯(이름 띠는 보이게) 놓는다. 무리가 바뀌면 반 칸 띄운다 */
  function packRows(groups, CW, CH, M) {
    const SX = CW + 10;
    const cols = Math.max(1, Math.floor((BW - 2 * M + 10) / SX));
    const cells = [];
    let col = 0,
      row = 0;
    for (const L of groups) {
      if (col && col + Math.min(L.length, 2) > cols) {
        col = 0;
        row++;
      } else if (col) col += 0.5;
      for (const e of L) {
        if (col + 1 > cols + 0.01) {
          col = 0;
          row++;
        }
        cells.push({ e, col, row });
        col++;
      }
    }
    const rows = row + 1;
    const SY = Math.min(CH + 14, rows > 1 ? (BH - 2 * M - CH) / (rows - 1) : CH);
    const usedW = Math.max(...cells.map(c => c.col)) * SX + CW;
    const x0 = (BW - usedW) / 2,
      y0 = (BH - ((rows - 1) * SY + CH)) / 2;
    const P = {};
    for (const c of cells) P[c.e.id] = { x: x0 + c.col * SX + CW / 2, y: y0 + c.row * SY + CH / 2 };
    return P;
  }
  function renderBoard(el) {
    setBoardK(boardK());
    const G = N().gm();
    const all = N().list('ents');
    const list = nodes().filter(e => e._cls || ['인물', '조직', '기타', '이벤트', 'PC', 'NPC'].includes(e.type) || e.face);
    const types = window.NT_ENTS ? NT_ENTS.TYPES : [];
    const tags = [...new Set(all.flatMap(e => e.tags || []))].sort((a, b) => a.localeCompare(b, 'ko')),
      teams = [...new Set(all.flatMap(e => e.teams || []))].sort((a, b) => a.localeCompare(b, 'ko'));
    const nAll = all.length,
      nPub = all.filter(e => e._vis === 'pub').length,
      rPub = N()
        .list('rels')
        .filter(r => r._vis === 'pub').length,
      rAll = N().list('rels').length;
    el.innerHTML = `<div class="toolbar"><h2>관계도</h2><div class="seg"><button data-gview="board" class="on">보드</button><button data-gview="svg">선도</button></div>${G ? `<div class="seg"><button data-gv="gm" class="${U.view !== 'pl' ? 'on' : ''}" title="GM 참고용 — 비공개 인물 · 관계까지">🔒 GM 전체 ${nAll}·${rAll}</button><button data-gv="pl" class="${U.view === 'pl' ? 'on' : ''}" title="PL 에게 보이는 그대로">👥 PL 공개 ${nPub}·${rPub}</button></div>` : ''}
   ${C().chips('graph', clsCount())}<select id="grType"><option value="">모든 종류</option>${types.map(([t]) => `<option ${U.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select>${tags.length ? `<select id="grTag"><option value="">모든 태그</option>${tags.map(t => `<option ${U.tag === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}${teams.length ? `<select id="grTeam"><option value="">모든 편</option>${teams.map(t => `<option ${U.team === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}
   ${G ? '<button class="btn xs" data-g="tidy" title="같은 PL 의 캐릭터끼리 · 실로 이어진 무리끼리 가깝게 모아 놓아요 (실행 취소 가능)">⇲ 정리</button>' : ''}<span class="sp"></span>${N().presentBtn()}${N().bulkBtns('rels', null, '관계선')}${G && U.view === 'pl' ? '<span class="note"><b style="color:var(--yel)">PL 이 보는 그대로</b></span>' : ''}</div><div class="cb" id="cbRoot"></div>`;
    $$('#grType,#grTag,#grTeam', el).forEach(
      sl =>
        (sl.onchange = () => {
          U[sl.id === 'grType' ? 'type' : sl.id === 'grTag' ? 'tag' : 'team'] = sl.value;
          N().render();
        })
    );
    C().bindChips(el, 'graph', () => N().render());
    $$('[data-gv]', el).forEach(
      b =>
        (b.onclick = () => {
          U.view = b.dataset.gv;
          U.sel = '';
          N().render();
        })
    );
    $$('[data-gview]', el).forEach(
      b =>
        (b.onclick = () => {
          U.gview = b.dataset.gview;
          N().render();
        })
    );
    {
      const tb = $('[data-g="tidy"]', el);
      if (tb) tb.onclick = () => tidyBoard(list);
    }
    const groups = {};
    const gOf = e => (e.teams && e.teams[0]) || e.type || '';
    list.forEach(e => {
      const g = gOf(e);
      if (!groups[g]) groups[g] = { name: g || '기타', color: e.color && !(e.teams && e.teams[0]) ? e.color : undefined };
    });
    const ids = new Set(list.map(e => e.id));
    const nodesB = list.map(e => ({
      id: e.id,
      name: e.title || '?',
      short: e.title,
      role: e.sub || e.type || '',
      img: e.face || e.photo || '',
      group: gOf(e),
      x: e.gx != null ? (e.gx * BW) / W : null,
      y: e.gy != null ? (e.gy * BH) / H : null,
      gmOnly: e._vis !== 'pub'
    }));
    /* 자리 없는 노드: 원형 */
    const miss = nodesB.filter(n => n.x == null);
    miss.forEach((n, i) => {
      const a = (i / miss.length) * Math.PI * 2 - Math.PI / 2;
      n.x = BW / 2 + Math.cos(a) * BW * 0.36;
      n.y = BH / 2 + Math.sin(a) * BH * 0.36;
    });
    const edges = rels()
      .filter(r => ids.has(r.a) && ids.has(r.b))
      .map(r => ({ id: r.id, a: r.a, b: r.b, kind: BK(r.kind), label: r.label || '', gmOnly: r._vis !== 'pub' }));
    let st0 = null;
    if (BOARD) {
      try {
        st0 = BOARD.getState && BOARD.getState();
      } catch (e) {}
      BOARD.destroy();
    }
    if (U.hl && st0 && !st0.sel) st0.sel = U.hl;
    BOARD = NT_BOARD.mount($('#cbRoot', el), {
      nodes: nodesB,
      edges,
      groups,
      W: BW,
      H: BH,
      key: 'nt-board-' + N().ST.camp,
      canEdit: G,
      state: st0,
      onMove: (id, x, y) => patchPos(id, (x * W) / BW, (y * H) / BH),
      onLink: (a, b) => newRel(a, b),
      onEdge: id => {
        if (G) editRel(id);
        else {
          const r = N().data('rels', id);
          if (r) N().toast(ttl(r.a) + ' → ' + ttl(r.b) + ' : ' + (r.label || ''));
        }
      },
      onNew: (x, y) => newNode({ x: (x * W) / BW, y: (y * H) / BH }),
      onEmpty: () =>
        `<p class="empty">보드에서 인물 한 명을 골라 주세요.<br>이어진 실을 정리해 드릴게요.${G ? '<br><small style="font-family:var(--font);font-size:12px">끌어서 옮기기 · 빈 곳 두 번 누르면 새 인물 · 「실 잇기」로 관계 추가 · 실을 누르면 고치기</small>' : ''}</p>`,
      dossier: (id, ctx) => {
        const sh = isSheet(id);
        const e = pn(id) || {};
        const d = N().doc(kOf(id), id) || {};
        const sec = G ? N().data('sec', 'ent:' + id) : null;
        const rows = (
          G && !sh && window.NT_ENTS && NT_ENTS.rowsAll ? NT_ENTS.rowsAll(e, id).map(r => (r.lk ? { k: '🔒 ' + r.k, v: r.v } : r)) : e.rows || []
        ).filter(r => r.k || r.v);
        let h = `<h2>${esc(e.title || '?')}${d.vis !== 'pub' ? '<span class="lock">GM만</span>' : ''}</h2><p class="rl">${esc([e.type, e.sub].filter(Boolean).join(' · '))}${(e.teams || []).length ? ' · ' + esc(e.teams.join(' · ')) : ''}</p>`;
        if (e.body) h += `<h3>관찰 기록</h3><p>${esc(e.body)}</p>`;
        if (rows.length) h += `<div class="kv">${rows.map(r => `<b>${esc(r.k)}</b><span>${esc(r.v)}</span>`).join('')}</div>`;
        if (sec && sec.t) h += `<div class="conf"><p>${esc(sec.t)}</p></div>`;
        if (ctx.edges.length)
          h += `<h3>이어진 실</h3><ul class="rels">${ctx.edges
            .map(ed => {
              const o = ed.a === id ? ed.b : ed.a;
              const col =
                ed.kind === 'tie'
                  ? 'var(--cb-red)'
                  : ed.kind === 'doubt'
                    ? 'var(--cb-gold)'
                    : ed.kind === 'ally'
                      ? '#2f9a52'
                      : ed.kind === 'love'
                        ? '#d0507f'
                        : 'var(--cb-noir)';
              return `<li><i class="${ed.kind}" style="border-color:${col}"></i><button type="button" data-go="${esc(o)}">${esc((ctx.byId[o] || {}).name || '?')}</button><span>${ed.a === id ? '→' : '←'} ${esc(ed.label || '')}${ed.gmOnly ? ' 🔒' : ''}</span>${G ? ` <button type="button" class="cb-mini" data-ge="${esc(ed.id)}">✎</button>` : ''}</li>`;
            })
            .join('')}</ul>`;
        h += sh
          ? `<div class="acts"><button type="button" data-g="tosheet" data-id="${esc(id)}">📋 시트 보기</button>${G ? `<button type="button" data-g="relsall" data-id="${esc(id)}" data-v="pub">실 모두 공개</button><button type="button" data-g="relsall" data-id="${esc(id)}" data-v="gm">실 모두 비공개</button>` : ''}</div>`
          : `<div class="acts"><button type="button" data-g="toent" data-id="${esc(id)}">📇 항목 보기</button>${G ? `<button type="button" data-g="visent" data-id="${esc(id)}">${d.vis === 'pub' ? '🔒 비공개로' : '👁 공개로'}</button><button type="button" data-g="relsall" data-id="${esc(id)}" data-v="pub">실 모두 공개</button><button type="button" data-g="relsall" data-id="${esc(id)}" data-v="gm">실 모두 비공개</button><button type="button" data-g="editent" data-id="${esc(id)}">✎ 고치기</button><button type="button" class="del" data-g="delent" data-id="${esc(id)}">🗑 지우기</button>` : ''}</div>`;
        return h;
      }
    });
    el.addEventListener('click', e => {
      const ge = e.target.closest('[data-ge]');
      if (ge) {
        editRel(ge.dataset.ge);
        return;
      }
      const b = e.target.closest('[data-g]');
      if (!b) return;
      const k = b.dataset.g,
        id = b.dataset.id;
      if (k === 'toent') {
        N().go('ents');
        setTimeout(() => NT_ENTS.select(id), 0);
        return;
      }
      if (k === 'tosheet') return toSheet(id);
      if (k === 'editent') {
        NT_ENTS.edit(id);
        return;
      }
      if (k === 'delent') {
        delEnt(id);
        return;
      }
      if (k === 'visent') {
        const d = N().doc('ents', id);
        if (d) N().put('ents', id, d.data, d.vis === 'pub' ? 'gm' : 'pub');
        return;
      }
      if (k === 'relsall') {
        const v = b.dataset.v;
        const rows = N()
          .list('rels')
          .filter(r => (r.a === id || r.b === id) && r._vis !== v)
          .map(r => ({ kind: 'rels', id: r.id, data: N().doc('rels', r.id).data, vis: v }));
        if (rows.length) N().putMany(rows);
      }
    });
    N().bindCtx($('#cbRoot', el), '.cb-card', c => nodeCtx(c.dataset.id, () => BOARD && BOARD.linkFrom && BOARD.linkFrom(c.dataset.id)));
    if (U.hl && !(st0 && st0.scale)) BOARD.select(U.hl);
  }
  /* 12-11 망령 「시트 휴대폰 칸 … 관계도랑 연동해서 해당 캐릭터 관계 적고 한눈에」: 시트 하나에 걸린 실.
    보드처럼 이어 둔 인물 항목(dupMap)의 실도 같이 센다. mine = 그 시트 자리에서 나가는 실(PL 이 고칠 수 있는 것) */
  const nodeOf = sid => dupMap().get(sid) || sid;
  function relsOf(sid) {
    const node = nodeOf(sid);
    return rels()
      .filter(r => r.a !== r.b && (r.a === node || r.b === node))
      .map(r => {
        const out = r.a === node;
        const o = out ? r.b : r.a;
        const p = pn(o) || {};
        const raw = N().data('rels', r.id) || {};
        return {
          id: r.id,
          o,
          name: p.title || '?',
          img: p.face || p.photo || '',
          kind: r.kind || '',
          out,
          two: !!r.two,
          label: r.label || '',
          note: r.note || '',
          vis: r._vis,
          mine: raw.a === sid
        };
      })
      .sort((x, y) => RK.findIndex(k => k[0] === x.kind) - RK.findIndex(k => k[0] === y.kind) || x.name.localeCompare(y.name, 'ko'));
  }
  /* 실을 이을 수 있는 상대 = 관계도 노드 전부(거르기 무시) — 그 시트 자신은 뺀다 */
  function relTargets(sid) {
    const D = dupSheet();
    const me = nodeOf(sid);
    return N()
      .list('ents')
      .concat(sheetNodes().filter(x => !D.has(x.id)))
      .filter(e => e.id !== me && e.id !== sid)
      .map(e => ({ id: e.id, name: e.title || '?', img: e.face || e.photo || '', cls: clsOfNode(e) }))
      .sort((x, y) => x.name.localeCompare(y.name, 'ko'));
  }
  /* 시트에서 새 실: GM 은 보드와 같이 「GM만」으로, PL 은 제 자리에서 나가는 실을 「나와 GM만」으로 */
  function relNew(sid, b, opt) {
    const G = N().gm();
    return newRel(G ? nodeOf(sid) : sid, b, Object.assign({ vis: G ? 'gm' : 'pl:' + sid }, opt));
  }
  N().MOD.graph = { render };
  window.NT_GRAPH = {
    RK,
    relsOf,
    relTargets,
    relNew,
    editRel,
    nodeOf,
    focus: id => {
      U.hl = id;
      U.sel = '';
      N().render();
      if (BOARD && id) BOARD.select(id);
    }
  };
})();
