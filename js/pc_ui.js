/* ---------- PC 시트 탭 ----------
   왼쪽: 이 캠페인의 PC 목록 (pc 문서 = 제작기 트레이너 id 로 연결). 제작기 쪽 이름 · 초상 · 랭크 · 포켓몬은 읽기 전용으로 보여 주고,
   RP 칸(배경 · 목표 · 인간관계 · 비밀 · 세션 기록)만 여기서 쓴다. 공개 칸(pub)은 모두, 「본인만」 칸은 pl:<좌석> 문서(pcp), GM 메모는 sec.
   GM: PC 추가(제작기 트레이너 고르기) · 모든 칸 편집. PL: 제 좌석 PC 의 pc · pcp 문서만 편집. */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, $$, esc, cssu } = window.NT;
  const U = { sel: '', mode: 'pc' };
  const K = () => (U.mode === 'npc' ? 'npc' : 'pc');
  const MK = () => window.NT_MAKER;
  /* 10-30 망령 「시트를 PC · 객원 · NPC 로 분류 — 폴더 접기 · 지도 · 관계도 거르기」: 시트 문서의 cls (js/cls.js). 탭(PC 시트 · NPC 시트)은 그대로 두고,
    그 안의 카드를 분류 폴더로 묶는다. 폴더 이름을 누르면 접기 · 펴기 (이 브라우저에 캠페인 · 탭마다 기억). 분류 바꾸기 = GM: 카드 우클릭 · 시트 머리의 분류 칸 */
  const CL = () => window.NT_CLS;
  const CLS0 = [
    ['pc', 'PC', '#d22a2a'],
    ['guest', '객원', '#d9891c'],
    ['pvp', 'PVP', '#8a5cd6'],
    ['npc', 'NPC', '#2f6fd0']
  ];
  const clsL = () => (CL() ? CL().L : CLS0);
  const clsOf = (p, k) => (CL() ? CL().of(k || K(), p) : (k || K()) === 'npc' ? 'npc' : 'pc');
  const clsName = c => (clsL().find(x => x[0] === c) || clsL()[0])[1];
  const foldKey = () => 'nt-pcfold:' + (N().ST.camp || '') + ':' + K();
  function foldGet() {
    try {
      const o = JSON.parse(localStorage.getItem(foldKey()) || '{}');
      return o && typeof o === 'object' ? o : {};
    } catch (e) {
      return {};
    }
  }
  function foldSet(o) {
    try {
      localStorage.setItem(foldKey(), JSON.stringify(o));
    } catch (e) {}
  }
  /* 10-30 망령 「객원 폴더는 지시 · 육성 · 통솔 · 능력으로 세분화」: 객원 = 자질 칸 넷으로 한 번 더 나눈다.
    칸 = 시트 문서의 gsub (GM 이 고른 것), 비어 있으면 제작기 자질 중 가장 높은 것 (같으면 지시 → 육성 → 통솔 → 능력 순). 자질이 없으면 「미정」 */
  const QS = ['지시', '육성', '통솔', '능력'];
  /* 12-10 망령 「객원은 그냥 PC처럼 통합시키고 PVP를 자질로 나눠」: 자질 칸으로 나누는 분류 = PVP (객원은 PC 처럼 한 칸) */
  const GSUB_CLS = 'pvp';
  const rkScore = v => {
    const m = /^\s*(AA|A|B|C|D)\s*([+-]?)/i.exec(String(v || ''));
    if (!m) return -1;
    return { D: 0, C: 1, B: 2, A: 3, AA: 4 }[m[1].toUpperCase()] + (m[2] === '+' ? 0.3 : m[2] === '-' ? -0.3 : 0);
  };
  function gsubAuto(p) {
    const t = MK() && MK().trainer(p.id);
    const rk = (t && t.ranks) || {};
    let best = '',
      bv = -1;
    for (const q of QS) {
      const v = rkScore(rk[q]);
      if (v > bv) {
        bv = v;
        best = q;
      }
    }
    return best;
  }
  const gsubOf = p => (QS.includes(p && p.gsub) ? p.gsub : gsubAuto(p));
  /* 11-21 망령 「NPC도 트레이너/민간인 폴더로 구분」: NPC 칸 = 시트 문서의 nsub (GM 이 끌어 옮긴 것), 비어 있으면 제작기 트레이너가 있으면 트레이너 · 없으면 민간인 */
  const NQS = ['트레이너', '민간인'];
  const nsubAuto = p => (MK() && MK().trainer(p.id) ? '트레이너' : '민간인');
  const nsubOf = p => (NQS.includes(p && p.nsub) ? p.nsub : nsubAuto(p));
  const SUB = {
    [GSUB_CLS]: { qs: QS.concat(['']), of: gsubOf, auto: gsubAuto, f: 'gsub', nm: q => q || '미정', lab: '자질 칸' },
    npc: { qs: NQS, of: nsubOf, auto: nsubAuto, f: 'nsub', nm: q => q, lab: 'NPC 칸' }
  };
  const groups = L =>
    clsL()
      .map(([c, n, col]) => {
        const g = { c, n, col, L: L.filter(p => clsOf(p) === c) };
        const SB = SUB[c];
        if (SB) g.subs = SB.qs.map(q => ({ q, L: g.L.filter(p => SB.of(p) === q) })).filter(x => x.L.length);
        return g;
      })
      .filter(g => g.L.length);
  /* 화면에 보이는 순서 그대로의 id 줄 (끌어서 순서 바꿀 때 다른 칸은 그대로 두려고) */
  const binsOf = L => groups(L).flatMap(g => (g.subs ? g.subs.map(x => ({ key: g.c + ':' + x.q, L: x.L })) : [{ key: g.c, L: g.L }]));
  /* 10-30 망령 「드래그해서 폴더별로도 움직일 수 있게」: 비어 있는 칸도 그려 두고(평소엔 숨김) 끄는 동안만 보인다. 칸 열쇠(bin) = pc · npc · guest:<자질> */
  const BIN_ORDER = () => clsL().flatMap(([c]) => (SUB[c] ? SUB[c].qs.map(q => c + ':' + q) : [c]));
  function folds(L) {
    const f = foldGet();
    const grid = (key, L) => `<div class="pcgrid" data-bin="${esc(key)}">${L.map(p => card(p)).join('')}</div>`;
    const G0 = groups(L);
    const all = clsL().map(([c, n, col]) => G0.find(g => g.c === c) || { c, n, col, L: [], subs: SUB[c] ? [] : undefined });
    return `<div class="pcfolds">${all
      .map(g => {
        const off = !!f[g.c];
        const SB = SUB[g.c];
        const subs = SB
          ? SB.qs.filter(q => q || (g.subs || []).some(x => x.q === '')).map(q => (g.subs || []).find(x => x.q === q) || { q, L: [] })
          : null;
        return `<section class="pcfold ${off ? 'off' : ''} ${g.L.length ? '' : 'pcempty'}" data-cls="${g.c}" style="--c:${g.col}"><button type="button" class="pcfh" data-pfold="${g.c}" data-pbin="${SB ? g.c + ':*' : g.c}" aria-expanded="${off ? 'false' : 'true'}"><span class="caret">▾</span><i class="kdot"></i><b>${esc(g.n)}</b><small>${g.L.length}명</small></button>${
          off
            ? ''
            : subs
              ? `<div class="pcsubs">${subs
                  .map(x => {
                    const k = g.c + ':' + x.q;
                    const so = !!f[k];
                    return `<section class="pcfold pcsub ${so ? 'off' : ''} ${x.L.length ? '' : 'pcempty'}" data-q="${esc(x.q)}"><button type="button" class="pcfh" data-pfold="${esc(k)}" data-pbin="${esc(k)}" aria-expanded="${so ? 'false' : 'true'}"><span class="caret">▾</span><b>${esc(SB.nm(x.q))}</b><small>${x.L.length}명</small></button>${so ? '' : grid(k, x.L)}</section>`;
                  })
                  .join('')}</div>`
              : grid(g.c, g.L)
        }</section>`;
      })
      .join('')}</div>`;
  }
  /* 끌어 옮기기: 같은 칸 안 = 순서만, 다른 칸 = 분류(cls) · 자질 칸(gsub, PVP)도 바꾼다. 접힌 칸 · 폴더 이름 위에 놓으면 그 칸 맨 끝으로 */
  function bindDrag(root) {
    if (!root || root._pcDrag) return;
    root._pcDrag = 1;
    let d = null;
    const clear = () => $$('.drop', root).forEach(x => x.classList.remove('drop', 'insb', 'insa'));
    root.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      const it = e.target.closest('.pccard');
      if (!it || !root.contains(it)) return;
      if (e.target.closest('input,textarea,select,button:not([data-drag]),a,[data-visq],[data-fav]')) return;
      d = { it, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, ph: null, t: null };
    });
    root.addEventListener('pointermove', e => {
      if (!d || d.id !== e.pointerId) return;
      if (!d.moved) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
        d.moved = true;
        try {
          root.setPointerCapture(e.pointerId);
        } catch (x) {}
        const r = d.it.getBoundingClientRect();
        d.ox = e.clientX - r.left;
        d.oy = e.clientY - r.top;
        d.ph = d.it.cloneNode(true);
        d.ph.className += ' nt-ghost';
        d.ph.style.cssText += `;position:fixed;pointer-events:none;z-index:2000;opacity:.85;width:${r.width}px;left:${r.left}px;top:${r.top}px;margin:0`;
        document.body.appendChild(d.ph);
        d.it.classList.add('nt-dragging');
        root.classList.add('dragging');
        document.body.classList.add('nt-sorting');
      }
      e.preventDefault();
      d.ph.style.left = e.clientX - d.ox + 'px';
      d.ph.style.top = e.clientY - d.oy + 'px';
      const el = document.elementFromPoint(e.clientX, e.clientY);
      clear();
      d.t = null;
      if (!el || !root.contains(el)) return;
      /* 다른 칸 위: 카드는 제자리에 두고 놓일 자리만 표시한다 (카드가 칸 사이를 뛰어다니면 화면이 흔들려서) */
      const h = el.closest('.pcfh[data-pbin]');
      if (h) {
        h.classList.add('drop');
        let b = h.dataset.pbin;
        if (b.endsWith(':*')) {
          const c0 = b.slice(0, -2);
          const p = N().data(K(), d.it.dataset.id) || {};
          b = c0 + ':' + SUB[c0].auto(Object.assign({ id: d.it.dataset.id }, p));
        }
        d.t = { bin: b, ref: '', before: false };
        return;
      }
      const g = el.closest('.pcgrid');
      if (!g) return;
      const c = el.closest('.pccard');
      if (g === d.it.parentNode) {
        if (c && c !== d.it) {
          const r = c.getBoundingClientRect();
          const before = e.clientX < r.left + r.width / 2;
          g.insertBefore(d.it, before ? c : c.nextSibling);
        }
        return;
      }
      g.classList.add('drop');
      if (c) {
        const r = c.getBoundingClientRect();
        const before = e.clientX < r.left + r.width / 2;
        c.classList.add('drop', before ? 'insb' : 'insa');
        d.t = { bin: g.dataset.bin, ref: c.dataset.id, before };
      } else d.t = { bin: g.dataset.bin, ref: '', before: false };
    });
    const end = async e => {
      if (!d || d.id !== e.pointerId) return;
      const w = d;
      d = null;
      try {
        root.releasePointerCapture(e.pointerId);
      } catch (x) {}
      if (w.ph) w.ph.remove();
      w.it.classList.remove('nt-dragging');
      root.classList.remove('dragging');
      document.body.classList.remove('nt-sorting');
      clear();
      if (!w.moved) return;
      root.dataset.sorted = '1';
      setTimeout(() => {
        delete root.dataset.sorted;
      }, 0);
      const mid = w.it.dataset.id;
      const home = (w.it.parentNode && w.it.parentNode.dataset.bin) || '';
      const t = w.t && w.t.bin !== home ? w.t : null;
      const data = binsOf(pcs());
      const order = [];
      for (const key of BIN_ORDER()) {
        const g = $(`.pcgrid[data-bin="${CSS.escape(key)}"]`, root);
        let ids = g
          ? $$('.pccard', g)
              .map(x => x.dataset.id)
              .filter(Boolean)
          : ((data.find(b => b.key === key) || {}).L || []).map(p => p.id);
        if (t) {
          ids = ids.filter(id => id !== mid);
          if (t.bin === key) {
            const k = t.ref ? ids.indexOf(t.ref) : -1;
            if (k < 0) ids.push(mid);
            else ids.splice(t.before ? k : k + 1, 0, mid);
          }
        }
        order.push(...ids.filter(id => !order.includes(id)));
      }
      if (!order.includes(mid)) order.push(mid);
      await moveTo(mid, t ? t.bin : home, order);
    };
    root.addEventListener('pointerup', end);
    root.addEventListener('pointercancel', end);
    root.addEventListener(
      'click',
      e => {
        if (root.dataset.sorted) {
          e.stopPropagation();
          e.preventDefault();
        }
      },
      true
    );
  }
  async function moveTo(mid, to, order) {
    const KD = K();
    const base = KD === 'npc' ? 'npc' : 'pc';
    const rows = [];
    let msg = '';
    order.forEach((id, i) => {
      const dd = N().doc(KD, id);
      if (!dd) return;
      const n = Object.assign({}, dd.data);
      let ch = n.order !== i;
      n.order = i;
      if (id === mid && to) {
        const [c, q] = to.split(':');
        const want = c || base;
        if (clsOf(n) !== want) {
          if (want === base) delete n.cls;
          else n.cls = want;
          ch = true;
          msg = '분류: ' + clsName(want);
        }
        const SB = SUB[c];
        if (SB && q != null) {
          const tgt = q || '';
          const me = Object.assign({ id }, n);
          if (SB.of(me) !== tgt) {
            const auto = SB.auto(me);
            if (!tgt || tgt === auto) delete n[SB.f];
            else n[SB.f] = tgt;
            ch = true;
            msg = (msg ? msg + ' · ' : '') + SB.lab + ': ' + SB.nm(tgt);
          }
        }
      }
      if (ch) rows.push({ kind: KD, id, data: n, vis: dd.vis });
    });
    if (rows.length) {
      await N().putMany(rows);
      if (msg) N().toast(msg);
    } else N().render();
  }
  async function setGsub(id, q) {
    const KD = K();
    if (!N().gm() || !N().doc(KD, id)) return;
    const p = N().data(KD, id) || {};
    if ((p.gsub || '') === q) return;
    await N().patch(KD, id, d => {
      if (q) d.gsub = q;
      else delete d.gsub;
    });
    N().toast('자질 칸: ' + (q || '자동 (' + (gsubAuto(p) || '미정') + ')'));
  }
  async function setCls(id, c) {
    const KD = K();
    if (!N().gm() || !N().doc(KD, id)) return;
    const p = N().data(KD, id) || {};
    if (clsOf(p) === c) return;
    const base = KD === 'npc' ? 'npc' : 'pc';
    await N().patch(KD, id, d => {
      if (c === base) delete d.cls;
      else d.cls = c;
    });
    N().toast('분류: ' + clsName(c));
  }
  const clsPick = (id, p0) => {
    const p = Object.assign({ id }, p0);
    return N().gm()
      ? `<select class="pccls" data-pcls="${esc(id)}" title="시트 분류 — 폴더 묶기 · 지도 · 관계도 거르기에 써요">${clsL()
          .map(([c, n]) => `<option value="${c}" ${clsOf(p) === c ? 'selected' : ''}>${esc(n)}</option>`)
          .join(
            ''
          )}</select>${clsOf(p) === GSUB_CLS ? `<select class="pccls" data-pgsub="${esc(id)}" title="자질 칸 — 자동은 제작기 자질 중 가장 높은 것">${['', ...QS].map(q => `<option value="${q}" ${(QS.includes(p.gsub) ? p.gsub : '') === q ? 'selected' : ''}>${q ? esc(q) : '자동 (' + esc(gsubAuto(p) || '미정') + ')'}</option>`).join('')}</select>` : ''}`
      : `<span class="visb pccl" style="--c:${(clsL().find(x => x[0] === clsOf(p)) || clsL()[0])[2]}">${esc(clsName(clsOf(p)))}${clsOf(p) === GSUB_CLS && gsubOf(p) ? ' · ' + esc(gsubOf(p)) : ''}</span>`;
  };
  const pcs = () =>
    N()
      .list(K())
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  const PUB_PC = [
    ['bg', '배경 · 설정'],
    ['goal', '목표 · 동기'],
    ['bond', '인간관계'],
    ['style', '말투 · 겉모습'],
    ['note', '메모']
  ];
  /* 10-26 망령: 공개 칸 = 제작기 트레이너 프로필 「상세」(t.bio=[{k,v}]) 와 같은 칸. 제작기 트레이너가 있으면 거기에 바로 읽고 쓴다.
    제작기에 없는 노트 전용 시트는 이 시트 문서의 bio 에 두었다가 「⇪ 제작기로」 때 함께 보낸다. 예전 칸(bg · goal · bond · style · note / 제작기 rp)은 읽을 때 옮겨 온다 */
  const BIO_DEF = ['백스토리', '성격', '말투', '겉모습', '목표 · 동기', '인간관계', '선호하는 전법', '메모'],
    BIO_NPC = ['PL 이 아는 것'];
  const bioDef = npc => (npc ? BIO_DEF.concat(BIO_NPC) : BIO_DEF);
  const OLD2BIO = (npc, k) => ({ bg: '백스토리', goal: '목표 · 동기', bond: '인간관계', style: '말투', note: npc ? 'PL 이 아는 것' : '메모' })[k];
  function bioMerge(npc, bio, ...olds) {
    const L = (Array.isArray(bio) ? bio : []).filter(x => x && (x.k || x.v)).map(x => ({ k: String(x.k || '메모'), v: String(x.v || '') }));
    for (const o of olds)
      for (const k in o || {}) {
        const lab = OLD2BIO(npc, k);
        const v = String((o || {})[k] || '').trim();
        if (!lab || !v) continue;
        const e = L.find(x => x.k === lab);
        if (!e) L.push({ k: lab, v });
        else if (!e.v.trim()) e.v = v;
      }
    const D = bioDef(npc);
    for (const k of D) if (!L.some(x => x.k === k)) L.push({ k, v: '' });
    const o = k => {
      const i = D.indexOf(k);
      return i < 0 ? 99 : i;
    };
    return L.sort((a, b) => o(a.k) - o(b.k));
  }
  const oldOf = p => {
    const o = {};
    for (const k of ['bg', 'goal', 'bond', 'style', 'note']) if (p && p[k]) o[k] = p[k];
    return o;
  };
  /* 이 시트의 상세: 제작기 트레이너가 있으면 그것(+ 아직 안 옮긴 노트 칸), 없으면 노트 문서 */
  /* 10-30 망령 「칸이 너무 잡다하게 나눠져 있다 — 통합할 건 통합해서 큼직하게. 세분류는 눌렀을 때 입력 창 안에서」:
    시트에는 큰 칸 몇 개(묶음)만 — 인물 · 말과 싸움 · 목표 · 관계 · 메모(+ 직접 만든 항목) · 비밀(본인 · GM) · GM 메모. 묶음 ✎ = 그 안의 항목을 한 창에서 고친다.
    저장 자리는 그대로(제작기 「상세」 t.bio 의 항목 하나하나 · 비밀 = pcp 문서 · GM 메모 = sec 문서) */
  const BIO_GRP = [
    ['인물', ['백스토리', '성격', '겉모습']],
    ['말과 싸움', ['말투', '선호하는 전법']],
    ['목표 · 관계', ['목표 · 동기', '인간관계']],
    ['메모', ['메모', 'PL 이 아는 것']]
  ];
  const grpOf = k => {
    for (const [g, L] of BIO_GRP) if (L.includes(k)) return g;
    return '메모';
  };
  const sheetBio = (id, npc) => {
    const t = MK().trainer(id);
    const p = N().data(npc ? 'npc' : 'pc', id) || {};
    return t ? bioMerge(t.kind === 'npc' || npc, pend(p, t, 'bio') ? bioOver(t.bio, p.bio) : t.bio, t.rp, oldOf(p)) : bioMerge(npc, p.bio, oldOf(p));
  };
  const PUB_NPC = [
    ['bg', '정체 · 설정'],
    ['goal', '원하는 것 · 동기'],
    ['bond', '인간관계'],
    ['style', '말투 · 겉모습'],
    ['note', 'PL 이 아는 것']
  ];
  const PUB = () => (U.mode === 'npc' ? PUB_NPC : PUB_PC);
  const PRIV = [
    ['secret', '비밀 · 속마음'],
    ['plan', '꿍꿍이 · 계획']
  ];
  const canEditPc = id => N().gm() || (U.mode === 'pc' && N().me() === id);
  /* 11-12 08:02 망령 「포켓몬 1체만 숨기기 — 다른 플레이어에게만 안 보이게」: 제작기 포켓몬 문서 priv — GM · 그 PC 주인만 본다 */
  const monSee = (id, m) => !m || !m.priv || canEditPc(id);
  async function mkOwner() {
    try {
      const o = JSON.parse(localStorage.getItem('mkm_me') || 'null');
      if (!o || !o.secret) return '';
      const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('mkm:' + String(o.secret)));
      return [...new Uint8Array(b)]
        .map(x => x.toString(16).padStart(2, '0'))
        .join('')
        .slice(0, 24);
    } catch (e) {
      return '';
    }
  }
  const entOf = (name, id) =>
    N()
      .list('ents')
      .find(e => id && e.mk === id) ||
    N()
      .list('ents')
      .find(e => e.type === '인물' && e.title === name); /* 10-29: 항목의 「제작기 트레이너」 잇기가 먼저 */
  function render(el) {
    const G = N().gm();
    const L = pcs();
    const shut = U.sel === '~';
    const sel = shut ? '' : U.sel && N().data(K(), U.sel) ? U.sel : (L[0] || {}).id || '';
    U.sel = shut ? '~' : sel;
    /* 10-31 망령 「펼쳐 둔 학생 카드 접을 방법」: '~' = 접힘 */ const NPC = U.mode === 'npc';
    const nPc = N().list('pc').length,
      nNpc = N().list('npc').length;
    el.innerHTML = `<div class="toolbar"><h2>${NPC ? 'NPC 시트' : 'PC 시트'}</h2><span class="note">${NPC ? `NPC ${nNpc}명 · 새로 넣는 NPC 는 GM 에게만 보여요` : `PC ${nPc}명`} · 트레이너 · 포켓몬은 제작기 값(읽기 전용) · RP 칸은 여기서</span><span class="sp"></span>${G && L.some(p => Object.keys(oldOf(p)).length && MK().trainer(p.id)) ? `<button class="btn sm" data-p="bioall" title="예전 공개 칸(배경 · 목표 · 인간관계 · 말투 · 메모)을 제작기 트레이너 「상세」로 한 번에 옮겨요">↪ 예전 칸 → 제작기 상세</button>` : ''}${G && !NPC && N().skin && N().skin() === 'univ' && window.NT_MONED ? '<button class="btn sm pri" data-monnew="misag" title="제작기 「미사그 캠퍼스」 폴더에 새 트레이너를 만들고, 닫으면 PC 시트로 넣어요 (10-30)">＋ 새 학생</button>' : ''}${G && NPC && N().skin && N().skin() === 'univ' && window.NT_MONED ? '<button class="btn sm pri" data-monnew="misagnpc" title="제작기 「미사그 캠퍼스 / NPC」 폴더(🔒)에 새 NPC 를 만들고, 닫으면 NPC 시트(GM만)로 넣어요 (10-30)">＋ 새 NPC</button>' : ''}${G ? `<button class="btn sm pri" data-p="add">＋ ${NPC ? 'NPC' : 'PC'} (제작기에서)</button>` : ''}${!NPC && N().me() && !N().data('pc', N().me()) ? '<button class="btn sm pri" data-p="mine">내 PC 시트 만들기</button>' : ''}<button class="btn xs ghost" data-p="reload" title="이 노트 화면의 제작기 값만 다시 읽어요 (웹툴 방은 안 바뀜 — 웹툴로 보내려면 「⚔ 웹툴로」)">↻ 제작기 다시 읽기</button>${G ? omAll(L) : ''}</div>
   ${G ? mkBar() : ''}${L.length ? `<div class="split ${N().skin && N().skin() === 'univ' ? 'nside' : ''}"><div>${folds(L)}${sel ? `<div class="pcshut"><button type="button" class="btn xs ghost" data-pshut title="시트를 접어요. 카드를 다시 누르면 펼쳐져요">▴ 시트 접기</button></div>` + sheet(sel) : ''}</div>${N().skin && N().skin() === 'univ' ? '' : `<aside class="side">${sel ? sideInfo(sel) : ''}</aside>`}</div>` : `<div class="empty">아직 ${NPC ? 'NPC' : 'PC'} 가 없어요.${G ? ` 「＋ ${NPC ? 'NPC' : 'PC'}」로 제작기 트레이너를 골라 넣어요.` : ''}${!NPC && N().me() ? ' 「내 PC 시트 만들기」를 눌러요.' : ''}</div>`}`;
    el.addEventListener('click', e => {
      const pm = e.target.closest('[data-pm]');
      if (pm) {
        N().go(pm.dataset.pm === 'npc' ? 'npc' : 'pc');
        return;
      }
      const pf = e.target.closest('[data-pfold]');
      if (pf) {
        const f = foldGet();
        const c = pf.dataset.pfold;
        if (f[c]) delete f[c];
        else f[c] = 1;
        foldSet(f);
        N().render();
        return;
      }
      const en = e.target.closest('[data-goent]');
      if (en) {
        N().go('ents');
        setTimeout(() => window.NT_ENTS && NT_ENTS.select(en.dataset.goent), 0);
        return;
      }
      const me = e.target.closest('[data-mkent]');
      if (me) {
        mkEnt(me.dataset.mkent);
        return;
      }
      const pg = e.target.closest('[data-pmgo]');
      if (pg) {
        e.preventDefault();
        const t = document.getElementById('pm-' + pg.dataset.pmgo);
        if (t) {
          t.scrollIntoView({ behavior: 'smooth', block: 'start' });
          t.classList.add('flash');
          setTimeout(() => t.classList.remove('flash'), 900);
        }
        return;
      }
      if (e.target.closest('[data-pshut]')) {
        U.sel = '~';
        N().render();
        const fw = $('.pcfolds');
        if (fw) fw.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const c = e.target.closest('[data-pc]');
      if (c) {
        if (c.dataset.pc === U.sel) {
          U.sel = '~';
          N().render();
          return;
        }
        U.sel = c.dataset.pc;
        N().render();
        const sh = $('.pcsheet');
        if (sh) sh.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const b = e.target.closest('[data-p]');
      if (b) act(b.dataset.p, b);
    });
    /* 10-26 망령: 카드 끌어서 순서 바꾸기(GM) · 우클릭 · 길게 누르기 메뉴 */
    /* 10-30: 폴더마다 끌어서 순서 바꾸기 — 다른 폴더 순서는 그대로 두고 전체 순서를 다시 매긴다 */
    if (G) bindDrag($('.pcfolds', el));
    const fw = $('.pcfolds', el);
    if (fw) N().bindCtx(fw, '.pccard', c => ctxItems(c.dataset.id));
    el.addEventListener('change', e => {
      const s = e.target.closest('[data-pcls]');
      if (s) return setCls(s.dataset.pcls, s.value);
      const q = e.target.closest('[data-pgsub]');
      if (q) setGsub(q.dataset.pgsub, q.value);
    });
  }
  /* 10-29 망령: 시트 → 웹툴. 이어 둔 웹툴 방을 #r=<방>&add=<트레이너 id,…> 로 열면, 웹툴이 (GM 이면) 제작기에서 그 트레이너를 방 명단으로 가져온다 */
  const omRoom = () =>
    window.NT_LINK && NT_LINK.cur
      ? NT_LINK.cur()
      : (((N().ST.campInfo || {}).data || {}).om || {}).room || ''; /* 11-03 여러 방 — 이 브라우저에서 쓰는 방 */
  const omHref = ids => (window.NT_LINK ? NT_LINK.omUrl(omRoom()) + '&add=' + ids.map(encodeURIComponent).join(',') : '#');
  const omOne = id =>
    omRoom()
      ? `<a class="btn xs" href="${esc(omHref([id]))}" target="oremas" rel="noopener" title="이 트레이너를 이어 둔 웹툴 방 명단으로 보내요 (제작기 값 그대로)">⚔ 웹툴로</a>`
      : '';
  const omAll = L => {
    if (!omRoom()) return '';
    const ids = L.map(p => p.id).filter(id => MK().trainer(id));
    return ids.length
      ? `<a class="btn sm" href="${esc(omHref(ids))}" target="oremas" rel="noopener" title="이 탭의 시트 ${ids.length}명을 웹툴 방 명단으로 보내요 — 웹툴이 바뀌는 것(기술 · 포텐셜 · 구문 …)을 먼저 보여 주고 「적용」을 눌러야 바꿔요">⚔ 모두 웹툴로</a>`
      : '';
  };
  /* 10-29 망령: 이어 둔 제작기 폴더에서 아직 안 넣은 트레이너 */
  function mkBar() {
    const L = MK().linked();
    if (!L.length)
      return `<div class="mkbar off"><span>📁 제작기 폴더를 이으면 그 폴더에 만든 트레이너가 여기 바로 떠요</span><span class="sp"></span><button class="btn xs" data-p="mklink">폴더 잇기</button></div>`;
    const miss = MK().missing();
    const np = miss.filter(t => !MK().isNpc(t)).length,
      nn = miss.length - np;
    return `<div class="mkbar${miss.length ? ' new' : ''}"><span>📁 제작기 <b>${L.map(id => esc(MK().folderName(id))).join(' · ')}</b></span>${
      miss.length
        ? `<span class="mkmiss">${miss
            .slice(0, 8)
            .map(t => `<i title="${esc(t.name || '')}" style="${t.image ? `background-image:url('${cssu(t.image)}')` : ''}"></i>`)
            .join(
              ''
            )}</span><span>아직 안 넣은 트레이너 <b>${miss.length}명</b> <small class="dim">(${[np ? 'PC ' + np : '', nn ? 'NPC ' + nn : ''].filter(Boolean).join(' · ')})</small></span>`
        : '<span class="dim small">폴더의 트레이너가 모두 들어와 있어요</span>'
    }<span class="sp"></span>${miss.length ? '<button class="btn xs" data-p="add" title="이어 둔 폴더의 트레이너가 체크된 채로 열려요 — 넣을 사람만 골라요">골라 넣기</button><button class="btn xs pri" data-p="mksync">모두 넣기</button>' : ''}<button class="btn xs ghost" data-p="mklink">폴더 바꾸기</button>${N().gm() ? `<button class="btn xs ghost" data-p="mksup" title="웹툴 배틀 「+ 포켓몬」으로 도중에 부를 포켓몬이 든 제작기 폴더">🛟 지원 ${MK().support() ? esc(MK().folderName(MK().support())) : '폴더 없음'}</button>` : ''}</div>`;
  }
  async function mkSync() {
    await MK().load(true);
    const miss = MK()
      .missing()
      .sort((a, b) => (a._ord || 0) - (b._ord || 0));
    if (!miss.length) {
      N().render();
      return N().toast('넣을 트레이너가 없어요');
    }
    const n = { pc: N().list('pc').length, npc: N().list('npc').length };
    await N().putMany(
      miss.map(t => {
        const k = MK().isNpc(t) ? 'npc' : 'pc';
        return { kind: k, id: t.id, data: fromTrainer(t, { order: n[k]++ }), vis: k === 'npc' ? 'gm' : 'pub' };
      })
    );
    N().toast(`${miss.length}명을 넣었어요`);
    N().render();
  }
  function ctxItems(id) {
    const KD = K();
    const d = N().doc(KD, id);
    if (!d) return null;
    const p = d.data;
    const G = N().gm();
    const cur = d.vis || 'pub';
    const it = [];
    if (G) {
      [
        ['pub', '👥 모두에게'],
        ['gm', '🔒 GM만']
      ].forEach(([v, l]) =>
        it.push({
          t: l + (v === cur ? ' ✓' : ''),
          on: async () => {
            if (v === cur) return;
            await N().put(KD, id, N().clone(p), v);
            N().toast('공개 범위: ' + N().visLabel(v));
          }
        })
      );
      it.push('-');
      clsL().forEach(([c, n]) => it.push({ t: '분류: ' + n + (clsOf(p) === c ? ' ✓' : ''), on: () => setCls(id, c) }));
      it.push('-');
      if (clsOf(p) === GSUB_CLS) {
        const cur = QS.includes(p.gsub) ? p.gsub : '';
        ['', ...QS].forEach(q =>
          it.push({
            t: '자질 칸: ' + (q || '자동 (' + (gsubAuto(Object.assign({ id }, p)) || '미정') + ')') + (cur === q ? ' ✓' : ''),
            on: () => setGsub(id, q)
          })
        );
        it.push('-');
      }
    }
    if (canEditPc(id)) it.push({ t: '✎ 기본 칸 고치기', on: () => act('edit', { dataset: { id } }) });
    if (window.NT_FAV) it.push({ t: NT_FAV.has(KD, id) ? '★ 즐겨찾기에서 빼기' : '☆ 즐겨찾기', on: () => NT_FAV.toggle(KD, id, p.name || id) });
    if (G) {
      it.push('-');
      it.push({ t: '🗑 빼기', danger: true, on: () => act('del', { dataset: { id } }) });
    }
    return it;
  }
  /* 10-29 망령 「제작기에서 이름을 바꿔도 노트엔 처음 이름」: 제작기에 있는 트레이너는 이름 · 초상을 제작기 것으로 보인다 (노트 칸은 제작기가 없을 때 쓰는 사본) */
  /* 10-31 망령 「대학에서 바꾼 트레이너 포트가 어느 순간 제작기 원본으로 되돌아간다」「이름 · 메모 같은 트레이너 변경 사항도 다 비슷하니 전체 점검」:
    원인 = 고칠 때 이 브라우저에 제작기 사본이 아직 없거나(읽는 중 · 실패) 제작기에 못 쓰면 노트 칸에만 저장되고, 화면은 제작기 값을 먼저 보여서 나중에 제작기 값으로 돌아간다.
    → ① 고치기 전에 제작기를 읽고(act 첫머리), 상세는 제작기 문서를 직접 확인해 쓴다. ② 노트에서 바꾼 이름 · 초상 · 상세에는 바꾼 시각(nameAt · imageAt · bioAt)을 남기고 제작기에도 같은 시각을 쓴다.
    제작기 쪽 시각이 다르면 = 제작기에 아직 안 들어간 것 → 노트 값이 맞다(화면도 노트 값, maker.heal 이 제작기를 고친다). 같으면 그 뒤 제작기에서 바꾼 것 → 제작기 값 */
  /* 10-31: 노트 문서는 통째로 덮어쓴다 — 저장할 땐 이 브라우저 사본 말고 지금 DB 의 최신 문서를 바탕으로 (다른 사람이 막 고친 칸을 옛 값으로 되돌리지 않게) */
  const fresh = async (KD, id) => {
    try {
      const r = await N().DBS().get(N().ST.camp, N().ST.secret, KD, id);
      return (r && r.data) || N().data(KD, id) || {};
    } catch (e) {
      return N().data(KD, id) || {};
    }
  };
  const pend = (p, t, f) => !!(p && p[f + 'At']) && (!t || t[f + 'At'] !== p[f + 'At']);
  const nmOf = (p, t) => (pend(p, t, 'name') ? p.name || '' : (t && t.name) || (p && p.name) || '');
  const imOf = (p, t) => (pend(p, t, 'image') ? p.image || '' : (t && t.image) || (p && p.image) || '');
  const bioOver = (A, B) => {
    const L = (Array.isArray(A) ? A : []).map(x => ({ k: x.k, v: x.v }));
    for (const b of B || []) {
      if (!b || !b.k) continue;
      const e = L.find(x => x.k === b.k);
      if (e) e.v = b.v;
      else L.push({ k: b.k, v: b.v });
    }
    return L;
  };
  function card(p) {
    const t = MK().trainer(p.id) || {};
    const ms = MK()
      .mons(p.id)
      .filter(m => monSee(p.id, m));
    const img = imOf(p, t);
    const rk = t.ranks || {};
    return `<button type="button" class="pccard ${p.id === U.sel ? 'on' : ''}" data-pc="${esc(p.id)}" data-id="${esc(p.id)}" data-drag><span class="por" style="${img ? `background-image:url('${cssu(img)}')` : ''}"></span><span style="min-width:0;flex:1"><b>${esc(nmOf(p, t) || p.id)}</b><small class="dim">${esc(p.player || '')}${p.player && p.sub ? ' · ' : ''}${esc(p.sub || '')}</small><span class="rk">${['지시', '육성', '통솔', '능력'].map(k => `<span>${k} ${esc(rk[k] || '-')}</span>`).join('')}</span><span class="mons">${ms
      .slice(0, 6)
      .map(m => `<i title="${esc(m.name || '')}" style="${MK().img(m) ? `background-image:url('${cssu(MK().img(m))}')` : ''}"></i>`)
      .join('')}</span>${N().visBadge(p._vis, K(), p.id)}</span></button>`;
  }
  /* 상세 여러 항목 한꺼번에 저장: ch = {항목 이름: 값 | null(지우기)} — 제작기 트레이너면 그 「상세」, 아니면 이 시트 문서 */
  async function bioSave(id, ch) {
    const KD = K();
    const NPC = U.mode === 'npc';
    const DB0 = N().DBS();
    const curD = DB0.makerGet ? await DB0.makerGet('trainers', id).catch(() => null) : null;
    const t = curD;
    const set = L => {
      for (const [lab, v] of Object.entries(ch)) {
        const e = L.find(x => x.k === lab);
        if (v == null) {
          const i = L.indexOf(e);
          if (i >= 0) L.splice(i, 1);
        } else if (e) e.v = v;
        else L.push({ k: lab, v });
      }
      return L.filter(x => String(x.v || '').trim()).map(x => ({ k: x.k, v: x.v }));
    };
    if (t) {
      const DB = N().DBS();
      if (!DB.makerPut) throw new Error('이 화면에서는 제작기에 쓸 수 없어요');
      const doc = JSON.parse(JSON.stringify(curD.data || {}));
      const d = doc.data || doc;
      const p = N().data(KD, id) || {};
      const pb = pend(p, d, 'bio');
      d.bio = set(bioMerge(d.kind === 'npc' || NPC, pb ? bioOver(d.bio, p.bio) : d.bio, d.rp, oldOf(p)));
      if (pb) d.bioAt = p.bioAt;
      delete d.rp;
      delete d.rpAt;
      await DB.makerPut('trainers', id, doc);
      if (Object.keys(oldOf(p)).length && N().doc(KD, id)) {
        const np = Object.assign({}, p);
        for (const kk of ['bg', 'goal', 'bond', 'style', 'note']) delete np[kk];
        await N().put(KD, id, np);
      }
      await MK().load(true);
      N().render();
    } else {
      if (!N().doc(KD, id)) throw new Error('시트를 찾지 못했어요 — 새로고침해 주세요');
      await N().patch(KD, id, p => {
        p.bio = set(bioMerge(NPC, p.bio, oldOf(p)));
        p.bioAt = new Date().toISOString();
        for (const kk of ['bg', 'goal', 'bond', 'style', 'note']) delete p[kk];
      });
    }
  }
  /* 11-02 망령 「인물은 시트 칸에서 등록시킬 수도 있는 거지?」: 시트 → 항목 「인물」 (이름 · 소속 · 초상 · 분류 태그 · 제작기 트레이너 잇기 · 공개 범위는 시트와 같이) */
  async function mkEnt(id) {
    const KD = K();
    const p = N().data(KD, id) || {};
    const t = MK().trainer(id);
    const name = nmOf(p, t) || id;
    const had = entOf(name, id);
    if (!had) {
      const img = imOf(p, t) || '';
      const cls = clsOf(Object.assign({ id }, p));
      const nid = N().uid('e');
      await N().put(
        'ents',
        nid,
        {
          type: '인물',
          title: name,
          sub: p.sub || '',
          body: '',
          rows: [],
          tags: [clsName(cls)],
          teams: [],
          face: /^https?:\/\//.test(img) ? img : '',
          photo: '',
          at: [],
          mk: t ? id : '',
          created: Date.now(),
          order: N().list('ents').length
        },
        (N().doc(KD, id) || {}).vis || 'pub'
      );
      N().toast(`「${name}」을(를) 항목 인물로 넣었어요`);
      N().go('ents');
      setTimeout(() => window.NT_ENTS && NT_ENTS.select(nid), 0);
      return;
    }
    N().go('ents');
    setTimeout(() => window.NT_ENTS && NT_ENTS.select(had.id), 0);
  }
  function sheet(id) {
    const KD = K();
    const NPC = U.mode === 'npc';
    const p = N().data(KD, id) || {};
    const ent = entOf(nmOf(p, MK().trainer(id)), id);
    const t = MK().trainer(id);
    const ms = MK()
      .mons(id)
      .filter(m => monSee(id, m));
    const G = N().gm(),
      E = canEditPc(id);
    const priv = N().data('pcp', id) || {};
    const sec = N().data('sec', KD + ':' + id) || {};
    const img = imOf(p, t);
    const rk = (t && t.ranks) || {};
    const grpBox = (id, g, items, E, kind) => {
      const full = items.filter(x => String(x.v || '').trim()),
        emp = items.filter(x => !String(x.v || '').trim());
      const one = items.length === 1 && !items[0].k;
      return `<section class="rpbox rpg ${kind === 'priv' ? 'priv' : kind === 'gm' ? 'gm' : ''}" data-g="${esc(g)}"><h4><b>${esc(g)}</b>${kind === 'mk' ? ' <span class="visb" title="제작기 트레이너 프로필 「상세」와 같은 칸이에요">⇄ 제작기</span>' : kind === 'priv' ? ' <span class="visb pl">👤 본인 · GM</span>' : kind === 'gm' ? ' <span class="visb gm">🔒 GM</span>' : ''}<span class="sp"></span>${
        E
          ? `<button class="btn xs ghost" data-p="editgrp" data-id="${esc(id)}" data-g="${esc(g)}" data-gk="${kind}" title="${esc(
              items
                .map(x => x.k)
                .filter(Boolean)
                .join(' · ') || g
            )} 고치기">✎ 고치기</button>`
          : ''
      }</h4>
    ${one ? `<div class="pre rpgv">${esc(items[0].v || '') || '<span class="dim">—</span>'}</div>` : `${full.map(x => `<div class="rpgi"><h5>${esc(x.k)}</h5><div class="pre">${esc(x.v)}</div></div>`).join('')}${emp.length ? `<div class="rpge">${full.length ? '' : '<span class="dim">아직 비어 있어요 · </span>'}${emp.map(x => `<span>${esc(x.k)}</span>`).join('')}</div>` : ''}`}</section>`;
    };
    const heroIn = `<span class="por" style="${img ? `background-image:url('${cssu(img)}')` : ''}"></span><div style="flex:1;min-width:200px"><div class="row"><h2>${esc(nmOf(p, t) || id)}</h2>${window.NT_FAV ? NT_FAV.btn(KD, id, nmOf(p, t) || id) : ''}${N().visBadge((N().doc(KD, id) || {}).vis, KD, id)}${window.NT_HIST ? NT_HIST.btn(KD, id) : ''}${clsPick(id, p)}${ent ? `<button class="btn xs ghost" data-goent="${esc(ent.id)}" title="항목(인물)으로">📇 항목</button>` : G ? `<button class="btn xs ghost" data-mkent="${esc(id)}" title="이 시트로 항목 「인물」을 만들어요 — 항목 탭에서 학생증 · 교원증 카드로 보여요">📇 항목 만들기</button>` : ''}${t && window.NT_MONED && NT_MONED.locked && (E || !NT_MONED.locked(t)) ? `<button class="btn xs ghost" data-moned="" data-id="${esc(id)}" data-sec="tcard" data-ro="1" title="제작기 「트레이너 한 장 요약」 — 자질 · 고유 · 파티 · 필드 · 기능 확장 (PNG 저장 · 디코로)">▤ 한 장 요약</button>` : ''}<span class="sp"></span>${E ? `<button class="btn xs" data-p="edit" data-id="${esc(id)}">기본 칸 고치기</button>` : ''}${window.NT_PHONE && !(N().skin && N().skin() === 'univ') ? NT_PHONE.btn(id) : ''}${G && t ? omOne(id) : ''}${E ? `<button class="btn xs ghost" data-p="tomk" data-id="${esc(id)}" title="이 시트의 이름 · 초상 · 종류를 제작기 트레이너로 보내요${t ? '' : ' (제작기에 새로 만들어요)'}">⇪ 제작기로</button>` : ''}${E && t && window.NT_MONED ? `<button class="btn xs" data-moned="" data-id="${esc(id)}" title="이 트레이너를 제작기 화면 그대로 노트 안에서 고쳐요 (자질 · 포인트 · 포켓몬 전부)">✎ 제작기로 고치기</button>` : ''}${E && t ? `<button class="btn xs ghost" data-p="frommk" data-id="${esc(id)}" title="제작기의 이름 · 초상을 이 시트로 다시 가져와요 (상세 칸은 늘 제작기와 같아요)">⇩ 제작기에서</button>` : ''}${G ? `<button class="btn xs ghost danger" data-p="del" data-id="${esc(id)}">빼기</button>` : ''}</div>
    <div class="dim">${esc(p.player ? '플레이어 · ' + p.player : '')}${p.sub ? (p.player ? ' · ' : '') + esc(p.sub) : ''}</div>
    ${(() => {
      const at = (p.at || []).map(x => (N().data('spots', x) ? { id: x, n: N().data('spots', x).name } : null)).filter(Boolean);
      return at.length ? `<div class="small pcat">📍 지금 ${at.map(x => `<b>${esc(x.n || '')}</b>`).join(' · ')}</div>` : '';
    })()}
    ${t ? `<div class="rk">${['지시', '육성', '통솔', '능력'].map(k => `<span>${k}<b>${esc(rk[k] || '-')}</b></span>`).join('')}</div><div class="small dim">제작기 시트 · ${esc(t.kind === 'npc' ? 'NPC' : 'PC')}${t.folder ? ' · ' + esc(MK().folderName(t.folder)) : ''} <a href="${esc((window.NT_CONFIG || {}).makerUrl || '#')}" target="_blank" rel="noopener">제작기에서 열기</a></div>` : `<div class="small dim">제작기에 이 id 의 트레이너가 없어요 — 노트에서만 쓰는 시트${E ? ' · 「⇪ 제작기로」로 제작기에 만들 수 있어요' : ''}</div>`}
    ${ms.length ? `<div class="party">${ms.map(m => `<a class="mon" href="#pm-${esc(m.id)}" data-pmgo="${esc(m.id)}">${monPic(m)}${esc(m.name || '')}</a>`).join('')}</div>` : ''}</div>`;
    const UNIV = N().skin && N().skin() === 'univ';
    const X = window.NT_UNIV;
    /* 10-29 망령: 대학 — 학생증 오른쪽 = 자질 메모 · 기본 · 고유 포텐셜, 아래 = 휴대폰 · 덱 */
    const side = UNIV
      ? `${heroIn}${(() => {
          const a = memoSec(t) + ptSec(id, t, ms, E, 'gauge'),
            b = X && t ? X.uniqSec(id, t, E) : '',
            od = X && X.ordSec && t ? X.ordSec(id, t, E) : [];
          return a || b || od.length
            ? `<div class="idinfo">${a ? `<div class="idcol">${a}</div>` : ''}${b ? `<div class="idcol">${b}</div>` : ''}${od.join('')}</div>`
            : '';
        })()}`
      : heroIn;
    const low = UNIV
      ? (window.NT_PHONE && NT_PHONE.panel ? NT_PHONE.panel(id) : '') + (X && t ? X.deckSec(id, t, E) : '')
      : X && t
        ? X.uniqSec(id, t, E) + X.deckSec(id, t, E)
        : '';
    return `<div class="pcsheet" style="margin-top:14px">${UNIV ? idHero(id, p, t, rk, img, NPC, side) : `<div class="hero">${heroIn}</div>`}
   ${low ? `<div class="uxrow ${UNIV ? 'ulow' : ''}">${low}</div>` : ''}
   ${UNIV ? ptSec(id, t, ms, E, 'mons') : ''}
   ${UNIV && t ? '' : partySec(t, ms, E && !!t)}   <!-- 11-07 망령 「파티 서머리랑 포켓몬 카드 합쳐도」: 미사그는 ptSec('mons') 가 서머리 + 카드를 한 묶음으로 -->
   <div class="rpgrid rpgrp">${(() => {
     const L = sheetBio(id, NPC);
     return BIO_GRP.map(([g]) =>
       grpBox(
         id,
         g,
         L.filter(x => grpOf(x.k) === g),
         E,
         t ? 'mk' : ''
       )
     ).join('');
   })()}${
     !NPC && (E || G)
       ? grpBox(
           id,
           '비밀',
           PRIV.map(([k, l]) => ({ k: l, v: priv[k] || '' })),
           E,
           'priv'
         )
       : ''
   }${G ? grpBox(id, NPC ? 'GM 메모 · 숨기는 것' : 'GM 메모', [{ k: '', v: sec.t || '' }], true, 'gm') : ''}</div>
   <div class="rpbox" style="margin-top:10px"><h4>세션 기록<span class="sp"></span>${E ? `<button class="btn xs ghost" data-p="logadd" data-id="${esc(id)}">＋ 기록</button>` : ''}</h4><div class="sesslog">${
     (p.log || [])
       .slice()
       .reverse()
       .map(
         (x, i) =>
           `<div class="ent"><b>${esc(x.s || '')}</b>${esc(x.t || '')}${E ? ` <button class="linkbtn small" data-p="logdel" data-id="${esc(id)}" data-i="${(p.log || []).length - 1 - i}">지우기</button>` : ''}</div>`
       )
       .join('') || '<span class="dim small">세션마다 한 줄씩 남겨요</span>'
   }</div></div></div>`;
  }
  /* 10-29 망령: 꾸밈 「대학」 — PC 시트 머리를 학생증(NPC 는 교직원증)으로. 버튼 · 파티 · 제작기 안내는 오른쪽(heroIn 그대로) */
  const CREST =
    '<svg viewBox="0 0 40 46" aria-hidden="true"><path d="M20 2 37 8v14c0 11-7.5 18.5-17 22C10.5 40.5 3 33 3 22V8Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M11 16h18v14H11z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M20 16v14M11 16c3-2 6-2 9 0 3-2 6-2 9 0" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="20" cy="9.5" r="2.2" fill="currentColor"/></svg>';
  /* 11-15 망령 「바꾸는 건 NPC 만」: PC 학생증은 예전 그대로(2026-0000 · 2026학년도), NPC 시트만 기수-번호 · 1787학년도 */
  const stuNo = (id, kind, pc) =>
    !pc && window.NT_IDNO
      ? NT_IDNO(id, kind)
      : (() => {
          let h = 7;
          for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
          return '2026-' + String(h % 10000).padStart(4, '0');
        })();
  /* 11-07 망령 「사망 · 실종 두 개」 · 「학생증 · 교직원증 … 몇 개 더 — 학생증 고치기에서 바꿀 수 있게」: p.idKind(증 종류) · p.idStat(dead | miss). 종류 표는 ents_ui NT_IDKS 와 같이 쓴다 */
  const IDKS0 = {
    stu: ['학생증', 'STUDENT ID', '소속', '학번', '총장'],
    staff: ['교직원증', 'STAFF', '직위', '번호', '교무'],
    gen: ['신분증', 'IDENTIFICATION', '소속', '번호', '확인']
  };
  const IDKS = () => window.NT_IDKS || IDKS0,
    IDST = () => window.NT_IDST || { dead: ['사망', 'DECEASED'], miss: ['실종', 'MISSING'] };
  const idKindOf = (p, npc) => {
    const k = p && p.idKind;
    return k && IDKS()[k] ? k : npc ? 'staff' : 'stu';
  };
  const lab = k =>
    /^(staff|res)$/.test(k)
      ? ['연구실', '담당 과목']
      : k === 'visit'
        ? ['방문 목적', '안내자']
        : k === 'alum'
          ? ['현재 소속', '동아리']
          : ['기숙사', '동아리'];
  function idHero(id, p, t, rk, img, npc, heroIn) {
    const name = nmOf(p, t) || id;
    const ini = esc([...String(name)][0] || '?');
    const ed = canEditPc(id);
    const kk = idKindOf(p, npc),
      K = IDKS()[kk];
    const st = IDST()[p.idStat] ? p.idStat : '';
    const S = st ? IDST()[st] : null;
    const LB = lab(kk);
    return `<div class="hero idwrap"><div class="idcard idk-${kk} ${kk === 'staff' ? 'staff' : ''} ${st ? 'ids-' + st : ''} ${ed ? 'ided' : ''}" aria-label="${K[0]}${S ? ' · ' + S[0] : ''}"${ed ? ` data-p="idedit" data-id="${esc(id)}" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();this.click()}" title="눌러서 ${K[0]} 칸 고치기 (종류 · 상태 · 이름 · 소속 · 번호 · 담당 · 자질 · 사진 · 기재 사항)"` : ''}>
   <div class="idc-head"><i class="idc-crest">${CREST}</i><div class="idc-org"><b>MISAG UNIVERSITY</b><small>미사그 대학교</small></div><span class="idc-kind">${K[0]}<small>${K[1]}</small></span></div>
   <div class="idc-body"><span class="idc-photo ${img ? '' : 'noimg'}" style="${img ? `background-image:url('${cssu(img)}')` : ''}">${img ? '' : ini}</span>
    <dl class="idc-f"><dt>성명</dt><dd class="idc-name">${esc(name)}</dd><dt>${K[2]}</dt><dd>${esc(p.sub || '—')}</dd><dt>${K[3]}</dt><dd class="idc-no">${esc(p.stuNo || stuNo(id, kk, !npc))}</dd>${npc ? '' : `<dt>담당</dt><dd>${esc(p.player || '—')}</dd>`}</dl></div>
   ${t ? `<div class="idc-rk">${['지시', '육성', '통솔', '능력'].map(k => `<span><small>${k}</small><b>${esc(rk[k] || '-')}</b></span>`).join('')}</div>` : ''}
   ${(() => {
     /* 10-29 망령 「학생증 지시 체계까지 라인 맞도록 세로로 늘려서 뭔가 적을만한 걸」: 기재 사항 (기숙사 · 동아리 · 한마디 · 비고) — 남는 높이는 줄 친 비고 칸이 채운다 */
     const L = [
       [LB[0], p.dorm],
       [LB[1], p.club],
       ['한마디', p.motto]
     ];
     return `<div class="idc-ex"><h5>기재 사항<small>${npc ? 'REMARKS' : 'REMARKS'}</small></h5><dl class="idc-exf">${L.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v || '') || '<span class="idc-blank">—</span>'}</dd>`).join('')}</dl><div class="idc-note"><span class="idc-nl">비고</span>${esc(p.idNote || '')}</div></div>`;
   })()}
   <div class="idc-foot"><span class="idc-bar" aria-hidden="true"></span><span class="idc-yr">${npc && window.NT_IDYEAR ? NT_IDYEAR() : 2026}학년도</span><span class="idc-seal" aria-hidden="true">${S ? S[0] : kk === 'stu' ? '미사그<br>대학인' : esc(K[4])}</span></div>${st === 'dead' ? `<span class="idc-st dead" aria-hidden="true">${window.NT_SPLAT ? NT_SPLAT() : ''}<span class="idc-stamp">${S[0]}<small>${S[1]}</small></span></span>` : st ? `<span class="idc-st ${st}" aria-hidden="true"><span class="idc-stamp">${S[0]}<small>${S[1]}</small></span></span>` : ''}
  </div><div class="idside">${heroIn}</div></div>`;
  }
  const T2C = {
    '노말': '#9aa',
    '불꽃': '#f08030',
    '물': '#6890f0',
    '풀': '#78c850',
    '전기': '#f8d030',
    '얼음': '#98d8d8',
    '격투': '#c03028',
    '독': '#a040a0',
    '땅': '#e0c068',
    '비행': '#a890f0',
    '에스퍼': '#f85888',
    '벌레': '#a8b820',
    '바위': '#b8a038',
    '고스트': '#705898',
    '드래곤': '#7038f8',
    '악': '#705848',
    '강철': '#b8b8d0',
    '페어리': '#ee99ac'
  };
  /* 11-07 망령 「알그룹도 타입처럼 꾸며줘」: 알그룹마다 색 (모르는 이름은 글자로 색을 정한다) · 알 모양 둥근 칩 */
  const EGC = {
    '괴수': '#7a5a3a',
    '수중1': '#3a86c8',
    '수중2': '#2b6aa8',
    '수중3': '#1f4f86',
    '벌레': '#8aa13a',
    '비행': '#7d8fd8',
    '육상': '#b07a3c',
    '요정': '#e07fae',
    '식물': '#4f9a4a',
    '인간형': '#c46a4a',
    '광물': '#8a8274',
    '부정형': '#7a5aa0',
    '메타몽': '#a07ac0',
    '드래곤': '#5a4ac8',
    '미발견': '#5c5c5c'
  };
  const egCol = x => {
    const k = String(x).replace(/\s+/g, '');
    if (EGC[k]) return EGC[k];
    let h = 0;
    for (const c of k) h = (h * 31 + c.charCodeAt(0)) % 360;
    return `hsl(${h} 38% 42%)`;
  };
  const egChip = x =>
    `<em class="egch" style="background:${egCol(x)}"><svg viewBox="0 0 10 12" aria-hidden="true"><path d="M5 .6C2.6.6.8 4.4.8 7.2a4.2 4.2 0 0 0 8.4 0C9.2 4.4 7.4.6 5 .6z" fill="currentColor"/></svg>${esc(x)}</em>`;
  const tchip = t => (t && t !== '-' ? `<em class="tch" style="background:${T2C[t] || '#666'}">${esc(t)}</em>` : '');
  /* ---------- 10-31 망령 「포텐셜이랑 기술 UI 개선 좀 하자」: 기술 = 카드(타입 띠 · 분류 · 위력 · 명중 · 효과 두 줄), 포텐셜 = 분류 색 띠 카드(효과 글 꾸밈) ----------
    제작기 기술 표 줄: [5] 타입 · [6] 분류 · [7] 위력 · [8] 명중(0 = 필중) · [9] 범위 · [10] 접촉 · [11] 우선도 · [13] 효과 */
  const fxT = s => (window.NT_UNIV && window.NT_UNIV.fx ? window.NT_UNIV.fx(s) : esc(brN(s)));
  const CLS = { '물리': 'ph', '특수': 'sp', '변화': 'st' };
  /* 11-07 망령 「카드 기술 쪽도 기본은 켜 놓되 클릭해서 접어 둘 수 있게」: 기술 묶음 = details(기본 펼침). 접은 카드는 이 브라우저에 기억(nt_mvfold) */
  const MVF = (() => {
    try {
      return new Set(JSON.parse(localStorage.getItem('nt_mvfold') || '[]'));
    } catch (e) {
      return new Set();
    }
  })();
  if (!window._ntMvFold) {
    window._ntMvFold = 1;
    document.addEventListener(
      'toggle',
      e => {
        const d = e.target;
        if (!d || !d.matches || !d.matches('details[data-mvk]')) return;
        const k = d.dataset.mvk;
        if (d.open) MVF.delete(k);
        else MVF.add(k);
        try {
          localStorage.setItem('nt_mvfold', JSON.stringify([...MVF].slice(-300)));
        } catch (x) {}
      },
      true
    );
  }
  /* 11-08 망령 「개별로 기술 고쳤는데 여기엔 반영이 안 되네」: 제작기 시트 「이 포켓몬만」(p.moves[i].ov = {type,cat,pow,acc,prio,range,contact,eff})을 DB 기술 줄 위에 덮는다 — 빈 칸은 DB 를 따름 (웹툴 import.js withOv 와 같은 규칙). DB 에 없는 기술도 덮은 값이 있으면 그것으로 */
  function mvRow(x) {
    const r0 = MK().move(x && x.name);
    const o = x && x.ov && typeof x.ov === 'object' ? x.ov : null;
    const has = k => !!o && o[k] != null && String(o[k]).trim() !== '' && (['pow', 'acc', 'prio'].includes(k) ? !isNaN(+o[k]) : true);
    if (!o || !['type', 'cat', 'pow', 'acc', 'prio', 'range', 'contact', 'eff'].some(has)) return { r: r0, ov: false };
    const r = r0 ? r0.slice() : [];
    if (has('type')) r[5] = String(o.type).trim();
    if (has('cat')) r[6] = String(o.cat).trim();
    if (has('pow')) r[7] = String(+o.pow);
    if (has('acc')) r[8] = String(+o.acc);
    if (has('range')) r[9] = String(o.range).trim();
    if (has('contact')) r[10] = String(o.contact).trim();
    if (has('prio')) r[11] = String(+o.prio);
    if (has('eff')) r[13] = String(o.eff);
    return { r, ov: true };
  }
  /* 11-28 망령 「결정력 계산기도 · 세션 노트쪽 시트에도 · 기술 아래에 띄워주는 식으로」: 제작기 js/power.js 를 같이 씀 */
  function powCtx(m, X) {
    return { base: X.bs, lv: X.lv, ivs: m.ivs, add: m.statAdd, cp: m.statCp, types: X.types, ability: m.ability };
  }
  function powLine(PO, r) {
    const D = PO && r && window.MKM_POWER ? window.MKM_POWER.calc(PO, r) : null;
    return D
      ? `<div class="mvc-pw" title="결정력 = ${esc(D.why)}"><small>결정력</small><b>${D.v.toLocaleString()}</b><em>${esc(D.why)}</em></div>`
      : '';
  }
  function moveGrid(mv, key, SE, PO) {
    if (!mv.length) return '';
    const k = key ? String(key) : '';
    return `<details class="mvp mvfold" ${k ? `data-mvk="${esc(k)}"` : ''} ${k && MVF.has(k) ? '' : 'open'}><summary class="mvp-h"><span>기술</span><small>${mv.length}</small><em class="mvp-tg" aria-hidden="true"></em></summary><div class="mvg">${mv
      .map(x => {
        const { r, ov } = mvRow(x);
        const ty = r && r[5] && r[5] !== '-' ? r[5] : '';
        const cl = r ? String(r[6] || '') : '';
        const pw = r && +r[7] ? r[7] : '—',
          ac = r ? (+r[8] ? r[8] : cl === '변화' ? '—' : '필중') : '—';
        const pr = r && +r[11] ? (+r[11] > 0 ? '+' : '') + r[11] : '';
        const eff = r ? brN(r[13] || '') : '';
        return `<article class="mvc"${SE && x._i != null ? SE('mv.' + x._i, '눌러서 이 기술 고치기 (제작기 기술 탭)') : ''} style="--tc:${T2C[ty] || '#8f7b52'}"><div class="mvc-h">${ty ? tchip(ty) : ''}<b title="${esc(x.name)}">${esc(x.name)}</b>${x.half ? '<small class="mvc-half" title="자속 기술 할인">할인</small>' : ''}${ov ? '<small class="mvc-half" title="이 포켓몬만 덮어쓴 기술 (제작기 시트 「이 포켓몬만」)">개별</small>' : ''}${cl ? `<span class="mvc-cl c-${CLS[cl] || 'st'}">${esc(cl)}</span>` : ''}</div>
    ${r ? `<div class="mvc-n"><span><small>위력</small><b>${esc(pw)}</b></span><span><small>명중</small><b>${esc(ac)}</b></span>${r[9] && r[9] !== '-' ? `<span><small>범위</small><b>${esc(r[9])}</b></span>` : ''}${pr ? `<span><small>우선</small><b>${esc(pr)}</b></span>` : ''}${r[10] === 'O' ? '<span class="mvc-ct" title="접촉 기술">접촉</span>' : ''}</div>${powLine(PO, r)}${eff ? `<p class="mvc-e" title="${esc(eff)}">${fxT(eff)}</p>` : ''}` : MK().dbReady() ? '<p class="mvc-e dim">기술 표에 없는 이름이에요</p>' : '<p class="mvc-e dim">기술 표를 불러오는 중이에요…</p>'}</article>`;
      })
      .join('')}</div></details>`;
  }
  const PKC = {
    '역할': '#8f1a26',
    '분류': '#3c5878',
    '종족': '#2e6b45',
    '속별': '#1f6f72',
    '특권': '#a07a1e',
    '전용': '#5b2a6e',
    '특성': '#3f9a5a',
    '소지품': '#6b5d44',
    '계제': '#7a4a1c'
  };
  const pkc = k => {
    for (const [n, c] of Object.entries(PKC)) if (String(k).includes(n)) return c;
    return '#6a6f7a';
  };
  function potGrid(list, SE) {
    if (!list.length) return '';
    return `<section class="mvp"><h5 class="mvp-h"><span>포텐셜</span><small>${list.length}</small></h5><div class="ptg">${list.map(x => `<article class="ptc"${SE && x.sec ? SE(x.sec, '눌러서 이 포텐셜 고치기') : ''} style="--kc:${x.c || pkc(x.k)}"><div class="ptc-h"><span class="ptc-k">${esc(x.k || '포텐셜')}</span><b>${esc(x.n)}</b></div>${x.e ? `<div class="ptc-e">${fxT(x.e)}</div>` : '<div class="ptc-e dim">효과 글이 없어요</div>'}</article>`).join('')}</div></section>`;
  }
  /* 10-26 망령: 파티 = 제작기 시트 그대로 (레벨 · 타입 · 종족치 · 특성 · 소지품 · 기술 · 전용 · 포텐셜) */
  const monPic = m => {
    const u = MK().img(m);
    return `<i class="${u ? '' : 'noimg'}" style="${u ? `background-image:url('${cssu(u)}')` : ''}">${u ? '' : esc([...(m.name || '?')][0] || '?')}</i>`;
  };
  const brN = v =>
    String(v == null ? '' : v)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/\\n/g, '\n');
  const STL = ['HP', '공격', '방어', '특공', '특방', '스피드'];
  function partySec(t, ms, E) {
    if (!ms.length) return '';
    if (!MK().dbReady())
      MK()
        .db()
        .then(() => N().render());
    return `<div class="rpbox pty" style="margin-top:10px"><h4>파티 ${ms.length}체 <small class="dim">제작기 값${E ? ' · ✎ 로 고치면 제작기로' : ' · 읽기 전용'}${t ? '' : ' · 제작기에 없는 트레이너'}</small></h4>${t && t.id && window.NT_FLD ? NT_FLD.chips(t, 't', t.id, '', E) : ''}<div class="ptygrid">${ms.map(m => monCard(t || {}, m, E)).join('')}</div></div>`;
  }
  /* 11-07 망령 「페그오 카드 디자인 괜찮네 — 알그룹은 칩, 전용은 특성 아래, 종족치는 랭크 위 · 값 아래 · 미사그도 이 카드로 테마에 맞게」
    o: {univ:미사그 양피지 카드, aw:각성체(대가 · 보조)} — 미사그는 별명 · 종 이름 · 각성 표시 · 「▤ 한 장 보기」까지 */
  function monCard(t, m, ED, o) {
    o = o || {};
    const X = monInfo(t, m);
    const E = X.E;
    const bu = X.bu,
      b0 = X.b0,
      bs = X.bs;
    const kindOf = i => String((E.kinds || [])[i] || (m.potKind || [])[i] || '').replace(/^\d+(\.\d+)*\.\s*/, '');
    const effOf = i => brN((E.pots || [])[i] || (m.potEff || [])[i] || '');
    /* 11-09 망령 「카드에서도 이름 · 레벨 · 프라이드 · 타입 · 알그룹 · 역할 / 종족치 / 특성 / 전용 / 소지품 / 기술 / 포텐셜 — 그 자리를 누르면 고치게」: data-mesec → mon_ed.js 가 제작기 한 장을 그 칸으로 연다 */
    const SE =
      ED && t.id && window.NT_MONED
        ? (sec, tip) => ` data-mesec="${esc(sec)}" data-id="${esc(t.id)}" data-pid="${esc(m.id)}" title="${esc(tip)}"`
        : null;
    const line = (lab, name, eff, cls, at) =>
      `<div class="pml ${cls || ''}"${at || ''}><span class="pmk">${lab}</span>${cls === 'it' ? MK_ITEMICON.html(name) : ''}<b>${esc(name)}</b>${eff ? `<div class="pme pre">${esc(brN(eff))}</div>` : ''}</div>`;
    const eg = [m.egg1, m.egg2].filter(x => x && x !== '-');
    const fm = (m.forms || []).filter(f => f && f.name);
    const c1 = T2C[X.types[0]] || '#8f7b52',
      c2 = T2C[X.types[1]] || c1;
    const aw = o.aw && isAw(m);
    /* 11-07 망령 「각성체도 PL 도 임명한 역할 체크해서 칩에 역할 뜨게」: 분류가 「역할」인 포텐셜(제작기 roleOf 와 같이 — 분류가 비면 1번 칸) */
    let roleI = -1;
    const role = (() => {
      let i = (m.pots || []).findIndex((n, k) => n && /역할/.test(kindOf(k)));
      if (i < 0 && (m.pots || [])[0] && !kindOf(0)) i = 0;
      roleI = i;
      const n =
        i < 0
          ? ''
          : String(m.pots[i] || '')
              .replace(/[『』]/g, '')
              .trim();
      return n && n !== '역할 포텐셜' && n !== '-' ? n : '';
    })();
    const RFC = [
      ['서포터|어시스트|옵저버|힐러', '#b08800'],
      ['블로커|탱커', '#2b6cb4'],
      ['러너|닌자', '#2e8a4f'],
      ['에이스', '#7a3a96'],
      ['와일드|보스', '#7a5a3a'],
      ['어태커|어쌔신', '#c8362b'],
      ['타이트', '#8a4b2a']
    ];
    const rc = role ? (RFC.find(([re]) => new RegExp(re).test(role)) || [])[1] || '#5b4a2a' : '';
    /* 11-15 03:40 망령 「줄 늘리지 말고 필드 전개 넣기 오른쪽에」: 대기 · 서브 단추를 필드 전개 줄(.fldrow) 오른쪽 끝에 끼운다 — 그 줄이 없을 때만 고치기 줄로 */
    const FB = (() => {
      let h = window.NT_FLD && t.id ? NT_FLD.chips(m, 'p', m.id, t.id, ED) : '';
      let inn = false;
      if (o.bench && h.indexOf('class="fldrow"') >= 0) {
        const k = h.lastIndexOf('</div></div>');
        if (k >= 0) {
          h = h.slice(0, k) + `<span class="pmbnc">${o.bench}</span>` + h.slice(k);
          inn = true;
        }
      }
      return { h, in: inn };
    })();
    return `<div class="pmc ${o.univ ? 'u' : ''} ${aw ? 'aw ' + (m.awaken === 'free' ? 'free' : 'sub') : ''} ${aw && o.awd ? 'awd' : ''} ${m.bench ? 'bench' : ''}" id="pm-${esc(m.id)}" style="--c1:${c1};--c2:${c2}">
   ${o.priv ? `<span class="pmbns">${o.priv}</span>` : ''}<div class="pmh">${monPic(m)}<div class="pmt"${SE ? SE('head', '눌러서 이름 · 레벨 · 프라이드 · 타입 · 알그룹 · 크기 고치기') : ''}><div class="pmnr"><b class="pmn">${esc(m.nick || m.name || '(이름 없음)')}</b>${m.nick ? `<small class="pmsp" title="종 이름">${esc(m.name || '')}</small>` : ''}${gGlyph(m.gender)}${m.partner ? '<small class="pmb star">★ 파트너</small>' : ''}${aw ? `<small class="pmb aw">${AWL[m.awaken]}</small>` : ''}${m.bench ? '<small class="pmb" title="대기(벤치) — 통솔점 · 【1/시】 · 기술점 셈에서 빠져요">대기</small>' : ''}</div>
    <div class="pmrow"><span class="pmlv">Lv ${X.lv}</span>${X.pride ? `<span class="pmb pr">프라이드 ${esc(X.pride)}</span>` : ''}<span class="pmtys">${X.types.map(tchip).join('')}</span>${m.tera && m.tera !== '-' ? `<small class="pmb">테라 ${esc(m.tera)}</small>` : ''}${sizeChip(m)}</div>
    ${
      eg.length || fm.length || role
        ? `<div class="pmrow pmeg" title="알그룹">${role ? `<span class="pmrole" style="--rc:${rc}" title="역할 포텐셜"${SE && roleI >= 0 ? SE('pot.' + roleI, '눌러서 역할 포텐셜 고치기') : ''}>${esc(role)}</span>` : ''}${eg.map(egChip).join('')}${
            fm.length
              ? `<small class="dim" title="${esc(
                  fm
                    .map(f => {
                      const ty = [f.t1, f.t2].filter(v => v && v !== '-');
                      const P = (f.pots || []).filter(x => x && x.name).map(x => x.name),
                        M = (f.mvs || []).filter(x => x && x.to).map(x => (x.from ? x.from + '→' : '+') + x.to);
                      return (
                        (f.name || '폼') +
                        ' (' +
                        (f.kind || '폼체인지') +
                        ')' +
                        (ty.length ? ' · ' + ty.join('/') : '') +
                        (f.ability ? ' · 특성 ' + f.ability : '') +
                        (P.length ? ' · 포텐셜 ' + P.join(', ') : '') +
                        (M.length ? ' · 기술 ' + M.join(', ') : '')
                      );
                    })
                    .join('\n')
                )}">폼 ${fm.map(f => esc(f.name)).join(' · ')}</small>`
              : ''
          }</div>`
        : ''
    }${condChips(m)}${healBtn(t, m, ED)}</div></div>
   ${o.strip || ''}
   <div class="pmst"${SE ? SE('stat', '눌러서 종족치 고치기') : ''}>${STL.map((l, i) => {
     const v = +bs[i] || 0,
       g = grd(bs[i]),
       up = bu && bu[i] !== b0[i];
     return `<span class="${gcls(g)} ${up ? 'up' : ''}" title="${l} ${v || '-'} · ${g}${up ? ` (포텐셜로 ${b0[i]} → ${bu[i]})` : ''}"><small>${l}</small><em>${esc(g)}</em><b>${v || '-'}${up ? '<sup>▲</sup>' : ''}</b></span>`;
   }).join('')}<span class="tot"><small>합</small><em>${X.tot || '-'}</em><b>&nbsp;</b></span></div>
   ${m.ability ? line('특성', m.ability, E.ab || (MK().abil(m.ability) || [])[2] || '', 'ab', SE && SE('ab', '눌러서 특성 고치기')) : ''}${X.ex.map(x => line('전용', '『' + String(x.name).replace(/[『』]/g, '') + '』', x.eff || '', 'ex', (SE ? SE('ex.' + x._k, '눌러서 전용 포텐셜 고치기') : '') + (T2C[x.ty] ? ` style="--exc:${T2C[x.ty]}"` : ''))).join('')}${X.items.map(x => line('소지품', x.n, x.e, 'it', SE && SE('item', '눌러서 소지품 고치기'))).join('')}${FB.h}${ED && t.id ? `<div class="ux-itbs"><button type="button" class="linkbtn small ux-itb" data-ux="item" data-id="${esc(t.id)}" data-pid="${esc(m.id)}">✎ 소지품${X.items.length ? ' 고치기' : ' 넣기'}</button>${window.NT_MONED ? `<button type="button" class="linkbtn small ux-itb" data-moned="${esc(m.id)}" data-id="${esc(t.id)}">✎ 포켓몬 고치기</button><button type="button" class="linkbtn small ux-itb" data-moned="${esc(m.id)}" data-id="${esc(t.id)}" data-sec="pcard" title="제작기 「한 장 요약」 — 기술 · 포텐셜 · 상성을 한 장으로 (PNG 저장도)">▤ 한 장 보기</button>` : ''}${o.bench && !FB.in ? `<span class="pmbnc">${o.bench}</span>` : ''}</div>` : o.bench && !FB.in ? `<div class="ux-itbs"><span class="pmbnc">${o.bench}</span></div>` : ''}
   ${moveGrid(X.mv, m.id, SE, powCtx(m, X))}
   ${
     X.pots.length
       ? `<details class="pmpot" open><summary>포텐셜 ${X.pots.length} <span class="dim small">${X.pots.map(x => esc(x.n)).join(' · ')}</span></summary>${potGrid(
           X.pots.map(x => ({ k: kindOf(x.i), n: '『' + x.n + '』', e: effOf(x.i), sec: 'pot.' + x.i })),
           SE
         )}</details>`
       : ''
   }
   ${
     o.awx
       ? `<div class="pmawx">${o.awx}${(() => {
           const r = memoRest(m.memo);
           return r ? `<div class="pme pre mkr-memo pmawm">${esc(r)}</div>` : '';
         })()}</div>`
       : m.memo
         ? `<details class="pmpot"><summary>메모</summary>${memoHtml(m.memo, o.univ ? 'mkr-memo' : '')}</details>`
         : ''
   }
  </div>`;
  }
  /* ---------- 10-30 망령: 미사그 — 「파티 4체 외에 강조될 각성체 2체, 서머리 분리해서 멋있게」 「파티 UI 도 제작기 쪽 따라가자」 ----------
    파티 = 제작기 포켓몬 줄과 같은 모양(No. · 볼 · 타입 · Lv · 특성 · 육각형 · 종족치 등급). 「PL 포켓몬 n/4」 · 「각성체 n/2」 두 묶음, 각성체 줄은 붉은 띠.
    파티 서머리 = PL 줄 + 각성체 카드 2장(대가 · 보조, 프라이드, 대가 등급 · 걸린 대가, 원전). 비면 「＋ 각성체」 자리.
    등급 구간 = 제작기 기본 표(data/db.js grade) */
  const GRD = [
    [0, '-'],
    [1, 'E-'],
    [11, 'E'],
    [31, 'E+'],
    [40, 'D-'],
    [46, 'D'],
    [55, 'D+'],
    [60, 'C-'],
    [70, 'C'],
    [81, 'C+'],
    [90, 'B-'],
    [96, 'B'],
    [105, 'B+'],
    [110, 'A-'],
    [120, 'A'],
    [131, 'A+'],
    [140, 'AA-'],
    [150, 'AA'],
    [161, 'AA+'],
    [170, 'AAA-'],
    [180, 'AAA'],
    [191, 'AAA+'],
    [200, 'S'],
    [256, 'EX'],
    [999, '-']
  ];
  const grd = v => {
    if (v === '' || v == null || isNaN(+v) || !+v) return '-';
    let g = '-';
    for (const [b, c] of GRD) {
      if (b <= +v) g = c;
      else break;
    }
    return g;
  };
  const gcls = g => 'g-' + ({ S: 's', AAA: 'aaa', AA: 'aa', A: 'a', B: 'b', C: 'c', D: 'd', E: 'e', EX: 's' }[String(g).replace(/[+-]$/, '')] || 'e');
  const isAw = m => m && (m.awaken === 'free' || m.awaken === 'c');
  const AWL = { free: '각성 (대가)', c: '각성 (보조)' };
  const oneLn = s =>
    brN(s)
      .replace(/\s*\n+\s*/g, ' ')
      .trim();
  const RORD = [0, 1, 2, 5, 4, 3]; /* 육각형: 위부터 시계 방향 HP · 공격 · 방어 · 스피드 · 특방 · 특공 (제작기와 같은 순서) */
  function radar(bs) {
    const R = 22,
      cx = 26,
      cy = 26;
    const pt = (i, r) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 3;
      return (cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1);
    };
    const ring = f => [0, 1, 2, 3, 4, 5].map(i => pt(i, R * f)).join(' ');
    const v = RORD.map(i => Math.min(1, (+bs[i] || 0) / 180));
    const any = v.some(x => x > 0);
    return `<svg class="mkr-rd" viewBox="0 0 52 52" aria-hidden="true"><polygon points="${ring(1)}" class="rg"/><polygon points="${ring(0.5)}" class="rg"/>${[0, 1, 2, 3, 4, 5].map(i => `<line x1="${cx}" y1="${cy}" x2="${pt(i, R).split(',')[0]}" y2="${pt(i, R).split(',')[1]}" class="rg"/>`).join('')}${any ? `<polygon points="${v.map((x, i) => pt(i, Math.max(1.5, x * R))).join(' ')}" class="rv"/>` : ''}</svg>`;
  }
  function monInfo(t, m) {
    const E = m.effTxt || {};
    const rk = (t.ranks || {})['육성'];
    const lv = MK().baseLv(rk) + (Math.round(+m.dist) || 0) + (Math.round(+(m.lvUp && m.lvUp.n)) || 0); /* 11-18 【준비】 「LV : +N」 (제작기 lvUp) */
    const b0 = (m.base || []).map(v => +v || 0),
      bu = m.baseUp && Array.isArray(m.baseUp.base) ? m.baseUp.base.map(v => +v || 0) : null,
      bs = bu || b0;
    const types = [m.t1, m.t2, m.t3].filter(x => x && x !== '-');
    const mv = (m.moves || [])
      .map((x, i) => (typeof x === 'string' ? { name: x, _i: i } : x && typeof x === 'object' ? Object.assign({}, x, { _i: i }) : x))
      .filter(x => x && x.name); /* 11-09 _i = 제작기 기술 칸 번호 (카드에서 눌러 고치기) */
    const pots = (m.pots || []).map((n, i) => ({ n: String(n || '').replace(/[『』]/g, ''), i })).filter(x => x.n && x.n !== '-');
    const ex = [m.excl, ...(m.exclX || [])]
      .map((x, i) => (x && typeof x === 'object' ? Object.assign({}, x, { _k: i ? 'x' + (i - 1) : 'excl' }) : x))
      .filter(x => x && x.name && x.name !== '전용 포텐셜');
    const items = [
      m.item ? { n: m.item, e: E.it } : null,
      ...(m.items2 || []).filter(x => x && x.item).map((x, k) => ({ n: x.item, e: ((E.its2 || [])[k] || {}).it }))
    ].filter(Boolean);
    const pu = (t.ptUse && t.ptUse.mons && t.ptUse.mons[m.id]) || {};
    const pride = pu.pride || (m.pride && m.pride !== '-' ? m.pride : '');
    const om = String(m.memo || '').match(/【각성체 원전】\s*([^\n]+)/);
    const origin = om ? om[1].split(' · ')[0].trim() : '';
    return { E, lv, b0, bu, bs, tot: bs.reduce((a, v) => a + v, 0), types, mv, pots, ex, items, pride, origin };
  }
  const gGlyph = g => (g === '♂' ? '<span class="mkr-gen m">♂</span>' : g === '♀' ? '<span class="mkr-gen f">♀</span>' : '');
  /* 11-30 망령 「제작기나 세션노트에서 시트에 크기 설정도」: 제작기 포켓몬 크기(대형 · 거대) 표 — 고치기는 머리 칸(제작기 한 장)에서 */
  const sizeChip = m =>
    m.size === '대형' || m.size === '거대'
      ? `<small class="pmb sz ${m.size === '거대' ? 'g' : 'l'}" title="크기 — 웹툴 배틀 카드가 커진다">${m.size}</small>`
      : '';
  /* 11-01 망령 「여백이 많이 남는다 — 종족치를 왼쪽 넉넉한 칸에 보기 좋게, 기술은 오른쪽(예전 종족치 자리)에」
    statBox = 육각형 + 능력치 6줄(이름 · 막대 · 값 · 등급) + 합 · 기술 · 포텐셜 수 / mvBox = 기술 칩(타입 색 띠 · 이름 · 분류 · 위력), 8개까지 · 넘으면 +n */
  function statBox(X) {
    return `<div class="mkr-bs">${radar(X.bs)}<div class="mkr-bsl">${STL.map((l, k) => {
      const v = +X.bs[k] || 0,
        g = grd(X.bs[k]),
        up = X.bu && X.bu[k] !== X.b0[k];
      return `<div class="mkr-br ${gcls(g)}" title="${l} ${v || '-'}${up ? ` (포텐셜로 ${X.b0[k]} → ${X.bu[k]})` : ''}"><small>${l}</small><i><em style="width:${Math.min(100, (v / 180) * 100).toFixed(1)}%"></em></i><b>${v || '-'}${up ? '<sup>▲</sup>' : ''}</b><span>${esc(g)}</span></div>`;
    }).join('')}
   <div class="mkr-bst">종족치 합 <b>${X.tot || '-'}</b> · 기술 ${X.mv.length} · 포텐셜 ${X.pots.length + X.ex.length}</div></div></div>`;
  }
  function mvBox(mv) {
    if (!mv.length) return '<div class="mkr-mv none"><span class="dim small">기술이 아직 없어요</span></div>';
    const N = 8,
      L = mv.slice(0, N);
    return `<div class="mkr-mv"><div class="mkr-mvh"><span>기술</span><small>${mv.length}</small></div><div class="mkr-mvg">${L.map(x => {
      const { r } = mvRow(x);
      const ty = r && r[5] && r[5] !== '-' ? r[5] : '';
      const cl = r ? String(r[6] || '') : '';
      const pw = r && +r[7] ? r[7] : '';
      const eff = r ? oneLn(r[13] || '') : '';
      return `<span class="mkr-mc" style="--tc:${T2C[ty] || '#8f7b52'}" title="${esc(x.name + (ty ? ' · ' + ty : '') + (cl ? ' · ' + cl : '') + (pw ? ' · 위력 ' + pw : '') + (eff ? '\n' + eff : ''))}"><b>${esc(x.name)}</b>${cl ? `<i class="c-${CLS[cl] || 'st'}">${esc(cl[0])}</i>` : ''}${pw ? `<em>${esc(pw)}</em>` : ''}</span>`;
    }).join('')}${mv.length > N ? `<span class="mkr-mc more">＋${mv.length - N}</span>` : ''}</div></div>`;
  }
  /* 11-01 망령 「각성체 줄에 한장보기 버튼이랑 전용도 보이게」: 특성 칸 아래 전용 포텐셜 이름 · 효과 한 줄, 「▤ 한 장 보기」 = 제작기 ?sec=pcard (한 장 요약을 바로 띄움) */
  /* 11-06 망령: 웹툴 「결과 정리」로 보낸 지금 HP · 상태 (가득 · 상태 없음이면 안 보인다) */
  const ST_KO = { Poison: '독', Toxic: '맹독', Burn: '화상', Paralysis: '마비', Freeze: '얼음', Sleep: '잠듦', Dead: '빈사' };
  function condOf(m) {
    const c = MK().cond ? MK().cond(m.id) : null;
    if (!c) return null;
    const st = Object.keys(c.st || {}).filter(k => c.st[k]);
    const hurt = c.hp != null && !(c.max && c.hp >= c.max);
    if (!hurt && !st.length) return null;
    return { c, st, hurt, dead: st.includes('Dead') || c.hp === 0 };
  }
  function condChips(m) {
    const x = condOf(m);
    if (!x) return '';
    const { c, st } = x;
    const r = c.max && c.hp != null ? Math.max(0, Math.min(1, c.hp / c.max)) : 1;
    return `<div class="mkr-c mkr-cond" title="웹툴 「결과 정리」로 받은 값${c.room ? ' · 방 ' + esc(c.room) : ''}${c.at ? ' · ' + esc(new Date(c.at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })) : ''}">${x.hurt ? `<span class="mkr-hp ${x.dead ? 'dead' : r <= 0.25 ? 'low' : r <= 0.5 ? 'mid' : ''}"><i style="width:${Math.round(r * 100)}%"></i><b>HP ${c.hp}${c.max ? ' / ' + c.max : ''}</b></span>` : ''}${st.map(k => `<span class="mkr-cst ${k === 'Dead' ? 'dead' : ''}">${esc(ST_KO[k] || k)}</span>`).join('')}</div>`;
  }
  const healBtn = (t, m, ED) =>
    ED && t.id && condOf(m)
      ? `<button type="button" class="btn xs mkr-heal" data-ux="heal" data-id="${esc(t.id)}" data-pid="${esc(m.id)}" title="HP 를 가득 · 상태를 없앤다 (웹툴 방 시트에도 반영)">회복</button>`
      : '';
  function mkRow(t, m, i, ED, aw) {
    const X = monInfo(t, m);
    const E = X.E;
    const c1 = T2C[X.types[0]] || '#8f7b52',
      c2 = T2C[X.types[1]] || c1;
    const kindOf = k => String((E.kinds || [])[k] || (m.potKind || [])[k] || '').replace(/^\d+(\.\d+)*\.\s*/, '');
    const effOf = k => brN((E.pots || [])[k] || (m.potEff || [])[k] || '');
    const abE = oneLn(E.ab || (m.ability && (MK().abil(m.ability) || [])[2]) || '');
    return `<article class="mkr ${aw ? 'aw ' + (m.awaken === 'free' ? 'free' : 'sub') : ''}" id="pm-${esc(m.id)}" style="--c1:${c1};--c2:${c2}">
   <div class="mkr-h"><span class="mkr-no"><small>No.</small>${String(i + 1).padStart(3, '0')}</span>
    <span class="mkr-av">${monPic(m)}</span>
    <div class="mkr-id"><div class="mkr-n"><b>${esc(m.nick || m.name || '(이름 없음)')}</b>${m.nick ? `<small class="mkr-sp" title="종 이름">${esc(m.name || '')}</small>` : ''}${gGlyph(m.gender)}${m.partner ? '<span class="mkr-star" title="파트너">★</span>' : ''}</div>
     <div class="mkr-c">${X.types.map(tchip).join('')}<span class="mkr-lv">Lv.${X.lv}</span>${sizeChip(m)}</div>
     ${(() => {
       const eg = [m.egg1, m.egg2].filter(x => x && x !== '-');
       return eg.length ? `<div class="mkr-c mkr-egg" title="알그룹">${eg.map(egChip).join('')}</div>` : '';
     })()}
     <div class="mkr-c">${aw ? `<span class="mkr-aw">${AWL[m.awaken]}</span>` : ''}${X.pride ? `<span class="mkr-pr">프라이드 <b>${esc(X.pride)}</b></span>` : ''}${m.tera && m.tera !== '-' ? `<span class="mkr-tg">테라 ${esc(m.tera)}</span>` : ''}</div>${condChips(m)}</div>
    ${statBox(X)}
    <div class="mkr-ab"><div class="mkr-abn"><span class="mkr-k">특성</span><b>${esc(m.ability || '특성 없음')}</b></div>${abE ? `<p title="${esc(abE)}">${esc(abE)}</p>` : ''}${X.ex
      .map(x => {
        const e = oneLn(x.eff || '');
        return `<div class="mkr-abn mkr-exn"${T2C[x.ty] ? ` style="--exc:${T2C[x.ty]}"` : ''}><span class="mkr-k ex">전용</span><b>『${esc(String(x.name).replace(/[『』]/g, ''))}』</b></div>${e ? `<p class="mkr-exe" title="${esc(e)}">${esc(e)}</p>` : ''}`;
      })
      .join(
        ''
      )}${X.items.length ? `<div class="mkr-it">${X.items.map(x => `<span title="${esc(oneLn(x.e || ''))}">${esc(x.n)}</span>`).join('')}</div>` : ''}${window.NT_FLD && t.id ? NT_FLD.chips(m, 'p', m.id, t.id, ED) : ''}</div>
    ${mvBox(X.mv)}
    ${!ED && t.id && window.NT_MONED && NT_MONED.locked && !NT_MONED.locked(t) ? `<div class="mkr-act"><button type="button" class="btn xs ghost" data-moned="${esc(m.id)}" data-id="${esc(t.id)}" data-sec="pcard" data-ro="1" title="제작기 「한 장 요약」 — 보기만 (고칠 수 없어요)">▤ 한 장 보기</button></div>` : ''}   <!-- 11-08 22:28 망령: 권한 없는 시트도 한 장 보기 — 제작기에서 비공개(🔒)로 잠근 트레이너만 빼고 -->
    ${ED && t.id ? `<div class="mkr-act">${window.NT_MONED ? `<button type="button" class="btn xs" data-moned="${esc(m.id)}" data-id="${esc(t.id)}" title="제작기 화면 그대로 이 포켓몬 한 장을 고쳐요">✎ 고치기</button><button type="button" class="btn xs ghost" data-moned="${esc(m.id)}" data-id="${esc(t.id)}" data-sec="pcard" title="제작기 「한 장 요약」 — 기술 · 포텐셜 · 상성을 한 장으로 (PNG 저장도)">▤ 한 장 보기</button>` : ''}<button type="button" class="btn xs ghost" data-ux="item" data-id="${esc(t.id)}" data-pid="${esc(m.id)}">소지품</button></div>` : ''}</div>
   ${
     X.mv.length || X.pots.length || X.ex.length || m.memo
       ? `<details class="mkr-more"><summary>${[X.mv.length ? '기술 ' + X.mv.length : '', X.pots.length ? '포텐셜 ' + X.pots.length : '', X.ex.length ? '전용 ' + X.ex.length : '', m.memo ? '메모' : ''].filter(Boolean).join(' · ')}${healBtn(t, m, ED)}</summary><div class="mkr-mb">
    ${moveGrid(X.mv)}${potGrid([...X.ex.map(x => ({ k: '전용', c: T2C[x.ty] || '', n: '『' + String(x.name).replace(/[『』]/g, '') + '』', e: x.eff })), ...X.pots.map(x => ({ k: kindOf(x.i), n: '『' + x.n + '』', e: effOf(x.i) }))])}${m.memo ? memoHtml(m.memo, 'mkr-memo') : ''}</div></details>`
       : ''
   }
  ${X.mv.length || X.pots.length || X.ex.length || m.memo ? '' : healBtn(t, m, ED) ? `<div class="mkr-more">${healBtn(t, m, ED)}</div>` : ''}
  </article>`;
  }
  /* 파티 서머리의 각성체 카드 */
  function costLines(o) {
    if (!o || !o.pen) return [];
    const L = [],
      e = o.pen;
    if (e.지시) {
      const c = ((o.ordOff && o.ordOff.c) || []).length,
        d = ((o.ordOff && o.ordOff.o) || []).length;
      L.push(`<b>지시 ${esc(e.지시)}</b> ${[c || !d ? `지령 −${c}` : '', d ? `명령 −${d}` : ''].filter(Boolean).join(' · ')}`);
    }
    if (e.육성) L.push(`<b>육성 ${esc(e.육성)}</b> 분배레벨 −${esc(o.dist || 0)}`);
    if (e.통솔) {
      (o.items || []).forEach(x =>
        L.push(
          `<b>통솔 ${esc(x.grade || e.통솔)}</b> ${esc(x.key || '')} ${esc(x.desc || '')}${x.need === 'type' && o.type ? ` [${esc(o.type)}]` : ''}${x.need === 'role' && o.role ? ` [${esc(o.role)}]` : ''}`
        )
      );
      if (!(o.items || []).length) L.push(`<b>통솔 ${esc(e.통솔)}</b> 항목을 아직 안 골랐어요`);
    }
    if (e.능력) L.push(`<b>능력 ${esc(e.능력)}</b> 전용 −${esc(o.excl || 0)}${o.uq ? ` · 고유 점수 −${esc(o.uq)}` : ''}`);
    if (o.note) L.push(`<em>${esc(o.note)}</em>`);
    return L;
  }
  /* 11-01 망령 「이 창(파티 서머리 각성체 카드)에 각성체 원전도」: 메모의 【각성체 원전】 묶음(제작기 · 노트 「시트에 각성체로」가 적는 꼴)을 읽어
    지역 · 시대 줄 + 누구 · 열화 · 은열쇠 · 대가 성향 같은 「이름: 값」 줄을 카드 안에 */
  /* 11-07 망령 「메모는 항상 뜨게 하되 기존 큰 카드를 저기에 내려서 원전을 설명 — 열화 · 은열쇠는 빼고 누구인지 · 대가 · 대가 멘트만」
    「대가 성향은 메모 글이 아니라 각성체 대가의 그 칸을 눌러 지정 → 반영」 「대가 멘트는 잘 보이게 멋있게」: 각성체 카드 맨 아래 큰 카드 */
  const memoRest = memo => {
    const s2 = String(memo || '');
    const m = /【각성체 원전】[ \t]*([^\n]*)((?:\n(?!\s*\n)[^\n]*)*)/.exec(s2);
    return (m ? s2.slice(0, m.index) + '\n' + s2.slice(m.index + m[0].length) : s2).replace(/\n{3,}/g, '\n\n').trim();
  };
  function awBig(id, t, ms, m, E) {
    const o = t.misagOut || null;
    const G = N().gm();
    const free = m.awaken === 'free';
    const X = monInfo(t, m);
    const u = MK().img(m);
    const s2 = String(m.memo || '');
    const mm = /【각성체 원전】[ \t]*([^\n]*)((?:\n(?!\s*\n)[^\n]*)*)/.exec(s2);
    const head = mm
      ? mm[1]
          .split(/\s*·\s*/)
          .map(x => x.trim())
          .filter(Boolean)
      : [];
    const onm = head.shift() || X.origin || '';
    const who = mm
      ? (mm[2]
          .split('\n')
          .map(x => x.trim())
          .map(x => /^누구\s*[:：]\s*(.+)$/.exec(x))
          .find(Boolean) || [])[1] || ''
      : '';
    const awAll = ms.filter(isAw);
    const P = N().data('pcp', id) || {};
    const i = awAll.indexOf(m);
    const slot = Array.isArray(P.awk) && P.awk[i];
    const note = String((slot && !slot.fixed && slot.note) || '').trim();
    const quote = note || (free && o && o.note ? String(o.note).trim() : '');
    const cats = free && o && o.pen ? Object.keys(o.pen) : [];
    const g = free && o && o.grade && o.grade !== '-' && o.grade !== '?' ? o.grade : '';
    const costL = free ? costLines(o ? Object.assign({}, o, quote === String(o.note || '').trim() ? { note: '' } : {}) : null) : [];
    const can = E && G && free;
    const tend = `<span class="awb-tl">대가 성향</span>${cats.length ? cats.map(c => `<span class="awb-chip">${esc(c)}${o.pen[c] ? ` <b>${esc(o.pen[c])}</b>` : ''}</span>`).join('') : `<span class="awb-none">${!o ? '제작기에서 한 번 저장하면 보여요' : g ? '아직 안 골랐어요' : '대가 등급 없음 (프라이드 C 이하)'}</span>`}${g ? `<span class="awb-g" title="대가 등급 (대가 각성체 프라이드로 자동)">${esc(g)}</span>` : ''}${can ? '<span class="awb-ed">⚖ 지정</span>' : ''}`;
    return `<div class="awx awbig ${free ? 'free' : 'sub'}" style="--c1:${T2C[X.types[0]] || '#8f7b52'}">
   <span class="awx-b"><span class="awx-k">${free ? '각성 · 대가' : '각성 · 보조'}${head.length ? ' — ' + head.map(esc).join(' · ') : ''}</span><b class="awx-n">${esc(m.nick || m.name || '(이름 없음)')}</b>${onm ? `<span class="awx-o">원전 ${esc(onm)}</span>` : ''}
    ${who ? `<span class="awb-who"><i>누구</i>${esc(who)}</span>` : ''}
    ${free ? (can ? `<button type="button" class="awb-tend" data-moned="" data-id="${esc(id)}" data-sec="misagp" title="눌러서 대가 지정 — 분류 · 통솔 항목 · 뺄 지령 (등급은 대가 각성체 프라이드로 자동)">${tend}</button>` : `<span class="awb-tend">${tend}</span>`) : ''}
    ${costL.length ? `<span class="awx-cost">${costL.map(x => `<span>${x}</span>`).join('')}</span>` : ''}
    ${quote ? `<span class="awb-q"><i class="awb-ql">${free ? '代價 · 대가의 말' : '補助 · 보조의 말'}</i><span class="awb-qt">${esc(quote)}</span></span>` : ''}</span>
   <span class="awx-seal" aria-hidden="true">${free ? '代價' : '補助'}</span></div>`;
  }
  window.NT_PCX = { partySec, monCard, mkRow };
  /* 10-29: 지도의 인물 얼굴 → 이 시트 */
  window.NT_PC = {
    /* 11-23 던전 한 장 요약 「⚔ 조우」 탭이 같은 포켓몬 카드를 쓴다. 11-28 망령 「던전 탭에서 왜 편집은 못함?」: o.ed = 고치기 칸 · 단추 (시트 「던전」 탭, GM) */
    monCard: (t, m, o) => monCard(t || {}, m, !!(o && o.ed), o || {}),
    select(k, id) {
      U.mode = k === 'npc' ? 'npc' : 'pc';
      U.sel = id;
      N().go(U.mode);
      setTimeout(() => {
        const sh = $('.pcsheet');
        if (sh) sh.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }; /* 미리보기 · 점검용 */
  /* 10-30 망령 「여기 뜨는 각성체 원전 좀 꾸며봐 — 투박하게」: 포켓몬 메모의 【각성체 원전】 덩어리(awaken.js memoOf 가 쓰는 꼴)를 카드로.
    첫 줄 = 이름 (원어) · 지역 · 분류…, 다음 줄들 = 「항목: 내용」(누구 · 열화 · 은열쇠 · 대가 성향 · ○○와의 연 …). 빈 줄에서 끝나고, 나머지 메모는 예전처럼 글 그대로 */
  function memoHtml(memo, cls) {
    const s = String(memo || '');
    const m = /【각성체 원전】[ \t]*([^\n]*)((?:\n(?!\s*\n)[^\n]*)*)/.exec(s);
    const plain = t => (t.trim() ? `<div class="pme pre ${cls || ''}">${esc(t.trim())}</div>` : '');
    if (!m) return plain(s);
    const rest = (s.slice(0, m.index) + '\n' + s.slice(m.index + m[0].length)).replace(/\n{3,}/g, '\n\n');
    const head = m[1]
      .split(/\s+·\s+/)
      .map(x => x.trim())
      .filter(Boolean);
    const nm = head.shift() || '';
    const nx = /^(.*?)\s*[(（]([^)）]*)[)）]\s*$/.exec(nm);
    const name = nx ? nx[1] : nm,
      orig = nx ? nx[2] : '';
    const rows = m[2]
      .split('\n')
      .map(x => x.trim())
      .filter(Boolean)
      .map(x => {
        const k = /^([^:：]{1,14})[:：]\s*(.*)$/.exec(x);
        return k ? { k: k[1].trim(), v: k[2].trim() } : { k: '', v: x };
      });
    const bond = rows.filter(r => /(와|과)의 연$|^연$|인연$/.test(r.k)),
      kv = rows.filter(r => !bond.includes(r));
    const ICO = { '누구': '📜', '열화': '🕯', '은열쇠': '🗝', '대가 성향': '⚖', '대가': '⚖' };
    const val = r =>
      /^대가/.test(r.k)
        ? r.v
            .split(/\s*[·,，]\s*/)
            .filter(Boolean)
            .map(x => `<span class="awo-chip">${esc(x)}</span>`)
            .join('')
        : esc(r.v);
    return `<div class="awo">
   <div class="awo-h"><span class="awo-k">✦ 각성체 원전</span><span class="sp"></span>${head.map(x => `<span class="awo-tag">${esc(x)}</span>`).join('')}</div>
   <div class="awo-n"><b>${esc(name)}</b>${orig ? `<span class="awo-o">${esc(orig)}</span>` : ''}</div>
   ${kv.length ? `<dl class="awo-kv">${kv.map(r => (r.k ? `<dt><i aria-hidden="true">${ICO[r.k] || '◇'}</i>${esc(r.k)}</dt><dd>${val(r)}</dd>` : `<dd class="awo-x">${esc(r.v)}</dd>`)).join('')}</dl>` : ''}
   ${bond.map(r => `<blockquote class="awo-bond"><small>${esc(r.k)}</small>${esc(r.v)}</blockquote>`).join('')}</div>${plain(rest)}`;
  }
  function memoSec(t) {
    if (!t) return '';
    const QO = ['지시', '육성', '통솔', '능력'];
    const qo = k => {
      const i = QO.indexOf(k);
      return i < 0 ? 9 : i;
    }; /* 10-30 망령 「자질 메모 순서는 지시 · 육성 · 통솔 · 능력」 (제작기 문서의 키 순서가 섞여 있다) */
    const det = Object.entries(t.detail || {})
      .filter(([k, v]) => v && typeof v !== 'object')
      .sort((a, b) => qo(a[0]) - qo(b[0]));
    if (!det.length) return '';
    return `<section class="ux-sec ux-memo"><h4 class="ux-h"><span>자질 메모</span><span class="sp"></span><small title="제작기 트레이너에서 고쳐요">제작기</small></h4><dl class="ux-kv">${det
      .slice(0, 14)
      .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(String(v))}</dd>`)
      .join('')}</dl></section>`;
  }
  /* 10-29 망령: 「기본 요소(메인 · 통솔점 · 【1/시】 · 분배레벨 · 「기술 할인점」)를 꾸미고 얼마나 찼는지 + 포켓몬도 넣어 PT 서머리로」.
    제작기가 저장할 때 남기는 t.ptUse = {items:[{n,max,use,auto}], mons:{pid:{pride,cost,lv,dist,disc,once,sock,sockCap,aw}}, sock:{u,m}} 를 읽는다.
    사본이 없는 옛 문서는 노트에서 셀 수 있는 것만(분배 · 할인 · 【1/시】 · 메인) 세고, 통솔점은 「제작기에서 한 번 저장」으로 안내 */
  const PTC = ['#c0392b', '#2e7dbd', '#3f9a5a', '#c98a1b', '#8e4fb3', '#2a9d9b'];
  const RVQ = { E: -2, D: -1, C: 0, B: 1, A: 2, AA: 3, AAA: 4, S: 5 };
  /* 10-30 망령 「서머리에 여전히 메인 3/4」: 제작기에서 다시 저장하기 전 문서(mainV 없음)는 사본 · base 가 옛 기본 4 — 메인 보유 = (4 면 2) + 덤프 수로 고쳐 읽는다 */
  /* 12-08 망령 「통솔형은 서브 2체 등록 할 수 있게」: 통솔 A 이상(A- · A+ · AA 포함)이면 서브 후보 2체 — 제작기 subMax 와 같게 */
  const subMaxOf = tid => {
    const t = MK().trainer(tid);
    return (RVQ[String(((t && t.ranks) || {})['통솔'] || '').replace(/[+-]/g, '')] ?? -9) >= RVQ.A ? 2 : 1;
  };
  const subTip = tid => {
    const n = subMaxOf(tid);
    const many = n > 1 ? ' — 통솔 A 이상 · 나설 때 1체만' : '';
    return `서브로 — 2명이서 3+3 으로 합칠 때 각성체 2체와 같이 데려가는 PL 포켓몬 (트레이너마다 ${n}체${many} · 프라이드는 각성체(보조) 이하 · 기술점은 PL 4체 몫의 1/4 까지)`;
  };
  const ptDump = t => ['지시', '육성', '통솔', '능력'].filter(q => (RVQ[String((t.ranks || {})[q] || '').replace(/[+-]+$/, '')] ?? 0) < 0).length;
  function ptMainFix(t, items) {
    if (t.mainV) return items;
    const d = ptDump(t);
    return items.map(it => {
      if (it.auto !== 'rank') return it;
      const b = +(t.base || {})[it.n];
      const v = isFinite(b) && b !== 4 && (t.base || {})[it.n] != null && (t.base || {})[it.n] !== '' ? b : 2;
      return Object.assign({}, it, { max: v + d });
    });
  }
  /* 11-26 제작기 폴더 규칙(몽환 세계): 사본 ptUse.off = 끈 검사 — 'lead' 통솔점 게이지 · 'sock' PT 기술점 · 'disc' 기술 할인점 게이지를 서머리에서 뺀다 (11-25 망령 「통솔점 · 기술 소켓 개념이 없다」) */
  function ptData(t, ms) {
    const U = t.ptUse;
    if (U && Array.isArray(U.items)) {
      const off = Array.isArray(U.off) ? U.off : [];
      return {
        items: ptMainFix(t, U.items).filter(it => !((off.includes('lead') && it.auto === 'pride') || (off.includes('disc') && it.auto === 'disc'))),
        mons: U.mons || {},
        sock: off.includes('sock') ? null : U.sock || null,
        sockAw: U.sockAw || null,
        isock: U.isock || null,
        snap: true
      };
    }
    const base = t.base || {};
    const mons = {};
    for (const m of ms) {
      const pots = (m.effTxt || {}).pots || [];
      mons[m.id] = {
        bench: !!m.bench,
        dist: Math.round(+m.dist) || 0,
        disc: (m.moves || []).filter(x => x && typeof x === 'object' && x.half).length,
        once: pots.filter((x, i) => {
          const k = String(((m.effTxt || {}).kinds || [])[i] || '')
            .replace(/^\d+(\.\d+)*\.\s*/, '')
            .trim();
          return (k ? k === '종족' || k === '속별' : i >= 4 && i <= 8) && /【1\s*\/\s*시】/.test(x || '');
        }).length
      };
    } /* 11-04 망령: 【1/시】 셈은 종족 · 속별만 */
    const sum = k => Object.values(mons).reduce((a, x) => a + (x.bench && k === 'once' ? 0 : +x[k] || 0), 0);
    /* 11-07 대기(벤치)는 【1/시】 셈에서 뺀다 (할인은 센다) */ const rank = ['지시', '육성', '통솔', '능력'].reduce(
      (a, q) => a + Math.max(0, RVQ[String((t.ranks || {})[q] || '').replace(/[+-]+$/, '')] ?? 0),
      0
    );
    const AU = {
      '메인': ['rank', rank],
      '통솔점': ['pride', null],
      '「기술 할인점」': ['disc', sum('disc')],
      '【1/시】': ['once', sum('once')],
      '분배레벨': ['dist', sum('dist')]
    };
    const dump = ['지시', '육성', '통솔', '능력'].filter(
      q => (RVQ[String((t.ranks || {})[q] || '').replace(/[+-]+$/, '')] ?? 0) < 0
    ).length; /* 10-30 망령 「메인 2점 + 덤프 1점」: 덤프 하나마다 메인 보유 +1 */
    const items = Object.entries(base)
      .filter(([k, v]) => v !== '' && v != null && typeof v !== 'object')
      .map(([n, v]) => {
        const a = AU[n] || ['', null];
        return { n, max: (+v || 0) + (a[0] === 'rank' ? dump : 0), use: a[1], auto: a[0] };
      });
    return { items: ptMainFix(t, items), mons, sock: null, snap: false };
  }
  const ptLab = n => {
    const s = String(n);
    const m = s.match(/^【(.+)】$/);
    if (m) return `<em class="ux-tag">${esc(m[1])}</em>`;
    const q = s.match(/^「(.+)」$/);
    return esc(q ? q[1] : s);
  };
  const fmt = x => String(Math.round((+x || 0) * 100) / 100);
  /* 10-30 망령 「포켓몬 서머리를 저기 붙이니 길이가 감당 안 돼 — 휴대폰 · 덱 아래 파티 부근으로 따로」: part = 'gauge'(학생증 옆, 기본 요소 막대) | 'mons'(파티 위, 포켓몬 줄) | 없음(둘 다) */
  /* 11-01 망령 「각성체 둘 기술점 TO 도 구분해서」: 대학 시트는 PL 4체 몫 · 각성체 2체 몫을 따로 — 각성체 몫은 제작기 사본 ptUse.sockAw(없으면 각성체 소켓 합만, 상한은 「제작기에서 한 번 저장」) */
  const awSock = (D, ms) => {
    if (D.sockAw) return D.sockAw;
    let u = 0,
      any = false;
    for (const m of ms)
      if (isAw(m) && !m.bench) {
        const x = D.mons[m.id];
        if (x && x.sock != null) {
          u += +x.sock || 0;
          any = true;
        }
      }
    return any ? { u: Math.round(u * 100) / 100, m: null } : null;
  };
  const skTO = (k, ttl) => {
    if (!k) return '';
    const ov = k.m != null && k.u > k.m + 1e-9,
      left = k.m != null ? k.m - k.u : null;
    return `<span class="sp"></span><small class="ptsk ${ov ? 'warn' : ''}" title="${esc(ttl)}${k.m == null ? ' · 상한은 제작기에서 이 트레이너를 한 번 저장하면 보여요' : ''}">기술점 <b>${fmt(k.u)}</b> / ${k.m != null ? fmt(k.m) : '—'}${left != null ? (ov ? ` <em class="warn">${fmt(-left)} 넘음</em>` : left > 1e-9 ? ` <em>남음 ${fmt(left)}</em>` : ' <em>꽉 참</em>') : ''}</small>`;
  };
  /* 11-04 20:52 망령 「노트랑 제작기에서 소지품 소켓 보여주고 어느 정도 임의로 추가/변경 · PT 서머리에」: 제작기 사본 ptUse.isock {u 합, cap0 지시 랭크 상한, list} + 트레이너 조정 t.isockAdj(±) · t.isockNote(사유).
    조정은 이 화면에서 바로 고친다(「±」 → 제작기 트레이너 문서) — 상한 = cap0 + 조정 */
  function isockChip(id, t, D, E) {
    const K = D.isock;
    const adj = Math.round((+t.isockAdj || 0) * 10) / 10;
    if (!K && !adj && !E) return '';
    const cap = K && K.cap0 != null ? Math.round((K.cap0 + adj) * 10) / 10 : null;
    const ov = K && cap != null && K.u > cap + 1e-9;
    const left = K && cap != null ? Math.round((cap - K.u) * 10) / 10 : null;
    const tip =
      (K ? (K.list || []).join('\n') || '지닌 소지품 없음' : '제작기에서 이 트레이너를 한 번 저장하면 합이 보여요') +
      (K && K.cap0 != null ? `\n지시 랭크 기본 ${K.cap0}` : '') +
      (adj ? `\n조정 ${adj > 0 ? '+' : ''}${adj}${t.isockNote ? ' — ' + t.isockNote : ''}` : '');
    return `<small class="ptsk isk ${ov ? 'warn' : ''}" title="${esc(tip)}">소지품 소켓 <b>${K ? fmt(K.u) : '—'}</b> / ${cap != null ? fmt(cap) : '—'}${adj ? ` <em class="iskadj">${adj > 0 ? '+' : ''}${fmt(adj)}</em>` : ''}${left != null ? (ov ? ` <em class="warn">${fmt(-left)} 넘음</em>` : left > 1e-9 ? ` <em>남음 ${fmt(left)}</em>` : ' <em>꽉 참</em>') : ''}</small>${E ? `<button type="button" class="btn xs ghost iskbtn" data-isock="${esc(id)}" title="소지품 소켓 조정 — 보상 · 시나리오로 늘거나 준 몫">±</button>` : ''}`;
  }
  /* 11-12 포켓몬 숨기기 켜고 끄기 — 제작기 포켓몬 문서 priv · owner(같은 브라우저 제작기 서명) */
  document.addEventListener(
    'click',
    async e => {
      const b = e.target.closest && e.target.closest('[data-mpriv]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      const pid = b.dataset.mpriv;
      let on = false;
      b.disabled = true;
      const ow = await mkOwner();
      try {
        await MK().edit('pokemon', pid, d => {
          on = !d.priv;
          if (on) {
            d.priv = true;
            if (ow) d.owner = ow;
          } else {
            delete d.priv;
            delete d.owner;
          }
        });
        await MK().load(true);
        N().render();
        N().toast(
          on ? '숨겼어요 — 주인과 GM 만 봐요 (제작기 · 웹툴도)' + (ow ? '' : ' · 제작기에서도 보려면 제작기 「서명」을 해 두세요') : '다시 공개했어요'
        );
      } catch (er) {
        b.disabled = false;
        N().toast('제작기 저장에 실패했어요');
      }
    },
    true
  );
  /* 11-07 대기(벤치) 켜고 끄기 — 제작기 포켓몬 문서 bench 칸 */
  document.addEventListener(
    'click',
    async e => {
      const b = e.target.closest && e.target.closest('[data-bench]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      const pid = b.dataset.bench;
      let on = false;
      b.disabled = true;
      try {
        await MK().edit('pokemon', pid, d => {
          on = !d.bench;
          if (on) d.bench = true;
          else delete d.bench;
        });
        await MK().load(true);
        N().render();
        N().toast(on ? '대기로 뺐어요 — 통솔점 · 【1/시】 · 기술점 셈에서 빠져요' : '출전으로 돌렸어요');
      } catch (er) {
        b.disabled = false;
        N().toast('제작기에 못 썼어요: ' + er.message);
      }
    },
    true
  );
  document.addEventListener(
    'click',
    async e => {
      const b = e.target.closest && e.target.closest('[data-sub]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      const pid = b.dataset.sub,
        tid = b.dataset.tid;
      let on = false;
      b.disabled = true; /* 11-11 서브 켜고 끄기 — 같은 트레이너의 다른 서브는 끔 (12-08 통솔 A 이상은 2체까지 — 넘치면 먼저 정한 것부터) */
      try {
        await MK().edit('pokemon', pid, d => {
          on = !d.sub;
          if (on) d.sub = true;
          else delete d.sub;
        });
        if (on) {
          const others = MK()
            .mons(tid)
            .filter(q => q && q.id !== pid && q.sub);
          while (others.length > subMaxOf(tid) - 1)
            await MK().edit('pokemon', others.shift().id, d => {
              delete d.sub;
            });
        }
        await MK().load(true);
        N().render();
        N().toast(on ? '서브로 정했어요 — 3+3 때 각성체 2체와 같이 데려가요' : '서브를 풀었어요');
      } catch (er) {
        b.disabled = false;
        N().toast('제작기에 못 썼어요: ' + er.message);
      }
    },
    true
  );
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-isock]');
    if (!b) return;
    e.preventDefault();
    const id = b.dataset.isock;
    const t = MK().trainer(id) || {};
    const md = N()
      .openModal(`<div class="mhead"><h2>소지품 소켓 조정 · ${esc(t.name || '')}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <p class="small dim" style="margin:0 0 8px">지시 랭크 상한에 더하거나 뺄 몫 (0.5 단위 · − 도 된다). 보상 · 시나리오 사유를 적어 두면 툴팁에 보여요. 제작기 · 웹툴도 같은 값을 써요.</p>
   <div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><label class="small">조정 <input id="iskA" inputmode="decimal" value="${esc(t.isockAdj ?? '')}" placeholder="0" style="width:70px"></label><label class="small" style="flex:1;min-width:180px">사유 <input id="iskN" value="${esc(t.isockNote || '')}" placeholder="예: 호감도 보상" style="width:100%"></label></div>
   <div class="row" style="margin-top:12px"><span class="sp"></span><button class="btn pri" id="iskOk">저장</button></div>`);
    md.querySelector('#iskOk').onclick = async () => {
      const v = md.querySelector('#iskA').value.trim();
      const n = v === '' ? 0 : Math.round(parseFloat(v.replace(/[＋+]/, '')) * 2) / 2;
      if (v !== '' && !isFinite(n)) return N().toast('숫자로 적어 주세요');
      const note = md.querySelector('#iskN').value.trim();
      try {
        await MK().edit('trainers', id, d => {
          if (n) d.isockAdj = n;
          else delete d.isockAdj;
          if (note) d.isockNote = note;
          else delete d.isockNote;
        });
        N().closeModal();
        await MK().load(true);
        N().render();
        N().toast('소지품 소켓 조정을 저장했어요');
      } catch (er) {
        N().toast('제작기에 못 썼어요: ' + er.message);
      }
    };
  });
  function ptSec(id, t, ms, E, part) {
    if (!t) return '';
    const D = ptData(t, ms);
    const G = part !== 'mons',
      Mo = part !== 'gauge';
    const UV = part === 'mons' && N().skin && N().skin() === 'univ';
    if (!(G && D.items.length) && !(Mo && ms.length) && !UV) return '';
    const col = i => PTC[i % PTC.length];
    const per = { pride: 'cost', dist: 'dist', disc: 'disc', once: 'once', excl: 'excl' };
    /* 11-07 망령 「PT 에 대기 개념 — 벤치 체크 해 두면 통솔점 · 기술 할인점 · 【1/시】 범위에서 계산 안 시킨다」: 포켓몬 m.bench. 제작기 사본(ptUse)은 저장할 때의 대기 상태로 셌으니(mons[].bench · 값은 원래 값),
     그 뒤 노트나 제작기에서 대기를 바꿨으면 여기서 그 차이만큼 더하고 뺀다 */
    const BN = m => !!(m && m.bench),
      BK = { pride: 1, once: 1 }; /* 11-07 망령 「기술 할인점은 빼면 안 되겠다」: 할인은 대기도 센다 */
    if (D.snap) {
      const dl = {};
      for (const m of ms) {
        const x = D.mons[m.id];
        if (!x) continue;
        const sb = !!x.bench,
          lb = BN(m);
        if (sb === lb) continue;
        for (const a in BK) {
          const v = +x[per[a]] || 0;
          if (v) dl[a] = (dl[a] || 0) + (lb ? -v : v);
        }
      }
      /* 11-07 망령 「기술점도 빼」: PT 기술점(sock · 미사그 각성체 몫 sockAw)도 같은 식으로 */
      const MGs = !!t.misagOut || ms.some(isAw);
      for (const m of ms) {
        const x = D.mons[m.id];
        if (!x || x.sock == null || !!x.bench === BN(m)) continue;
        const v = (+x.sock || 0) * (BN(m) ? -1 : 1);
        const k = MGs && isAw(m) ? 'sockAw' : 'sock';
        if (D[k] && D[k].u != null) D[k] = Object.assign({}, D[k], { u: Math.max(0, Math.round((+D[k].u + v) * 100) / 100) });
      }
      if (Object.keys(dl).length)
        D.items = D.items.map(it =>
          dl[it.auto] && it.use != null ? Object.assign({}, it, { use: Math.max(0, Math.round((it.use + dl[it.auto]) * 100) / 100) }) : it
        );
    }
    /* 11-01 망령 「D 덤프하면 메인에 −1 이 안 붙어 3점」: 덤프는 보유 +1 대신 자질 투자에서 −1 로 보여 준다(남는 점수는 같다) · 「각성체 대가 분배레벨이 안 바뀐다」: 대가로 빠진 분배레벨은 따로 붉은 칸 「대가」 */
    const dmp = ptDump(t),
      dpen = +((t.ptUse && t.ptUse.misagDist) || (t.misagOut && t.misagOut.dist) || 0);
    D.items = D.items.map(it =>
      it.auto === 'rank' && dmp && it.use != null
        ? Object.assign({}, it, { max: it.max - dmp, use: it.use - dmp, dump: dmp })
        : it.auto === 'dist' && dpen
          ? Object.assign({}, it, { pen: dpen })
          : it
    );
    /* 11-01 망령 「PT 서머리에서 할인점 6개 뜨는 거 4개로 — 지금 미사그 룰에서」 · 「【1/시】도 나눠 줘」(3 → PL 2 + 각성체 1): 미사그(4+2)는 각성체 2체가 「1인 기준 (2체)」 몫(6의 1/3)을 따로 쓰므로,
     막대는 PL 4체 몫(6 − 2 = 4)과 PL 포켓몬이 쓴 할인만 · 각성체 몫은 옆에 작은 칸 「각성체 n/2」 */
    const MG = !!t.misagOut || ms.some(isAw);
    /* 11-09 망령 「2/6 + 4/6 으로 나눠 각성체 / PL 분배레벨로 · 패널티도 그렇게 (반올림)」: 분배레벨도 PL 4체 막대(6체 − 1인 값, 대가 PL 몫) + 「각성체 n/m」 칸(각성체 분배 합 + 대가 각성체 몫 / 1인 값) */
    if (MG) {
      const mo = t.misagOut || {};
      D.items = D.items.map(it => {
        if (it.auto !== 'dist' || it.use == null) return it;
        const awM = mo.distSolo != null ? +mo.distSolo : Math.round(it.max / 3);
        const pen = +it.pen || 0,
          pa = mo.distAw != null ? +mo.distAw : Math.round(pen / 3);
        let awU = 0;
        for (const m of ms) if (isAw(m)) awU += +(D.mons[m.id] || {}).dist || 0;
        return Object.assign({}, it, { max: it.max - awM, use: it.use - awU - (D.snap ? pa : 0), pen: pen - pa, awd: { u: awU + pa, m: awM } });
      });
    }
    if (MG)
      D.items = D.items.map(it => {
        if ((it.auto !== 'disc' && it.auto !== 'once') || it.use == null) return it;
        const awM = Math.round(it.max / 3);
        let awU = 0;
        for (const m of ms) if (isAw(m) && !BN(m)) awU += +(D.mons[m.id] || {})[it.auto] || 0;
        return Object.assign({}, it, { max: it.max - awM, use: Math.max(0, it.use - awU), awd: { u: awU, m: awM } });
      });
    /* 11-05 망령 「PT 서머리에 전용 갯수도」: 제작기 사본 ptUse.excl {u, m, aw:{u,m}} — 전용 포텐셜 수 / 능력 표 상한(각성체 대가 −n). 미사그는 PL 4체 막대 + 「각성체 n/m」 칸. 사본이 없으면 「제작기에서 한 번 저장」 */
    if (G && D.items.length) {
      const X = (t.ptUse || {}).excl;
      if (X) {
        const cnt = m => [m.excl, ...(m.exclX || [])].filter(x => x && x.name && x.name !== '전용 포텐셜').length;
        for (const m of ms) {
          const r = D.mons[m.id] || (D.mons[m.id] = {});
          if (r.excl == null) r.excl = cnt(m);
        }
        D.items.push({
          n: '전용',
          max: +X.m || 0,
          use: +X.u || 0,
          auto: 'excl',
          awd: X.aw && (+X.aw.m || +X.aw.u) ? { u: +X.aw.u || 0, m: +X.aw.m || 0 } : null
        });
      } else D.items.push({ n: '전용', max: 0, use: null, auto: 'excl' });
    }
    const gauge = it => {
      if (it.use == null)
        return `<div class="ptg" title="제작기에서 이 트레이너를 한 번 저장하면 보여요"><span class="ptl">${ptLab(it.n)}</span><div class="ptb none"><span>제작기에서 한 번 저장하면 보여요</span></div><span class="ptn"><b>—</b> / ${fmt(it.max)}</span></div>`;
      const k = per[it.auto];
      const tot = Math.max(it.max, it.use) || 1;
      const over = it.use > it.max + 1e-9;
      let segs = '',
        acc = 0;
      if (k)
        ms.forEach((m, i) => {
          if (it.awd && isAw(m)) return;
          if (BK[it.auto] && BN(m)) return;
          const v = +(D.mons[m.id] || {})[k] || 0;
          if (v <= 0) return;
          acc += v;
          segs += `<i style="width:${(v / tot) * 100}%;background:${col(i)}" title="${esc((m.name || '') + ' ' + fmt(v))}"><span>${esc([...(m.name || '?')][0] || '?')}${v !== 1 ? fmt(v) : ''}</span></i>`;
        });
      if (it.pen) {
        acc += it.pen;
        segs += `<i class="pen" style="width:${(it.pen / tot) * 100}%" title="각성체 대가 (육성) 분배레벨 −${fmt(it.pen)}"><span>대가 ${fmt(it.pen)}</span></i>`;
      }
      const rest = it.use - acc;
      if (rest > 1e-9)
        segs += `<i class="etc" style="width:${(rest / tot) * 100}%" title="${esc(it.auto === 'rank' ? '자질 투자' : '포인트 · 그 밖')} ${fmt(rest)}"><span>${fmt(rest)}</span></i>`;
      const left = it.max - it.use;
      return `<div class="ptg ${over ? 'over' : ''}" title="${esc(String(it.n).replace(/[【】「」]/g, ''))} ${fmt(it.use)} / ${fmt(it.max)} · ${left > 1e-9 ? '남음 ' + fmt(left) : over ? fmt(-left) + ' 넘음' : '꽉 참'}"><span class="ptl">${ptLab(it.n)}${it.dump ? `<small class="ptx" title="D 이하로 내린 자질 ${it.dump}개 — 자질 투자에서 −${it.dump}">덤프 −${it.dump}</small>` : ''}${it.pen ? `<small class="ptx pen" title="각성체 대가 (육성)">대가 −${fmt(it.pen)}</small>` : ''}${it.awd ? `<small class="ptx ${it.awd.u > it.awd.m ? 'warn' : ''}" title="각성체 2체 몫 (1인 기준 2체 · 6의 1/3) — PL 4체 막대와 따로">각성체 ${fmt(it.awd.u)}/${fmt(it.awd.m)}</small>` : ''}</span><div class="ptb">${segs}${over ? `<em class="cap" style="left:${(it.max / tot) * 100}%"></em>` : ''}</div><span class="ptn"><b>${fmt(it.use)}</b> / ${fmt(it.max)}${left > 1e-9 ? `<small>남음 ${fmt(left)}</small>` : over ? `<small class="warn">${fmt(-left)} 넘음</small>` : '<small>꽉 참</small>'}</span></div>`;
    };
    const mon = (m, i) => {
      const x = D.mons[m.id] || {};
      const types = [m.t1, m.t2, m.t3].filter(v => v && v !== '-');
      const sc = x.sockCap != null ? `${fmt(x.sock)}/${fmt(x.sockCap)}` : '';
      return `<div class="ptm ${BN(m) ? 'bench' : ''}" style="--pc:${col(i)}"><a class="ptm-pic" href="#pm-${esc(m.id)}" data-pmgo="${esc(m.id)}">${monPic(m)}</a><div class="ptm-b"><div class="ptm-n"><b>${esc(m.name || '')}</b>${x.lv ? `<span class="ptm-lv">Lv ${x.lv}</span>` : ''}${types.map(tchip).join('')}${x.aw ? `<small class="ptm-aw">각성 ${x.aw === 'c' ? '보조' : '대가'}</small>` : ''}${BN(m) ? '<small class="ptm-bn" title="대기(벤치) — 통솔점 · 【1/시】 · 기술점 셈에서 빠져요">대기</small>' : ''}</div>
    <div class="ptm-s">${x.pride ? `<span class="ptm-pr">${esc(x.pride)}</span><span>통솔 <b>${fmt(x.cost)}</b></span>` : ''}${x.dist ? `<span>분배 <b>${x.dist > 0 ? '+' : ''}${x.dist}</b></span>` : ''}${x.disc ? `<span>할인 <b>${x.disc}</b></span>` : ''}${x.once ? `<span><em class="ux-tag">1/시</em> <b>${x.once}</b></span>` : ''}${sc ? `<span>소켓 <b>${sc}</b></span>` : ''}</div>
    <div class="ptm-a">${m.ability ? `<span>${esc(m.ability)}</span>` : ''}${m.item ? `<span>${MK_ITEMICON.html(m.item)}${esc(m.item)}</span>` : ''}</div></div>${E && (!N().ST.plView || window.NT_MONED) ? `<div class="ptm-act">${E && !N().ST.plView ? `<button type="button" class="btn xs ghost ptm-bnb" data-bench="${esc(m.id)}" title="${BN(m) ? '출전으로 — 셈에 다시 넣어요' : '대기(벤치)로 — 통솔점 · 【1/시】 · 기술점 셈에서 빼요'}">${BN(m) ? '출전' : '대기'}</button>` : ''}${window.NT_MONED ? `<button type="button" class="btn xs ghost" data-moned="${esc(m.id)}" data-id="${esc(id)}" title="제작기 화면으로 고치기">✎</button>` : ''}</div>` : ''}</div>`;
    };
    /* 11-07 망령 「파티 서머리랑 포켓몬 카드 따로 둘 필요 있나 — 합치자」 · 「큰 각성체 카드는 그대로, 각성체 카드는 거기에 맞춘 전용으로」:
     각성체 = 큰 카드(awCards) · 대가 줄 · 원전 아래에 각성체 전용 카드(진홍 · 남색), PL 포켓몬 = 양피지 카드. 서머리 줄의 숫자(통솔 · 분배 · 할인 · 1/시 · 소켓) · 대기 단추는 카드 머리로 */
    const strip = (m, i) => {
      const x = D.mons[m.id] || {};
      const sc = x.sockCap != null ? `${fmt(x.sock)}/${fmt(x.sockCap)}` : '';
      const L = [
        x.pride && !isAw(m) ? `<span>통솔 <b>${fmt(x.cost)}</b></span>` : '',
        x.dist ? `<span>분배 <b>${x.dist > 0 ? '+' : ''}${x.dist}</b></span>` : '',
        x.disc ? `<span>할인 <b>${x.disc}</b></span>` : '',
        x.once ? `<span><em class="ux-tag">1/시</em> <b>${x.once}</b></span>` : '',
        sc ? `<span>소켓 <b>${sc}</b></span>` : ''
      ].filter(Boolean);
      return L.length ? `<div class="pmsum" style="--pc:${col(i)}">${L.join('')}</div>` : '';
    };
    /* 11-07 망령 「대기 버튼은 괜히 줄 밀리게 하지 말고 이름 줄 오른쪽 끝에」 */
    const bbtn = m =>
      E && !N().ST.plView
        ? `<button type="button" class="btn xs ghost ptm-bnb pmbn" data-bench="${esc(m.id)}" title="${BN(m) ? '출전으로 — 셈에 다시 넣어요' : '대기(벤치)로 — 통솔점 · 【1/시】 · 기술점 셈에서 빼요'}">${BN(m) ? '출전' : '대기'}</button>`
        : '';
    /* 11-11 망령 「대기 옆에 서브 버튼」: 미사그 1인 3체(3+3) 때 데려갈 PL 포켓몬 — 제작기 포켓몬 문서 sub 칸 · 트레이너마다 1체 */
    const pbtn = m =>
      E && !N().ST.plView
        ? `<button type="button" class="btn xs ${m.priv ? '' : 'ghost'} ptm-bnb pmbn pmpriv" data-mpriv="${esc(m.id)}" title="${m.priv ? '숨김 — 주인과 GM 만 본다 (제작기 · 세션 노트 · 웹툴). 누르면 공개' : '다른 플레이어에게 이 포켓몬만 숨긴다'}">${m.priv ? '🔒' : '숨기기'}</button>`
        : '';
    const sbtn = m =>
      E && !N().ST.plView && !isAw(m)
        ? `<button type="button" class="btn xs ${m.sub ? '' : 'ghost'} ptm-bnb pmbn pmsub" data-sub="${esc(m.id)}" data-tid="${esc(id)}" title="${m.sub ? '서브 해제' : subTip(id)}">${m.sub ? '서브 ✓' : '서브'}</button>`
        : '';
    const uParty = () => {
      const G0 = N().gm();
      const pl = ms.filter(m => !isAw(m)),
        aw = ms.filter(isAw).sort((a, b) => (a.awaken === 'free' ? 0 : 1) - (b.awaken === 'free' ? 0 : 1));
      const add = (k, n) =>
        E && (k !== 'aw' || G0) && n
          ? `<button type="button" class="btn xs" data-monadd="${k}" data-id="${esc(id)}" title="제작기에 새 시트를 만들어 바로 열어요">＋ ${k === 'aw' ? '각성체' : 'PL 포켓몬'}</button>`
          : '';
      return `${window.NT_FLD ? `<div class="ptfld"><b>트레이너 필드 전개</b><span class="sp"></span>${NT_FLD.chips(t, 't', t.id || id, '', E)}</div>` : ''}
    <div class="ptsub aw"><b>각성체</b><small>${aw.length} / 2 · GM이 짠다 · 통솔점을 쓰지 않는다</small>${skTO(awSock(D, ms), '각성체 2체 몫 · 1인 기준 (2체) 표')}${add('aw', aw.length < 2)}</div>${window.NT_AWK ? NT_AWK.idCard(id) : ''}
    ${aw.length ? `<div class="ptygrid awg">${aw.map(m => monCard(t, m, E, { univ: 1, aw: 1, awd: 1, strip: strip(m, ms.indexOf(m)), bench: bbtn(m) + sbtn(m), priv: pbtn(m), awx: awBig(id, t, ms, m, E) })).join('')}</div>` : ''}
    <div class="ptsub"><b>PL 포켓몬</b><small>${pl.length} / 4 · PL이 짠다</small>${skTO(D.sock, 'PL 4체 몫')}${add('pl', pl.length < 4)}</div>
    ${pl.length ? `<div class="ptygrid">${pl.map(m => monCard(t, m, E, { univ: 1, strip: strip(m, ms.indexOf(m)), bench: bbtn(m) + sbtn(m), priv: pbtn(m) })).join('')}</div>` : '<p class="mkpe">아직 없어요</p>'}`;
    };
    return `<section class="ux-sec ux-pt ${part === 'mons' ? 'ux-ptm' : ''} ${part === 'mons' && N().skin && N().skin() === 'univ' ? 'ux-pty' : ''}"><h4 class="ux-h"><span>${part === 'mons' ? (N().skin && N().skin() === 'univ' ? '파티' : '파티 서머리') : 'PT 서머리'}</span><small>${ms.length}체</small><span class="sp"></span>${D.sock && !UV ? `<small class="ptsk ${D.sock.u > D.sock.m ? 'warn' : ''}">PT 기술점 <b>${fmt(D.sock.u)}</b> / ${fmt(D.sock.m)}</small>` : ''}${part !== 'gauge' ? isockChip(id, t, D, E) : ''}</h4>
   ${G && D.items.length ? `<div class="ptgs">${D.items.map(gauge).join('')}</div>` : ''}
   ${Mo && part === 'mons' && N().skin && N().skin() === 'univ' ? uParty() : Mo && ms.length ? `<div class="ptms">${ms.map(mon).join('')}</div>` : ''}
   ${D.snap || part === 'mons' ? '' : '<div class="small dim" style="margin-top:6px">제작기에서 이 트레이너를 한 번 저장하면 통솔점 · 프라이드 · 소켓까지 보여요</div>'}</section>`;
  }
  function sideInfo(id) {
    const t = MK().trainer(id);
    if (!t) return '';
    const u = (t.unique || []).filter(x => x && x.name);
    const base = t.base || {};
    const det = t.detail || {};
    if (N().skin && N().skin() === 'univ') return '';
    if (window.NT_UNIV && !Object.values(det).some(Boolean) && !Object.values(base).some(v => v && typeof v !== 'object')) return '';
    return `<div class="card"><h3>제작기 정보 <small>읽기 전용</small></h3>${u.length && !window.NT_UNIV ? `<div class="sec">고유 포텐셜</div>${u.map(x => `<div style="margin-bottom:6px"><b>${esc(x.name)}</b><div class="small pre dim">${esc(String(x.eff || '').replace(/<br\s*\/?>/gi, '\n'))}</div></div>`).join('')}` : ''}
   ${
     Object.keys(det).length
       ? `<div class="sec">자질 메모</div><div class="kv">${Object.entries(det)
           .filter(([k, v]) => v)
           .slice(0, 12)
           .map(([k, v]) => `<b>${esc(k)}</b><span class="pre">${esc(String(v))}</span>`)
           .join('')}</div>`
       : ''
   }
   ${
     Object.keys(base).length
       ? `<div class="sec">기본</div><div class="kv">${Object.entries(base)
           .filter(([k, v]) => v && typeof v !== 'object')
           .slice(0, 12)
           .map(([k, v]) => `<b>${esc(k)}</b><span>${esc(String(v))}</span>`)
           .join('')}</div>`
       : ''
   }</div>`;
  }
  /* ---------- 제작기 ↔ 노트 (10-26 망령) ----------
   제작기 트레이너 doc: {ord, data:{name, kind, image, folder, priv, owner, ownerName, rp:{bg,goal,bond,style,note}, pids, …}}.
   노트 → 제작기: 이름 · 초상 · 종류(PC/NPC) · 공개 칸(rp) 만 보낸다. 비밀 칸 · GM 메모 · 세션 기록은 보내지 않는다. 제작기에 없으면 같은 id 로 새 트레이너를 만든다(폴더 고르기). */
  function fromTrainer(t, extra) {
    const o = { name: t.name || '', image: t.image || '', player: '', sub: '', log: [] };
    return Object.assign(o, extra || {});
  } /* 상세(공개 칸)는 제작기 트레이너에서 바로 읽으니 복사하지 않는다 */
  async function toMaker(id) {
    const KD = K();
    const NPC = U.mode === 'npc';
    const p = N().data(KD, id);
    if (!p) return;
    await MK().load(true);
    const t = MK().trainer(id);
    const DB = N().DBS();
    if (!DB.makerPut) return N().toast('이 화면에서는 제작기에 쓸 수 없어요');
    const myBio = bioMerge(NPC, p.bio, oldOf(p)).filter(x => x.v.trim());
    const nm = p.name || (t && t.name) || '';
    const fs = MK()
      .M.folders.slice()
      .sort((a, b) => (a.ord || 0) - (b.ord || 0));
    const camp = ((N().ST.campInfo || {}).name || '').trim();
    const guess =
      MK().linked()[0] ||
      (
        fs.find(f => camp && f.name && f.name.includes(camp) && (!NPC || /npc/i.test(f.name))) ||
        fs.find(f => camp && f.name && f.name.includes(camp)) ||
        {}
      ).id ||
      '';
    const fpath = f => {
      const L = [];
      let c = f,
        n = 0;
      while (c && n++ < 6) {
        L.unshift(c.name);
        c = c.parent ? fs.find(x => x.id === c.parent) : null;
      }
      return L.join(' / ');
    };
    const md = N()
      .openModal(`<div class="mhead"><h2>⇪ 제작기로 보내기</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <p class="small" style="margin-top:0">${t ? `제작기의 <b>「${esc(t.name)}」</b> 트레이너를 고쳐요.` : '제작기에 이 이름으로 <b>새 트레이너</b>를 만들어요. 능력치 · 포켓몬은 제작기에서 채워 주세요.'}</p>
   <div class="tomk"><div><b>이름</b><span>${esc(nm) || '—'}</span></div><div><b>초상</b><span>${p.image ? '노트 그림으로 바꿈' : t && t.image ? '제작기 그림 그대로' : '없음'}</span></div><div><b>종류</b><span>${NPC ? 'NPC' : 'PC'}</span></div><div><b>상세</b><span>${t ? '제작기 「상세」와 이미 같은 칸이라 따로 안 보내요' + (myBio.length ? ' (이 시트에만 있던 칸은 빈 곳에 채워요)' : '') : myBio.length ? myBio.map(x => esc(x.k)).join(' · ') : '비어 있음'}</span></div><div><b>안 보내는 것</b><span>비밀 칸 · GM 메모 · 세션 기록</span></div></div>
   ${t ? '' : `<div class="mrow" style="margin-top:10px"><label class="lbl">폴더<select id="tmF"><option value="">— 폴더 없음 —</option>${fs.map(f => `<option value="${esc(f.id)}" ${f.id === guess ? 'selected' : ''}>${esc(fpath(f))}${f.priv ? ' 🔒' : ''}</option>`).join('')}</select></label><label class="lbl">공개<select id="tmP"><option value="1" ${NPC ? 'selected' : ''}>🔒 비공개 (GM · 폴더 주인)</option><option value="" ${NPC ? '' : 'selected'}>모두</option></select></label></div><p class="small dim" style="margin:4px 0 0">비공개 폴더에 넣으면 트레이너도 그 폴더 주인의 비공개가 돼요.</p>`}
   <div class="mfoot"><span class="sp"></span><button class="btn pri" id="tmOk">${t ? '제작기 고치기' : '제작기에 만들기'}</button></div>`);
    $('#tmOk', md).onclick = async () => {
      const b = $('#tmOk', md);
      b.disabled = true;
      b.textContent = '보내는 중…';
      try {
        if (t) {
          const cur = await DB.makerGet('trainers', id);
          if (!cur) throw new Error('제작기 문서를 찾지 못했어요');
          const doc = JSON.parse(JSON.stringify(cur.data || {}));
          const d = doc.data || doc;
          d.name = d.name || nm;
          if (p.image && !d.image) d.image = p.image;
          d.kind = NPC ? 'npc' : d.kind || 'pc';
          {
            const L = bioMerge(d.kind === 'npc' || NPC, d.bio, d.rp);
            for (const x of myBio) {
              const e = L.find(y => y.k === x.k);
              if (!e) L.push(x);
              else if (!e.v.trim()) e.v = x.v;
            }
            d.bio = L.filter(x => x.v.trim());
            delete d.rp;
            delete d.rpAt;
          }
          await DB.makerPut('trainers', id, doc);
        } else {
          const fid = $('#tmF', md).value;
          const f = fs.find(x => x.id === fid);
          const priv = !!$('#tmP', md).value || !!(f && f.priv);
          const ord = Math.max(0, ...MK().M.trainers.map(x => +x._ord || 0)) + 1;
          const d = {
            name: nm || '새 트레이너',
            kind: NPC ? 'npc' : 'pc',
            pl: NPC ? '' : p.player || '',
            folder: fid,
            image: p.image || '',
            ranks: { 지시: 'C', 육성: 'C', 통솔: 'C', 능력: 'C' },
            detail: { 지시: '', 육성: '', 통솔: '', 능력: '' },
            solo: false,
            pts: [],
            extra: {},
            base: {},
            unique: [{ name: '', eff: '' }],
            ptMax: '',
            fields: [],
            sps: [],
            bio: myBio,
            pids: []
          };
          if (priv) {
            d.priv = true;
            if (f && f.owner) {
              d.owner = f.owner;
              d.ownerName = f.ownerName || '';
            }
          }
          await DB.makerPut('trainers', id, { ord, data: d });
        }
        N().closeModal();
        await MK().load(true);
        N().render();
        N().toast(t ? '제작기 트레이너를 고쳤어요' : '제작기에 새 트레이너를 만들었어요');
      } catch (e) {
        b.disabled = false;
        b.textContent = '다시 시도';
        N().toast('보내지 못했어요: ' + (e.message || e));
      }
    };
  }
  async function act(k, b) {
    const id = b.dataset.id || (U.sel === '~' ? '' : U.sel);
    try {
      await MK().load();
    } catch (e) {} /* 10-31: 제작기 사본 없이 고치면 노트에만 저장돼 나중에 되돌아간다 */
    if (k === 'reload') {
      N().toast('제작기 값 읽는 중…');
      await MK().load(true);
      N().render();
      N().toast('제작기 값을 다시 읽었어요 — 이 노트 화면만 바뀌어요. 웹툴 방 명단에 넣으려면 「⚔ 웹툴로」(바뀌는 것을 보여 주고 묻는다)');
      return;
    } /* 11-08 망령 「눌러도 아무것도 안 뜨니 뭘 알 수가 없네」 */
    if (k === 'mklink') {
      await MK().pickLinked();
      return;
    }
    if (k === 'mksup') {
      await MK().pickSupport();
      return;
    }
    if (k === 'mksync') {
      await mkSync();
      return;
    }
    const KD = K();
    const NPC = U.mode === 'npc';
    if (k === 'add' || k === 'mine') {
      await MK().load(true);
      let ts = MK()
        .trainers()
        .filter(t => !N().data('pc', t.id) && !N().data('npc', t.id));
      /* 11-13 망령 「골라 넣기 PC 쪽에서 왜 NPC 에 넣어 둔 것도 보이지」: PC · NPC 어느 쪽이든 이미 넣은 트레이너는 뺀다 (막대의 「아직 안 넣은」 수와 같게) */ if (
        NPC
      )
        ts.sort((a, b) => MK().isNpc(b) - MK().isNpc(a) || String(a.folder || '').localeCompare(String(b.folder || ''), 'ko'));
      if (k === 'mine') ts = ts.filter(t => t.id === N().me());
      if (!ts.length && !(k === 'add' && N().gm()))
        return N().toast(
          k === 'mine'
            ? '제작기에 내 좌석 id 의 트레이너가 없어요 (GM 이 좌석을 트레이너 id 로 만들어야 해요)'
            : '넣을 트레이너가 없어요 (제작기에서 먼저 만들어요)'
        );
      if (k === 'mine') {
        await N().put('pc', ts[0].id, { name: ts[0].name, image: ts[0].image || '', player: '', sub: '', order: pcs().length, log: [] }, 'pub');
        U.sel = ts[0].id;
        N().render();
        return;
      }
      /* 11-05 23:38 망령 「PC 넣기도 미사그 폴더에 연동된 것만 체크 · 전부 넣기 말고 지정한 것만 넣는 기능」: 이어 둔 폴더(하위 폴더 포함) 트레이너가 처음에 체크돼 있고 그것만 보인다. 카드를 눌러 체크를 켜고 끄고 「선택한 N명 넣기」 */
      const LS = new Set(
          MK()
            .linkedTrainers()
            .map(t => t.id)
        ),
        hasL = MK().linked().length > 0;
      const sel = new Set(ts.filter(t => LS.has(t.id)).map(t => t.id));
      const md = N().openModal(
        `<div class="mhead"><h2>${NPC ? 'NPC' : 'PC'} 넣기 — 제작기 트레이너${NPC ? ' <small class="dim">(NPC 로 표시된 것이 먼저)</small>' : ''}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div class="row" style="gap:6px;margin-bottom:8px"><input type="search" id="pkQ" placeholder="이름으로 찾기" style="flex:1">${N().gm() ? `<button type="button" class="btn sm" id="pkNew" title="제작기 없이 노트에서 새 시트를 만들고, 나중에 「⇪ 제작기로」로 보낼 수 있어요">＋ 새로 만들기</button>` : ''}</div>${(() => {
          const fs = [...new Set(ts.map(t => t.folder).filter(Boolean))];
          return fs.length
            ? `<div class="row" style="gap:4px;flex-wrap:wrap;margin-bottom:8px"><span class="small dim">폴더째 넣기:</span>${fs.map(f => `<button type="button" class="chip" data-pickfold="${esc(f)}">📁 ${esc(MK().folderName(f))} (${ts.filter(t => t.folder === f).length})</button>`).join('')}</div>`
            : '';
        })()}<div class="row pksel">${
          hasL
            ? `<label class="small"><input type="checkbox" id="pkLinked" checked> 이어 둔 폴더만 <b>${MK()
                .linked()
                .map(id => esc(MK().folderName(id)))
                .join(' · ')}</b> (${ts.filter(t => LS.has(t.id)).length})</label>`
            : ''
        }<span class="sp"></span><button type="button" class="btn xs ghost" id="pkOn">보이는 것 모두 체크</button><button type="button" class="btn xs ghost" id="pkOff">체크 풀기</button><button type="button" class="btn sm pri" id="pkGo">선택한 <b id="pkN">0</b>명 넣기</button></div>${hasL && !ts.some(t => LS.has(t.id)) ? '<p class="small dim" id="pkNone" style="margin:4px 0 8px">이어 둔 폴더의 트레이너는 모두 들어와 있어요 — 다른 폴더는 「이어 둔 폴더만」을 끄면 보여요.</p>' : ''}<div class="pcgrid" id="pkList">${ts.map(t => `<button type="button" class="pccard${sel.has(t.id) ? ' on' : ''}" data-pick="${esc(t.id)}" data-lk="${LS.has(t.id) ? 1 : ''}" data-q="${esc((t.name || '').toLowerCase())}"${hasL && !LS.has(t.id) ? ' hidden' : ''}><i class="pkck" aria-hidden="true">✓</i><span class="por" style="${t.image ? `background-image:url('${cssu(t.image)}')` : ''}"></span><span><b>${esc(t.name || t.id)}</b><small class="dim">${esc(MK().isNpc(t) ? 'NPC' : 'PC')}${t.folder ? ' · ' + esc(MK().folderName(t.folder)) : ''}</small><span class="rk">${['지시', '육성', '통솔', '능력'].map(x => `<span>${x} ${esc((t.ranks || {})[x] || '-')}</span>`).join('')}</span></span></button>`).join('')}</div>`,
        'wide'
      );
      const pn = $('#pkNew', md);
      if (pn)
        pn.onclick = async () => {
          const nm = await N().promptBox(NPC ? '새 NPC 이름' : '새 PC 이름', '', '');
          if (nm == null || !nm.trim()) return;
          N().closeModal(true);
          const nid = N().uid(NPC ? 'n' : 'p');
          await N().put(KD, nid, { name: nm.trim(), image: '', player: '', sub: '', order: pcs().length, log: [] }, NPC ? 'gm' : 'pub');
          U.sel = nid;
          N().render();
          N().toast('만들었어요 — 칸을 채운 뒤 「⇪ 제작기로」로 보낼 수 있어요');
        };
      const vis = () => {
        const q = $('#pkQ', md).value.toLowerCase();
        const lk = $('#pkLinked', md);
        const only = !!(lk && lk.checked);
        $$('[data-pick]', md).forEach(x => (x.hidden = (!!q && !x.dataset.q.includes(q)) || (only && !x.dataset.lk)));
        const no = $('#pkNone', md);
        if (no) no.hidden = !only;
      };
      const cnt = () => {
        $('#pkN', md).textContent = sel.size;
        $('#pkGo', md).disabled = !sel.size;
        $$('[data-pick]', md).forEach(x => x.classList.toggle('on', sel.has(x.dataset.pick)));
      };
      cnt();
      $('#pkQ', md).oninput = vis;
      {
        const lk = $('#pkLinked', md);
        if (lk) lk.onchange = vis;
      }
      $('#pkOn', md).onclick = () => {
        $$('[data-pick]', md).forEach(x => {
          if (!x.hidden) sel.add(x.dataset.pick);
        });
        cnt();
      };
      $('#pkOff', md).onclick = () => {
        sel.clear();
        cnt();
      };
      $('#pkGo', md).onclick = async () => {
        const list = ts.filter(t => sel.has(t.id));
        if (!list.length) return;
        N().closeModal();
        let n = pcs().length;
        await N().putMany(list.map(t => ({ kind: KD, id: t.id, data: fromTrainer(t, { order: n++ }), vis: NPC ? 'gm' : 'pub' })));
        U.sel = list[0].id;
        N().toast(`${list.length}명을 넣었어요`);
        N().render();
      };
      md.addEventListener('click', async e => {
        const pf = e.target.closest('[data-pickfold]');
        if (pf) {
          const list = ts.filter(t => t.folder === pf.dataset.pickfold);
          N().closeModal();
          let n = pcs().length;
          await N().putMany(list.map(t => ({ kind: KD, id: t.id, data: fromTrainer(t, { order: n++ }), vis: NPC ? 'gm' : 'pub' })));
          U.sel = (list[0] || {}).id || '';
          N().render();
          return;
        }
        const p = e.target.closest('[data-pick]');
        if (!p) return;
        const id = p.dataset.pick;
        if (sel.has(id)) sel.delete(id);
        else sel.add(id);
        cnt();
      });
      return;
    }
    if (k === 'edit') {
      const p = N().data(KD, id);
      if (!p) return;
      await MK().load();
      const tk = MK().trainer(id);
      const md = N().openModal(
        `<div class="mhead"><h2>${NPC ? 'NPC' : 'PC'} 기본 칸</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>${tk ? '<p class="small dim" style="margin:0 0 6px">제작기에 있는 트레이너예요. 이름 · 초상은 제작기에도 같이 저장돼요.</p>' : ''}<div class="mrow"><label class="lbl">이름${tk ? '' : ' (비우면 제작기 이름)'}<input id="pcName" type="text" value="${esc(nmOf(p, tk))}"></label><label class="lbl">${NPC ? '역할 · 소속' : '플레이어'}<input id="pcPl" type="text" value="${esc(p.player || '')}"></label><label class="lbl">한 줄<input id="pcSub" type="text" value="${esc(p.sub || '')}"></label>${N().gm() ? `<label class="lbl">공개${N().visSelect(N().doc(KD, id).vis, 'pcVis', { noPl: true })}</label>` : ''}</div><div class="sec">초상${tk ? '' : ' (비우면 제작기 초상)'}</div><div class="updz" id="pcDz"><div class="pv" style="${imOf(p, tk) ? `background-image:url('${cssu(imOf(p, tk))}')` : ''}"></div><b>＋ 그림</b></div><div class="row" style="margin-top:12px"><button class="btn xs ghost" id="pcImgX">초상 빼기</button><span class="sp"></span><button class="btn pri" id="pcOk">저장</button></div>`
      );
      let image = imOf(p, tk);
      N().bindDrop($('#pcDz', md), async fs => {
        try {
          image = await N().upload(fs[0], 'face', 'pc');
          $('#pcDz .pv', md).style.backgroundImage = `url('${cssu(image)}')`;
        } catch (x) {
          N().toast('올리기 실패: ' + x.message);
        }
      });
      $('#pcImgX', md).onclick = () => {
        image = '';
        $('#pcDz .pv', md).style.backgroundImage = '';
      };
      $('#pcOk', md).onclick = async () => {
        const v = $('#pcVis', md);
        const name = $('#pcName', md).value.trim();
        /* 10-29 망령: 제작기 트레이너면 이름 · 초상을 제작기에도 쓴다 (노트 칸은 사본) */
        const now = new Date().toISOString();
        const imCh = image !== imOf(p, tk);
        const imAt = imCh ? now : p.imageAt || '';
        const nmCh = !!name && name !== nmOf(p, tk);
        const nmAt = nmCh ? now : p.nameAt || '';
        if (tk && (nmCh || imCh)) {
          try {
            await MK().edit('trainers', id, d => {
              if (nmCh) {
                d.name = name;
                d.nameAt = nmAt;
              }
              if (imCh) {
                d.image = image;
                d.imageAt = imAt;
              }
            });
          } catch (x) {
            N().toast('제작기에 못 썼어요 — 노트 초상이 먼저 보이고, GM 이 열 때 다시 넣어요: ' + (x.message || x));
          }
        }
        await N().put(
          KD,
          id,
          Object.assign(
            {},
            await fresh(KD, id),
            { name, player: $('#pcPl', md).value.trim(), sub: $('#pcSub', md).value.trim(), image },
            imAt ? { imageAt: imAt } : {},
            nmAt ? { nameAt: nmAt } : {}
          ),
          v ? v.value : undefined
        );
        N().closeModal();
        N().render();
      };
      return;
    }
    /* 10-30 망령 「학생증은 클릭하면 안쪽 내용(이름 소속 학번 담당 자질 등)을 바꿀 수 있게」.
     이름 · 사진 · 자질은 제작기 트레이너에 쓴다(제작기에 없으면 이 시트에만). 소속 = p.sub · 학번 = p.stuNo(비우면 자동) · 담당 = p.player */
    if (k === 'idedit') {
      const p = N().data(KD, id);
      if (!p || !canEditPc(id)) return;
      await MK().load();
      const tk = MK().trainer(id);
      const rk = Object.assign({}, (tk && tk.ranks) || {});
      /* 10-30 망령 「학생증 고치기에 입력 칸 UI 도 좀 개선하고 여기서 스탠딩 이미지나 표정을 넣어 둘 수 있도록 — 제작기에도 있던, 웹툴로 넘길 수 있는 그 기능」:
      두 장(학생증 · 스탠딩 · 표정). 스탠딩 = 제작기 트레이너 stands[{label(표정 이름), src, point(보정 px), kind}] · standActive(기본) — 제작기와 같은 칸이라 웹툴 명단 「제작기 동기화」 때 무대 그림으로 넘어간다 */
      const RK = [
        'S',
        'AAA+',
        'AAA',
        'AAA-',
        'AA+',
        'AA',
        'AA-',
        'A+',
        'A',
        'A-',
        'B+',
        'B',
        'B-',
        'C+',
        'C',
        'C-',
        'D+',
        'D',
        'D-',
        'E+',
        'E',
        'E-'
      ];
      /* 11-21 망령 「세션 노트에 트레이너가 아니더라도 NPC 를 만들어서 웹툴 인물 정리 쪽에 올릴 수 있게」: 제작기에 없는 노트 전용 시트는 스탠딩을 이 시트 문서(p.stands · p.standActive)에 둔다. 웹툴 「인물 관리 → 📓 노트에서」가 읽어 간다 */
      const stSrc = tk || p;
      let stands = JSON.parse(JSON.stringify(Array.isArray(stSrc.stands) ? stSrc.stands : []));
      let sAct = Math.max(0, Math.min(stands.length - 1, +stSrc.standActive || 0));
      let stCh = false;
      const fld = (lab, html, cls) => `<label class="idfl ${cls || ''}"><span>${lab}</span>${html}</label>`;
      const kk0 = idKindOf(p, NPC);
      const KN = IDKS()[kk0][0];
      const md = N().openModal(
        `<div class="mhead"><h2>${KN} 고치기</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
    <div class="idtabs" role="tablist"><button type="button" class="on" data-idt="card" role="tab">🪪 ${KN}</button><button type="button" data-idt="stand" role="tab">🧍 스탠딩 · 표정 <small id="idStN">${stands.length || ''}</small></button></div>
    <div class="idpane" data-pane="card">
     <div class="idtop"><div class="idph"><div class="updz" id="idDz"><div class="pv" style="${imOf(p, tk) ? `background-image:url('${cssu(imOf(p, tk))}')` : ''}"></div><b>사진</b><span>끌어다 놓기 · 누르기</span></div><button type="button" class="btn xs ghost" id="idImgX">사진 빼기</button></div>
      <div class="idmain"><fieldset class="idfs"><legend>종류 · 상태 <small>증 모양 · 도장</small></legend><div class="idkp">${Object.entries(IDKS())
        .map(
          ([k, v]) =>
            `<label class="idkc idk-${k}"><input type="radio" name="idKind" value="${k}" ${k === kk0 ? 'checked' : ''}><span>${esc(v[0])}<small>${esc(v[1])}</small></span></label>`
        )
        .join('')}</div>
        <div class="idsp">${[['', '정상'], ...Object.entries(IDST()).map(([k, v]) => [k, v[0]])].map(([k, n]) => `<label class="idsc2 ${k ? 'ids-' + k : ''}"><input type="radio" name="idStat" value="${k}" ${(p.idStat || '') === k ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>
       <fieldset class="idfs"><legend>기본</legend><div class="idg">${fld('성명', `<input id="idName" type="text" value="${esc(nmOf(p, tk))}" class="big">`, 'w2')}${fld(NPC ? '직위' : '소속', `<input id="idSub" type="text" value="${esc(p.sub || '')}" placeholder="예: 고고학과 2학년">`)}${fld(NPC ? '번호' : '학번', `<input id="idNo" type="text" value="${esc(p.stuNo || '')}" placeholder="${esc(stuNo(id, kk0, !NPC))} (비우면 자동)">`)}${NPC ? '' : fld('담당', `<input id="idPl" type="text" value="${esc(p.player || '')}" placeholder="플레이어">`)}</div></fieldset>
       ${tk ? `<fieldset class="idfs"><legend>자질 <small>제작기 포인트 · 레벨 계산도 따라 바뀌어요</small></legend><div class="idrk">${['지시', '육성', '통솔', '능력'].map(q => `<label class="idrkc"><span>${q}</span><input data-rk="${q}" type="text" list="idRkL" value="${esc(rk[q] || '')}" autocomplete="off" maxlength="4"></label>`).join('')}</div><datalist id="idRkL">${RK.map(r => `<option value="${r}">`).join('')}</datalist></fieldset>` : ''}</div></div>
     <fieldset class="idfs"><legend>기재 사항 <small>${NPC ? '교직원증' : '학생증'} 아래칸</small></legend><div class="idg">${fld(NPC ? '연구실' : '기숙사', `<input id="idDorm" type="text" value="${esc(p.dorm || '')}" placeholder="${NPC ? '예: 제2 연구동 301호' : '예: 동 기숙사 204호'}">`)}${fld(NPC ? '담당 과목' : '동아리', `<input id="idClub" type="text" value="${esc(p.club || '')}" placeholder="${NPC ? '예: 각성체 생태학' : '예: 모의전 연구회'}">`)}${fld('한마디', `<input id="idMotto" type="text" value="${esc(p.motto || '')}" placeholder="좌우명 · 자기소개 한 줄">`, 'w2')}${fld('비고', `<textarea id="idNote" rows="3" placeholder="학생증 뒷면에 적어 둘 것 — 특기 · 알레르기 · 비상 연락 · 소문 …">${esc(p.idNote || '')}</textarea>`, 'w2')}</div></fieldset>
     ${tk ? '<p class="small dim" style="margin:6px 0 0">이름 · 사진 · 자질은 제작기 트레이너에도 같이 저장돼요.</p>' : ''}
    </div>
    <div class="idpane" data-pane="stand" hidden>${`<p class="small dim" style="margin:0 0 8px">웹툴(오레마스) 무대에 서는 그림이에요 — ${tk ? '제작기 「스탠딩」과 같은 칸이라 웹툴 명단의 「제작기 동기화」 때 넘어가요.' : '제작기에 없는 노트 전용 시트라 이 시트에 저장돼요. 웹툴 「인물 관리 → 📓 노트에서」로 가져가요.'} <b>파일 이름이 표정 이름</b>이 되고, 같은 이름이면 그림만 바뀌어요. ★ = 기본 표정. 투명 PNG 그대로 올라가요 (5MB 까지).</p>
     <div class="updz idstdz" id="idStDz"><b>＋ 스탠딩 · 표정 그림 올리기</b><span>여러 장 한 번에 끌어 놓기 · 누르기 — 예: 기본.png · 웃음.png · 화남.png</span></div><div class="idst" id="idSt"></div>`}</div>
    <div class="row" style="margin-top:12px"><span class="small dim" id="idMsg"></span><span class="sp"></span><button class="btn pri" id="idOk">저장</button></div>`,
        'idedm'
      );
      /* 11-07: 종류를 바꾸면 칸 이름(소속/학번 · 기숙사/동아리 …)과 창 제목도 그 증에 맞게 */
      {
        const relab = () => {
          const k = ($('input[name="idKind"]:checked', md) || {}).value || kk0;
          const K = IDKS()[k] || IDKS()[kk0];
          const LB = lab(k);
          const sp = sel => {
            const el = $(sel, md);
            const s2 = el && el.closest('label') && el.closest('label').querySelector('span');
            return s2;
          };
          const a = sp('#idSub'),
            b2 = sp('#idNo'),
            c = sp('#idDorm'),
            d2 = sp('#idClub');
          if (a) a.textContent = K[2];
          if (b2) b2.textContent = K[3];
          if (c) c.textContent = LB[0];
          if (d2) d2.textContent = LB[1];
          const h = $('.mhead h2', md);
          if (h) h.textContent = K[0] + ' 고치기';
          const tb = $('[data-idt="card"]', md);
          if (tb) tb.textContent = '🪪 ' + K[0];
        };
        $$('input[name="idKind"]', md).forEach(x => x.addEventListener('change', relab));
        relab();
      }
      $$('[data-idt]', md).forEach(
        b2 =>
          (b2.onclick = () => {
            $$('[data-idt]', md).forEach(x => x.classList.toggle('on', x === b2));
            $$('[data-pane]', md).forEach(x => (x.hidden = x.dataset.pane !== b2.dataset.idt));
          })
      );
      let image = imOf(p, tk);
      N().bindDrop($('#idDz', md), async fs => {
        try {
          image = await N().upload(fs[0], 'face', 'pc');
          $('#idDz .pv', md).style.backgroundImage = `url('${cssu(image)}')`;
        } catch (x) {
          N().toast('올리기 실패: ' + x.message);
        }
      });
      $('#idImgX', md).onclick = () => {
        image = '';
        $('#idDz .pv', md).style.backgroundImage = '';
      };
      const stBox = $('#idSt', md);
      const stDraw = () => {
        if (!stBox) return;
        $('#idStN', md).textContent = stands.length || '';
        stBox.innerHTML = stands.length
          ? stands
              .map(
                (
                  s2,
                  i
                ) => `<div class="idsc ${i === sAct ? 'on' : ''}" data-si="${i}"><button type="button" class="idscp" data-sdef="${i}" title="눌러서 기본 표정으로"><img src="${esc(s2.src)}" alt="" loading="lazy">${i === sAct ? '<span class="idscb">★ 기본</span>' : ''}</button>
     <input type="text" data-slab="${i}" value="${esc(s2.label || '')}" placeholder="표정 이름" aria-label="표정 이름">
     <div class="idscf"><select data-skind="${i}" title="웹툴 무대에 서는 모양">${[
       ['', '모양 자동'],
       ['stand', '스탠딩'],
       ['portrait', '초상 틀']
     ]
       .map(([v, n]) => `<option value="${v}" ${(s2.kind || '') === v ? 'selected' : ''}>${n}</option>`)
       .join(
         ''
       )}</select><input type="number" data-spt="${i}" value="${+s2.point || 0}" title="보정 — 위로 올릴 px (음수면 내림)" aria-label="보정"><button type="button" class="btn xs ghost danger" data-sdel="${i}" aria-label="지우기">×</button></div></div>`
              )
              .join('')
          : '<div class="small dim" style="padding:8px 2px">아직 없어요 — 없으면 웹툴은 사진(초상)으로 세워요.</div>';
      };
      if (stBox) {
        stDraw();
        N().bindDrop(
          $('#idStDz', md),
          async fs => {
            let add = 0,
              rep = 0,
              bad = 0;
            for (const f of fs) {
              if (f.size > 5 * 1024 * 1024) {
                bad++;
                continue;
              }
              try {
                N().toast('올리는 중… ' + f.name);
                const u = await N().DBS().uploadImage(`stands/${id}`, f);
                const label = (f.name || '').replace(/\.[^.]+$/, '').trim() || '기본';
                const e = stands.find(x => (x.label || '') === label);
                if (e) {
                  e.src = u;
                  rep++;
                } else {
                  stands.push({ label: label.slice(0, 40), src: u, point: 0 });
                  add++;
                }
              } catch (x) {
                bad++;
              }
            }
            stCh = true;
            stDraw();
            N().toast(
              `스탠딩 ${add}장 추가${rep ? ` · ${rep}장 교체` : ''}${bad ? ` · ${bad}장 실패(5MB 넘거나 오류)` : ''} — 저장을 눌러야 들어가요`
            );
          },
          true,
          'image/png,image/webp,image/gif,image/jpeg'
        );
        stBox.addEventListener('click', e => {
          const d = e.target.closest('[data-sdef]');
          if (d) {
            sAct = +d.dataset.sdef;
            stCh = true;
            stDraw();
            return;
          }
          const x = e.target.closest('[data-sdel]');
          if (x) {
            const i = +x.dataset.sdel;
            stands.splice(i, 1);
            if (sAct > i || sAct >= stands.length) sAct = Math.max(0, sAct - 1);
            stCh = true;
            stDraw();
          }
        });
        stBox.addEventListener('input', e => {
          const t2 = e.target;
          if (t2.dataset.slab != null) {
            stands[+t2.dataset.slab].label = t2.value.slice(0, 40);
            stCh = true;
          } else if (t2.dataset.spt != null) {
            stands[+t2.dataset.spt].point = +t2.value || 0;
            stCh = true;
          }
        });
        stBox.addEventListener('change', e => {
          const t2 = e.target;
          if (t2.dataset.skind != null) {
            const s2 = stands[+t2.dataset.skind];
            if (t2.value) s2.kind = t2.value;
            else delete s2.kind;
            stCh = true;
          }
        });
      }
      const cleanSt = () =>
        stands
          .filter(x => x && /^https?:\/\//.test(String(x.src || '')))
          .map(x =>
            Object.assign(
              {
                label:
                  String(x.label || '기본')
                    .trim()
                    .slice(0, 40) || '기본',
                src: x.src,
                point: +x.point || 0
              },
              x.kind ? { kind: x.kind } : {}
            )
          );
      $('#idOk', md).onclick = async () => {
        const b = $('#idOk', md);
        b.disabled = true;
        const name = $('#idName', md).value.trim();
        const R = {};
        $$('[data-rk]', md).forEach(x => {
          R[x.dataset.rk] = x.value.trim().toUpperCase();
        });
        const rkCh = tk && Object.keys(R).some(q => R[q] !== (rk[q] || ''));
        const now = new Date().toISOString();
        const imCh = image !== imOf(p, tk);
        const imAt = imCh ? now : p.imageAt || '';
        const nmCh = !!name && name !== nmOf(p, tk);
        const nmAt = nmCh ? now : p.nameAt || '';
        const mkCh = tk && (nmCh || imCh || rkCh || stCh);
        try {
          if (mkCh)
            await MK().edit('trainers', id, d => {
              if (nmCh) {
                d.name = name;
                d.nameAt = nmAt;
              }
              if (imCh) {
                d.image = image;
                d.imageAt = imAt;
              }
              if (rkCh) d.ranks = Object.assign({}, d.ranks || {}, R);
              if (stCh) {
                d.stands = cleanSt();
                d.standActive = Math.max(0, Math.min(d.stands.length - 1, sAct));
              }
            });
        } catch (x) {
          N().toast('제작기에 못 썼어요 — 노트 사진이 먼저 보이고, GM 이 열 때 다시 넣어요: ' + (x.message || x));
        }
        const pl = $('#idPl', md);
        await N().put(
          KD,
          id,
          Object.assign(
            {},
            await fresh(KD, id),
            imAt ? { imageAt: imAt } : {},
            nmAt ? { nameAt: nmAt } : {},
            {
              name,
              sub: $('#idSub', md).value.trim(),
              stuNo: $('#idNo', md).value.trim(),
              player: pl ? pl.value.trim() : p.player || '',
              image,
              idKind: ($('input[name="idKind"]:checked', md) || {}).value || '',
              idStat: ($('input[name="idStat"]:checked', md) || {}).value || '',
              dorm: $('#idDorm', md).value.trim(),
              club: $('#idClub', md).value.trim(),
              motto: $('#idMotto', md).value.trim(),
              idNote: $('#idNote', md).value.trim()
            },
            !tk && stCh
              ? (() => {
                  const L = cleanSt();
                  return { stands: L, standActive: Math.max(0, Math.min(L.length - 1, sAct)) };
                })()
              : {}
          )
        );
        if (stCh && tk) await MK().load(true);
        N().closeModal();
        N().render();
      };
      return;
    }
    if (k === 'editbox') {
      const key = b.dataset.k,
        kind = b.dataset.kind;
      const docId = kind === 'sec' ? KD + ':' + id : id;
      const cur = N().data(kind, docId) || {};
      const lab = ([...PUB(), ...PRIV, ['t', 'GM 메모']].find(x => x[0] === key) || ['', '메모'])[1];
      const md = N().openModal(
        `<div class="mhead"><h2>${esc(lab)}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><textarea id="bxT" rows="8">${esc(cur[key] || '')}</textarea><div class="row" style="margin-top:10px"><span class="small dim">${kind === 'pc' || kind === 'npc' ? '이 시트의 공개 설정대로 보여요' : kind === 'pcp' ? '본인과 GM 에게만 보여요' : 'GM 에게만 보여요'}</span><span class="sp"></span><button class="btn pri" id="bxOk">저장</button></div>`
      );
      $('#bxT', md).focus();
      $('#bxOk', md).onclick = async () => {
        const n = Object.assign({}, cur, { [key]: $('#bxT', md).value.trim() });
        const vis = kind === 'pc' || kind === 'npc' ? undefined : kind === 'pcp' ? 'pl:' + id : 'gm';
        if ((kind === 'pc' || kind === 'npc') && !N().doc(kind, id)) return N().toast('시트를 찾지 못했어요 — 새로고침해 주세요');
        await N().put(kind, docId, n, vis);
        N().closeModal();
      };
      return;
    }
    if (k === 'editgrp') {
      const g = b.dataset.g,
        gk = b.dataset.gk;
      const t = MK().trainer(id);
      if (gk === 'priv' || gk === 'gm') {
        const kind = gk === 'priv' ? 'pcp' : 'sec',
          docId = gk === 'priv' ? id : KD + ':' + id;
        const cur = N().data(kind, docId) || {};
        const F = gk === 'priv' ? PRIV : [['t', g]];
        const md = N().openModal(
          `<div class="mhead"><h2>${esc(g)}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div class="rpged">${F.map(([kk, l]) => `<label class="rpgf"><span>${esc(l)}</span><textarea data-gf="${kk}" rows="${F.length > 1 ? 6 : 10}">${esc(cur[kk] || '')}</textarea></label>`).join('')}</div>
     <div class="row" style="margin-top:10px"><span class="small dim">${gk === 'priv' ? '본인과 GM 에게만 보여요' : 'GM 에게만 보여요'}</span><span class="sp"></span><button class="btn pri" id="gOk">저장</button></div>`,
          'rpgm'
        );
        const f0 = $('[data-gf]', md);
        if (f0) f0.focus();
        $('#gOk', md).onclick = async () => {
          const n = Object.assign({}, cur);
          $$('[data-gf]', md).forEach(x => {
            n[x.dataset.gf] = x.value.replace(/\s+$/, '');
          });
          await N().put(kind, docId, n, gk === 'priv' ? 'pl:' + id : 'gm');
          N().closeModal();
        };
        return;
      }
      const L0 = sheetBio(id, NPC);
      const fixedL = bioDef(t ? t.kind === 'npc' || NPC : NPC);
      let items = L0.filter(x => grpOf(x.k) === g).map(x => ({ k: x.k, v: x.v, fixed: fixedL.includes(x.k) }));
      const isMemo = g === '메모';
      const md = N().openModal(
        `<div class="mhead"><h2>${esc(g)}</h2><span class="small dim" style="margin-left:8px">${esc(items.map(x => x.k).join(' · '))}</span><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div class="rpged" id="gF"></div>
    <div class="row" style="margin-top:10px">${isMemo ? '<button class="btn xs ghost" id="gAdd" title="제작기 「상세」의 「+ 항목」과 같아요">＋ 항목</button>' : ''}<span class="small dim">${t ? '제작기 트레이너 「상세」에 바로 저장돼요' : '이 시트에 저장 · 「⇪ 제작기로」를 누르면 제작기 「상세」로 가요'}</span><span class="sp"></span><button class="btn pri" id="gOk">저장</button></div>`,
        'rpgm'
      );
      const draw = () => {
        $('#gF', md).innerHTML = items
          .map(
            (x, i) =>
              `<label class="rpgf" data-i="${i}"><span>${esc(x.k)}${x.fixed ? '' : ` <button type="button" class="linkbtn small danger" data-gdel="${i}" title="이 항목 지우기">지우기</button>`}</span><textarea data-gi="${i}" rows="${Math.min(12, Math.max(3, String(x.v || '').split('\n').length + 1))}">${esc(x.v || '')}</textarea></label>`
          )
          .join('');
      };
      const keep = () =>
        $$('[data-gi]', md).forEach(x => {
          items[+x.dataset.gi].v = x.value;
        });
      draw();
      const f0 = $('[data-gi]', md);
      if (f0) f0.focus();
      $('#gF', md).addEventListener('click', e => {
        const d = e.target.closest('[data-gdel]');
        if (!d) return;
        e.preventDefault();
        keep();
        items[+d.dataset.gdel].del = true;
        items[+d.dataset.gdel].v = '';
        $('[data-i="' + d.dataset.gdel + '"]', md).hidden = true;
      });
      const ga = $('#gAdd', md);
      if (ga)
        ga.onclick = async () => {
          keep();
          const n = await N().promptBox('새 항목 이름', '', '예: 좋아하는 것 · 대사 · 외모');
          if (n == null || !n.trim()) return;
          const k2 = n.trim();
          if (L0.some(x => x.k === k2) || items.some(x => x.k === k2)) return N().toast('같은 이름의 항목이 이미 있어요');
          items.push({ k: k2, v: '', fixed: false, fresh: true });
          draw();
          const ls = $$('[data-gi]', md);
          ls[ls.length - 1].focus();
        };
      $('#gOk', md).onclick = async () => {
        keep();
        const ch = {};
        for (const x of items) {
          if (x.del) {
            if (!x.fresh) ch[x.k] = null;
            continue;
          }
          const v = String(x.v || '').replace(/\s+$/, '');
          const was = (L0.find(q => q.k === x.k) || { v: '' }).v;
          if (v !== was || x.fresh) ch[x.k] = v;
        }
        if (!Object.keys(ch).length) return N().closeModal();
        const ok = $('#gOk', md);
        ok.disabled = true;
        try {
          await bioSave(id, ch);
          N().closeModal();
        } catch (e) {
          ok.disabled = false;
          N().toast(e.message || String(e));
        }
      };
      return;
    }
    if (k === 'editbio' || k === 'bioadd') {
      let lab = b.dataset.bk || '';
      if (k === 'bioadd') {
        const n = await N().promptBox('새 항목 이름', '', '예: 좋아하는 것 · 대사 · 외모');
        if (n == null || !n.trim()) return;
        lab = n.trim();
      }
      const L0 = sheetBio(id, NPC);
      const cur = (L0.find(x => x.k === lab) || { v: '' }).v;
      const t =
        MK().trainer(id) ||
        (N().DBS().makerGet
          ? await N()
              .DBS()
              .makerGet('trainers', id)
              .then(r => r && Object.assign({ id }, (r.data && r.data.data) || r.data || {}))
              .catch(() => null)
          : null);
      const fixed = bioDef(t ? t.kind === 'npc' || NPC : NPC).includes(lab);
      const md = N().openModal(
        `<div class="mhead"><h2>${esc(lab)}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><textarea id="bxT" rows="8">${esc(cur)}</textarea><div class="row" style="margin-top:10px"><span class="small dim">${t ? '제작기 트레이너 「상세」에 바로 저장돼요 · 오레마스엔 「제작기 동기화」로' : '이 시트에 저장 · 「⇪ 제작기로」를 누르면 제작기 「상세」로 가요'}</span><span class="sp"></span>${fixed ? '' : '<button class="btn xs ghost danger" id="bxDel">항목 지우기</button>'}<button class="btn pri" id="bxOk">저장</button></div>`
      );
      $('#bxT', md).focus();
      const save = async v => {
        const set = L => {
          const e = L.find(x => x.k === lab);
          if (v == null) {
            const i = L.indexOf(e);
            if (i >= 0) L.splice(i, 1);
          } else if (e) e.v = v;
          else L.push({ k: lab, v });
          return L.filter(x => String(x.v || '').trim()).map(x => ({ k: x.k, v: x.v }));
        };
        if (t) {
          const DB = N().DBS();
          if (!DB.makerPut) return N().toast('이 화면에서는 제작기에 쓸 수 없어요');
          const curD = await DB.makerGet('trainers', id);
          if (!curD) return N().toast('제작기 문서를 찾지 못했어요');
          const doc = JSON.parse(JSON.stringify(curD.data || {}));
          const d = doc.data || doc;
          const p = N().data(KD, id) || {};
          const pb = pend(p, d, 'bio');
          d.bio = set(bioMerge(d.kind === 'npc' || NPC, pb ? bioOver(d.bio, p.bio) : d.bio, d.rp, oldOf(p)));
          if (pb) d.bioAt = p.bioAt;
          delete d.rp;
          delete d.rpAt;
          await DB.makerPut('trainers', id, doc);
          if (Object.keys(oldOf(p)).length && N().doc(KD, id)) {
            const np = Object.assign({}, p);
            for (const kk of ['bg', 'goal', 'bond', 'style', 'note']) delete np[kk];
            await N().put(KD, id, np);
          } /* 옮겨 간 예전 노트 칸은 비운다 */
          await MK().load(true);
          N().render();
        } else {
          if (!N().doc(KD, id)) return N().toast('시트를 찾지 못했어요 — 새로고침해 주세요');
          await N().patch(KD, id, p => {
            p.bio = set(bioMerge(NPC, p.bio, oldOf(p)));
            p.bioAt = new Date().toISOString();
            for (const kk of ['bg', 'goal', 'bond', 'style', 'note']) delete p[kk];
          });
        }
        N().closeModal();
      };
      $('#bxOk', md).onclick = () => save($('#bxT', md).value.replace(/\s+$/, ''));
      const bd = $('#bxDel', md);
      if (bd) bd.onclick = () => save(null);
      return;
    }
    if (k === 'bioall') {
      await MK().load(true);
      const L = pcs().filter(p => Object.keys(oldOf(p)).length && MK().trainer(p.id));
      if (!L.length) return N().toast('옮길 칸이 없어요');
      if (
        !(await N().confirmBox(
          `${L.length}개 시트의 예전 공개 칸을 제작기 트레이너 「상세」의 빈 칸으로 옮길까요? 제작기에 이미 적힌 칸은 덮어쓰지 않아요.`,
          '옮기기'
        ))
      )
        return;
      const DB = N().DBS();
      let n = 0;
      for (const p of L) {
        try {
          const curD = await DB.makerGet('trainers', p.id);
          if (!curD) continue;
          const doc = JSON.parse(JSON.stringify(curD.data || {}));
          const d = doc.data || doc;
          d.bio = bioMerge(d.kind === 'npc' || NPC, d.bio, d.rp, oldOf(p)).filter(x => String(x.v || '').trim());
          delete d.rp;
          delete d.rpAt;
          await DB.makerPut('trainers', p.id, doc);
          const np = Object.assign({}, N().data(KD, p.id) || {});
          for (const kk of ['bg', 'goal', 'bond', 'style', 'note']) delete np[kk];
          await N().put(KD, p.id, np);
          n++;
        } catch (e) {
          console.warn('bioall', p.id, e);
        }
      }
      await MK().load(true);
      N().render();
      N().toast(`${n}개 시트를 옮겼어요`);
      return;
    }
    if (k === 'tomk') return toMaker(id);
    if (k === 'frommk') {
      await MK().load(true);
      const t = MK().trainer(id);
      if (!t) return N().toast('제작기에 이 트레이너가 없어요');
      const p = N().data(KD, id) || {};
      if (
        !(await N().confirmBox(
          `제작기의 「${t.name}」 이름 · 초상으로 이 시트를 덮어쓸까요? (상세 칸은 늘 제작기와 같아요) 세션 기록 · 비밀 칸 · GM 메모는 그대로예요.`,
          '가져오기'
        ))
      )
        return;
      await N().put(KD, id, Object.assign({}, p, fromTrainer(t, { order: p.order, log: p.log || [], player: p.player || '', sub: p.sub || '' })));
      N().toast('제작기에서 가져왔어요');
      return;
    }
    if (k === 'logadd') {
      const s = await N().promptBox('몇 세션? (예: 3)', '', '');
      if (s == null) return;
      const t = await N().promptBox('기록', '', '한 줄');
      if (t == null || !t.trim()) return;
      await N().patch(KD, id, p => {
        p.log = p.log || [];
        p.log.push({ s: s.trim(), t: t.trim(), at: Date.now() });
      });
      return;
    }
    if (k === 'logdel') {
      if (!(await N().confirmBox('이 세션 기록을 지울까요?', '지우기'))) return;
      await N().patch(KD, id, p => {
        (p.log || []).splice(+b.dataset.i, 1);
      });
      return;
    }
    if (k === 'del') {
      const p = N().data(KD, id);
      if (
        !(await N().confirmBox(
          `「${p.name || id}」 시트를 캠페인에서 뺄까요? (제작기 트레이너는 그대로예요 · 설정 탭 「🗑 최근 지운 것」에서 되살릴 수 있어요)`,
          '빼기'
        ))
      )
        return;
      await N().del(KD, id);
      if (N().doc('pcp', id)) await N().del('pcp', id);
      if (N().doc('sec', KD + ':' + id)) await N().del('sec', KD + ':' + id);
      U.sel = '';
      return;
    }
  }
  /* 10-30 망령 「PC 시트 옆에 NPC 시트」: 시트 탭 작은 탭 「PC 시트 · NPC 시트」 = 화면 pc · npc (같은 그리기, U.mode 만 다름).
    예전 부르는 법(MOD.pc.mode('npc') 뒤 go('pc'))은 NPC 시트 화면으로 넘긴다 */
  const as = m => el => {
    if (m === 'pc' && U.want === 'npc') {
      U.want = '';
      const s = U.sel;
      setTimeout(() => {
        U.mode = 'npc';
        U.sel = s;
        N().go('npc');
      }, 0);
      return;
    }
    U.want = '';
    if (U.mode !== m) {
      U.mode = m;
      U.sel = '';
    }
    render(el);
  };
  N().MOD.pc = {
    render: as('pc'),
    mode: m => {
      U.mode = m;
      U.sel = '';
      U.want = m;
    },
    select: id => {
      U.sel = id;
    }
  };
  N().MOD.npc = {
    render: as('npc'),
    mode: m => {
      U.mode = m;
      U.sel = '';
      U.want = m;
    },
    select: id => {
      U.sel = id;
    }
  };
})();
