/* ---------- 관계 칸 · 관계 적기 ----------
   12-11 망령 「시트 … 관계도랑 연동해서 해당 캐릭터 관계 적고 한눈에 볼 수 있는 칸」 → 「카드 보관소 칸 낭비중인데 관계를 저기다 큼직하게」
   → 「UI 좀 더 꾸며봐 · 다다닥 붙이지 말고 · 필터링 · 폴더 관리」「PVP 애들이나 객원 같은건 꺼둘 수 있어야지」
   → 「클릭하고 새창 띄울 필욘 없잖아 · 같은 UI」 → 11:07 「기존처럼 새 창이 뜨는건 좋은데 대상을 누르니까 거기서 창이 하나 더 떠서 불편」:
     창은 하나. 상대를 눌러도 같은 창에서 고르기는 그대로 두고(고른 사람 표시) 오른쪽 적기 칸만 채운다.
   - sheetSec(sid): 시트 은열쇠 카드 칸 오른쪽의 관계 칸 (univ_ui deckSec 이 부른다)
   - open(o): 관계 적기 · 고치기 창. 관계도 보드의 실 잇기 · 실 고치기(graph_ui newRel · editRel)도 이 창
   창은 한 번에 하나(CUR). 적던 글은 CUR.S 에 바로 담아 다시 그려도 남는다.
   데이터는 관계도의 rels {a, b, label, kind, two, note, log, om} — 11:11 망령 「관계글이 한 칸이어서야 · 있었던 일들을 여럿 적으면서 추가」「메모는 왜 저리 넓은」「랭크 설정」:
   log = [{t, at}] 있었던 일(여러 줄, 더해 감) · om = {rank 0~10, shock} 웹툴 관계도의 랭크 · 쇼크(notes_link 가 주고받는 자리) · 메모는 두 줄.
   저장할 때 원래 문서의 다른 칸은 그대로 둔다. GM 은 모든 실을, PL 은 제 시트에서 나가는 실(a = 제 좌석)만 (supabase/patch_2026-12-11_관계_PL.sql). */
'use strict';
window.NT_REL = (() => {
  const N = () => window.NT;
  const { $, $$, esc, cssu } = window.NT;
  const GR = () => window.NT_GRAPH;
  const PREF_KEY = 'nt-relpick';
  /* 고르기 설정 (이 브라우저만): off = 꺼 둔 분류, by = 묶는 기준(cls 분류 · team 소속), fold = 접어 둔 폴더 */
  const prefs = () => {
    try {
      return Object.assign({ off: [], by: 'cls', fold: [] }, JSON.parse(localStorage.getItem(PREF_KEY) || '{}'));
    } catch (e) {
      return { off: [], by: 'cls', fold: [] };
    }
  };
  const savePrefs = p => {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(p));
    } catch (e) {}
  };
  const CLS_ORDER = ['pc', 'guest', 'pvp', 'npc', 'ent'];
  const kindOf = k => GR().RK.find(x => x[0] === (k || '')) || GR().RK[0];
  const canWrite = sid => N().gm() || N().me() === sid;
  const face = (x, cls) =>
    `<i class="ux-rlav ${cls || ''}" style="${x.img ? `background-image:url('${cssu(x.img)}')` : ''}">${x.img ? '' : esc(x.empty ? '?' : [...(x.name || '?')][0] || '?')}</i>`;
  const dirOf = x => (x.two ? '↔' : x.out ? '→' : '←');
  /* 지금 열린 창의 상태 { S } */
  let CUR = null;

  /* ===== 시트의 관계 칸 ===== */
  function card(x) {
    const k = kindOf(x.kind);
    const lock = x.vis === 'gm' ? '<em>🔒 GM만</em>' : x.vis && x.vis !== 'pub' ? '<em>👤 전용</em>' : '';
    const gem = gemLook() && x.rank != null ? gemBadge(x.rank, x.shock) : '';
    const rank = x.rank != null && !gem ? `<span class="ux-rlr ${x.shock ? 'shock' : ''}">${x.shock ? '⚡' : ''}R${x.rank}</span>` : '';
    const log = x.log.length
      ? `<ul class="ux-rlog">${x.log
          .slice(-2)
          .map(l => `<li>${esc(l.t)}</li>`)
          .join('')}${x.log.length > 2 ? `<li class="more">외 ${x.log.length - 2}줄</li>` : ''}</ul>`
      : '';
    const body = `${face(x)}<span class="ux-rlt"><b>${esc(x.name)}${lock}${rank}</b><span class="ux-rlk">${dirOf(x)} ${esc(k[1])}</span><span class="ux-rll">${esc(x.label || '—')}</span>${gem}${log}</span>`;
    return N().gm() || x.mine
      ? `<button type="button" class="ux-rlc" style="--rc:${k[2]}" data-relid="${esc(x.id)}" title="${esc(x.note || '관계 고치기')}">${body}</button>`
      : `<div class="ux-rlc" style="--rc:${k[2]}">${body}</div>`;
  }
  /* 12-29 슬라임 「보여주는 것만 보석 형태로 · 기존 값은 건드리지 않게」: 랭크를 보석 열 개로 그린다. 값(om.rank · om.shock)과 저장은 그대로이고,
    캠페인 설정 data.rankLook = 'gem' 인 캠페인에서만 — 없으면 예전 모습(R7 · 금색 칸) */
  const gemLook = () => ((N().ST.campInfo || {}).data || {}).rankLook === 'gem';
  const gemRow = rank =>
    `<span class="ux-gems">${Array.from({ length: 10 }, (_, i) => `<em class="ux-gem g${i + 1} ${i < rank ? 'on' : ''}"></em>`).join('')}</span>`;
  const gemBadge = (rank, shock) =>
    `<span class="ux-gemb ${shock ? 'shock' : ''}" title="인연 ${rank} / 10${shock ? ' · 쇼크' : ''}"><b>${shock ? '⚡' : ''}인연 Lv.${rank}</b>${gemRow(rank)}</span>`;
  /* 관계도 서류철의 실 한 줄에 붙이는 보석 — 랭크를 매긴 실만 */
  const gemsOf = om => (gemLook() && om && om.rank != null ? gemBadge(+om.rank, om.shock) : '');
  const count = sid => (GR() ? GR().relsOf(sid).length : 0);
  function sheetSec(sid) {
    if (!GR()) return '';
    const L = GR().relsOf(sid);
    const add = canWrite(sid)
      ? `<button type="button" class="btn xs" data-reladd="${esc(sid)}" title="${N().gm() ? '관계 적기' : '관계 적기 — 내 캐릭터에서 나가는 관계(→)만 적고 고쳐요'}">＋ 관계</button>`
      : '';
    const list = L.length
      ? `<div class="ux-rlg">${L.map(card).join('')}</div>`
      : '<p class="small dim" style="margin:2px 0 0">아직 적은 관계가 없어요.</p>';
    return `<div class="ux-rels"><div class="ux-rlh"><b>관계</b>${L.length ? `<small>${L.length}</small>` : ''}<span class="sp"></span>${add}<button type="button" class="btn xs ghost" data-relgo="${esc(sid)}" title="관계도에서 보기">🕸 관계도</button></div>${list}</div>`;
  }

  /* ===== 적기 칸 ===== */
  /* o = {id} 고치기 · {sid} 시트에서 새로(상대 고르기) · {a, b} 보드에서 새로(둘 다 정해짐) */
  function initState(o) {
    const r = o.id ? N().data('rels', o.id) : null;
    const G = N().gm();
    const self = o.sid ? (G ? GR().nodeOf(o.sid) : o.sid) : '';
    const from = o.sid || (r ? r.a : o.a);
    return {
      id: o.id || '',
      from,
      a: r ? r.a : o.a || self,
      b: r ? r.b : o.b || '',
      kind: r ? r.kind || '' : '',
      label: r ? r.label || '' : '',
      note: r ? r.note || '' : '',
      two: !!(r && r.two),
      log: r && Array.isArray(r.log) ? r.log.filter(x => x && x.t).map(x => Object.assign({}, x)) : [],
      rank: r && r.om && r.om.rank != null ? +r.om.rank : 1,
      shock: !!(r && r.om && r.om.shock),
      vis: r ? (N().doc('rels', o.id) || {}).vis || 'pub' : G ? 'gm' : 'pl:' + N().me(),
      pick: !r && !o.b,
      q: ''
    };
  }
  function visSel(cur) {
    if (N().gm()) return N().visSelect(cur, '', { noPl: true });
    const o = [
      ['pl:' + N().me(), '👤 나와 GM만'],
      ['pub', '👥 모두']
    ];
    return `<select class="vissel" data-vis title="공개 설정">${o.map(([v, l]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  }
  const who = id => (id ? { name: GR().title(id), img: GR().face(id) } : { name: '누구와?', img: '', empty: true });
  function pairHtml(S) {
    const A = who(S.a),
      B = who(S.b);
    const swap = N().gm() && S.b ? '<button type="button" class="btn xs ghost" data-rlswap title="방향 바꾸기">⇄</button>' : '';
    const change =
      !S.id || N().gm() ? `<button type="button" class="btn xs ghost" data-rlchange>${S.pick ? '고르기 접기' : '상대 바꾸기'}</button>` : '';
    return `<div class="ux-rlpair"><span class="ux-rlwho">${face(A)}<b>${esc(A.name)}</b></span><span class="ux-rlarr">→</span><span class="ux-rlwho ${S.b ? '' : 'none'}">${face(B)}<b>${esc(B.name)}</b></span><span class="sp"></span>${swap}${change}</div>`;
  }
  function kindsHtml(S) {
    return GR()
      .RK.map(
        ([k, l, c]) => `<button type="button" class="ux-rlkb ${k === S.kind ? 'on' : ''}" style="--rc:${c}" data-rlkind="${k}">${esc(l)}</button>`
      )
      .join('');
  }
  /* 랭크 0~10 칸(누르면 그 랭크, 지금 랭크를 다시 누르면 하나 내림) · ⚡ 쇼크 — 웹툴 관계도와 같은 값 */
  function rankHtml(S) {
    const gem = gemLook();
    const pips = [...Array(10)]
      .map(
        (_, i) =>
          `<button type="button" class="${gem ? `ux-gem g${i + 1} ` : ''}${i < S.rank ? 'on' : ''}" data-rlrank="${i + 1}" title="R${i + 1}"></button>`
      )
      .join('');
    return `<div class="lbl">${gem ? '인연도' : '랭크'}<div class="ux-rlrank"><b>${gem ? 'Lv.' : 'R'}${S.rank}</b><span class="${gem ? 'ux-gems big' : 'ux-rlpips'}">${pips}</span><button type="button" class="ux-rlshock ${S.shock ? 'on' : ''}" data-rlshock title="쇼크 — 관계가 흔들린 상태">⚡ 쇼크</button></div></div>`;
  }
  /* 있었던 일: 한 줄씩 더해 간다. Enter = 아래에 한 줄 더 */
  function logHtml(S) {
    const rows = S.log
      .map(
        (l, i) =>
          `<div class="ux-rlli"><span class="ux-rln">${i + 1}</span><input type="text" data-rllog="${i}" value="${esc(l.t)}" placeholder="있었던 일"><button type="button" data-rllogdel="${i}" title="이 줄 지우기">×</button></div>`
      )
      .join('');
    return `<div class="lbl"><span>있었던 일 ${S.log.length ? `<small class="dim">${S.log.length}줄</small>` : ''}</span><div class="ux-rllog">${rows}<button type="button" class="ux-rlladd" data-rllogadd>＋ 있었던 일 더하기</button></div></div>`;
  }
  function formHtml(S) {
    return `<div class="ux-rlform ${S.b ? '' : 'wait'}">${pairHtml(S)}
   <label class="lbl">한 줄 관계<input type="text" data-rlf="label" value="${esc(S.label)}" placeholder="예: 소꿉친구 · 빚진 사이 (관계도 선 위 글)"></label>
   <div class="lbl">종류<div class="ux-rlkinds">${kindsHtml(S)}</div></div>
   ${rankHtml(S)}
   ${logHtml(S)}
   <div class="ux-rlrow"><label class="lbl">공개${visSel(S.vis)}</label><label class="chk"><input type="checkbox" data-rlf="two" ${S.two ? 'checked' : ''}> 양방향 (↔)</label></div>
   <label class="lbl">메모<textarea rows="2" data-rlf="note" placeholder="GM 참고 등">${esc(S.note)}</textarea></label>
   <div class="row" style="margin-top:4px">${S.id ? '<button type="button" class="btn danger ghost sm" data-rldel>관계 지우기</button>' : ''}<span class="sp"></span><button type="button" class="btn ghost" data-rlclose>그만두기</button><button type="button" class="btn pri" data-rlok>저장</button></div></div>`;
  }
  /* 고르기: 분류 칩(켜고 끄기) · 묶기(분류 · 소속) · 이름 찾기 · 접히는 폴더 */
  function groupsOf(T, by) {
    const M = new Map();
    for (const x of T) {
      const key = by === 'team' ? (x.teams && x.teams[0]) || '소속 없음' : x.cls;
      if (!M.has(key)) M.set(key, []);
      M.get(key).push(x);
    }
    const keys = [...M.keys()].sort((p, q) =>
      by === 'team' ? (p === '소속 없음') - (q === '소속 없음') || p.localeCompare(q, 'ko') : CLS_ORDER.indexOf(p) - CLS_ORDER.indexOf(q)
    );
    return keys.map(k => ({ k, name: by === 'team' ? k : GR().clsName(k), color: by === 'team' ? '' : GR().clsColor(k), L: M.get(k) }));
  }
  function pickCard(x, S, linked, by) {
    const sub = by === 'team' ? GR().clsName(x.cls) : (x.teams || [])[0] || '';
    return `<button type="button" class="ux-rlpc ${x.id === S.b ? 'on' : ''}" data-pick="${esc(x.id)}">${face(x)}<span><b>${esc(x.name)}</b><small>${esc(sub)}</small></span>${linked.has(x.id) ? '<em>이어짐</em>' : ''}</button>`;
  }
  function pickHtml(S) {
    const P = prefs();
    const T = GR().relTargets(S.from);
    const linked = new Set(
      GR()
        .relsOf(S.from)
        .map(x => x.o)
    );
    const cls = CLS_ORDER.filter(c => T.some(x => x.cls === c));
    const chips = cls
      .map(c => {
        const n = T.filter(x => x.cls === c).length;
        return `<button type="button" class="ux-rlchip ${P.off.includes(c) ? 'off' : ''}" style="--cc:${GR().clsColor(c)}" data-rlcls="${c}">${esc(GR().clsName(c))} <small>${n}</small></button>`;
      })
      .join('');
    const q = S.q.toLowerCase();
    const shown = T.filter(x => !P.off.includes(x.cls) && (!q || x.name.toLowerCase().includes(q)));
    const folders = groupsOf(shown, P.by)
      .map(g => {
        const fk = P.by + ':' + g.k;
        const shut = P.fold.includes(fk) && !q;
        const cards = shut ? '' : `<div class="ux-rlpg">${g.L.map(x => pickCard(x, S, linked, P.by)).join('')}</div>`;
        return `<div class="ux-rlf ${shut ? 'shut' : ''}"><button type="button" class="ux-rlfh" data-rlfold="${esc(fk)}">${g.color ? `<i style="background:${g.color}"></i>` : '📁'}<b>${esc(g.name)}</b><small>${g.L.length}</small><span class="sp"></span><span class="ux-rlfa">${shut ? '▸' : '▾'}</span></button>${cards}</div>`;
      })
      .join('');
    return `<div class="ux-rlpick"><div class="ux-rlbar"><input type="search" class="ux-rlq" placeholder="이름 찾기" value="${esc(S.q)}" data-nodirty><select class="ux-rlby" data-nodirty title="폴더로 묶는 기준"><option value="cls" ${P.by === 'cls' ? 'selected' : ''}>분류별 폴더</option><option value="team" ${P.by === 'team' ? 'selected' : ''}>소속별 폴더</option></select></div>
   <div class="ux-rlchips">${chips}<span class="sp"></span><button type="button" class="ux-rlfall" data-rlfoldall>모두 접기 · 펴기</button></div>
   <div class="ux-rlfs">${folders || '<p class="small dim">보이는 사람이 없어요 — 꺼 둔 분류나 찾는 이름을 확인해요.</p>'}</div></div>`;
  }
  function editorHtml(S) {
    return `<div class="ux-rled ${S.pick ? 'picking' : ''}"><div class="ux-rlh"><b>${S.id ? '관계 고치기' : '관계 적기'}</b><span class="sp"></span><button type="button" class="btn xs ghost" data-rlclose>닫기</button></div>
   <div class="ux-rle">${S.pick ? pickHtml(S) : ''}${formHtml(S)}</div></div>`;
  }
  const curBox = () => (CUR ? $('.modal.ux-relm .ux-rled') : null);
  function redraw(focusQ) {
    const el = curBox();
    if (!el) return;
    const q = focusQ ? $('.ux-rlq', el) : null;
    const at = q ? q.selectionStart : 0;
    el.outerHTML = editorHtml(CUR.S);
    if (!focusQ) return;
    const q2 = $('.ux-rlq', curBox());
    if (q2) {
      q2.focus();
      q2.setSelectionRange(at, at);
    }
  }
  function open(o) {
    if (!GR()) return N().toast('관계도를 불러오지 못했어요');
    if (o.id && !N().data('rels', o.id)) return;
    CUR = { S: initState(o) };
    const md = N().openModal(editorHtml(CUR.S), 'ux-relm');
    md.parentElement.addEventListener('nt:close', () => {
      CUR = null;
    });
  }
  function close() {
    if (CUR) N().closeModal();
  }
  function toggleIn(key, v) {
    const P = prefs();
    P[key] = P[key].includes(v) ? P[key].filter(x => x !== v) : P[key].concat(v);
    savePrefs(P);
    redraw();
  }
  function foldAll() {
    const P = prefs();
    const keys = $$('[data-rlfold]', curBox()).map(b => b.dataset.rlfold);
    const allShut = keys.every(k => P.fold.includes(k));
    P.fold = allShut ? P.fold.filter(k => !keys.includes(k)) : [...new Set(P.fold.concat(keys))];
    savePrefs(P);
    redraw();
  }
  async function save() {
    const S = CUR.S;
    if (!S.b) return N().toast('관계를 이을 상대를 먼저 골라 주세요');
    const old = S.id ? N().clone(N().data('rels', S.id) || {}) : {};
    const log = S.log.map(l => Object.assign({}, l, { t: l.t.trim() })).filter(l => l.t);
    const data = Object.assign(old, {
      a: S.a,
      b: S.b,
      label: S.label.trim(),
      kind: S.kind,
      two: S.two,
      note: S.note.trim(),
      log,
      om: Object.assign({}, old.om, { rank: S.rank, shock: S.shock })
    });
    const ok = await N().put('rels', S.id || N().uid('r'), data, S.vis);
    if (ok !== false) N().closeModal();
  }
  async function remove() {
    const id = CUR.S.id;
    if (!(await N().confirmBox('이 관계선을 지울까요?', '지우기'))) return;
    await N().del('rels', id);
    N().closeModal();
  }
  function addLog() {
    CUR.S.log.push({ t: '', at: Date.now() });
    redraw();
    const L = $$('[data-rllog]', curBox());
    if (L.length) L[L.length - 1].focus();
  }
  /* 적기 칸 단추 */
  function onEditorClick(e) {
    const t = e.target;
    const S = CUR.S;
    const pick = t.closest('[data-pick]');
    if (pick) {
      S.b = pick.dataset.pick;
      redraw();
      const f = $('[data-rlf="label"]', curBox());
      if (f) f.focus();
      return;
    }
    if (t.closest('[data-rlchange]')) {
      S.pick = !S.pick;
      return redraw();
    }
    if (t.closest('[data-rlswap]')) {
      [S.a, S.b] = [S.b, S.a];
      return redraw();
    }
    const kb = t.closest('[data-rlkind]');
    if (kb) {
      S.kind = kb.dataset.rlkind;
      $$('.ux-rlkb', curBox()).forEach(b => b.classList.toggle('on', b === kb));
      return;
    }
    const rb = t.closest('[data-rlrank]');
    if (rb) {
      const n = +rb.dataset.rlrank;
      S.rank = S.rank === n ? n - 1 : n;
      return redraw();
    }
    if (t.closest('[data-rlshock]')) {
      S.shock = !S.shock;
      return redraw();
    }
    if (t.closest('[data-rllogadd]')) return addLog();
    const ld = t.closest('[data-rllogdel]');
    if (ld) {
      S.log.splice(+ld.dataset.rllogdel, 1);
      return redraw();
    }
    const cb = t.closest('[data-rlcls]');
    if (cb) return toggleIn('off', cb.dataset.rlcls);
    const fb = t.closest('[data-rlfold]');
    if (fb) return toggleIn('fold', fb.dataset.rlfold);
    if (t.closest('[data-rlfoldall]')) return foldAll();
    if (t.closest('[data-rlclose]')) return close();
    if (t.closest('[data-rlok]')) return save();
    if (t.closest('[data-rldel]')) return remove();
  }
  /* 시트 관계 칸 · 적기 칸 — 어느 탭에서 그려도 되게 문서에 한 번만 */
  document.addEventListener('click', e => {
    if (!e.target.closest) return;
    if (CUR && e.target.closest('.ux-rled')) return onEditorClick(e);
    const box = e.target.closest('.ux-rels');
    if (!box) return;
    const r = e.target.closest('[data-relid]');
    const a = e.target.closest('[data-reladd]');
    const g = e.target.closest('[data-relgo]');
    if (!r && !a && !g) return;
    e.preventDefault();
    if (r) return open({ id: r.dataset.relid });
    if (a) return open({ sid: a.dataset.reladd });
    N().go('graph');
    setTimeout(() => GR().focus(GR().nodeOf(g.dataset.relgo)), 0);
  });
  /* 적던 글은 CUR.S 에 바로 담는다 — 실시간 갱신으로 칸이 다시 그려져도 남게 */
  document.addEventListener('input', e => {
    if (!CUR || !e.target.closest || !e.target.closest('.ux-rled')) return;
    const f = e.target.dataset.rlf;
    if (f === 'label' || f === 'note') CUR.S[f] = e.target.value;
    if (e.target.dataset.rllog != null) CUR.S.log[+e.target.dataset.rllog].t = e.target.value;
    if (e.target.matches('.ux-rlq')) {
      CUR.S.q = e.target.value.trim();
      redraw(true);
    }
  });
  document.addEventListener('keydown', e => {
    if (!CUR || e.key !== 'Enter' || e.isComposing || !e.target.closest || !e.target.matches('[data-rllog]')) return;
    e.preventDefault();
    addLog();
  });
  document.addEventListener('change', e => {
    if (!CUR || !e.target.closest || !e.target.closest('.ux-rled')) return;
    if (e.target.dataset.rlf === 'two') CUR.S.two = e.target.checked;
    if (e.target.matches('[data-vis]')) CUR.S.vis = e.target.value;
    if (e.target.matches('.ux-rlby')) {
      savePrefs(Object.assign(prefs(), { by: e.target.value }));
      redraw();
    }
  });
  return { gemsOf, sheetSec, count, open };
})();
