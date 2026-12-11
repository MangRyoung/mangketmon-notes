/* ---------- 관계 칸 · 관계 적기 ----------
   12-11 망령 「시트 … 관계도랑 연동해서 해당 캐릭터 관계 적고 한눈에 볼 수 있는 칸」 → 「카드 보관소 칸 낭비중인데 관계를 저기다 큼직하게」
   → 「UI 좀 더 꾸며봐 · 다다닥 붙이지 말고 · 필터링 · 폴더 관리」「PVP 애들이나 객원 같은건 꺼둘 수 있어야지」
   → 「클릭하고 새창 띄울 필욘 없잖아 · 같은 UI」 → 11:04 「관계 클릭하면 여전히 새창으로」: 시트에서는 창을 띄우지 않고 관계 칸 안에서 그대로 적는다.
   - sheetSec(sid): 시트 은열쇠 카드 칸 오른쪽의 관계 칸 (univ_ui deckSec 이 부른다). 적는 중이면 그 자리에 적기 칸(고르기 + 내용)
   - open(o): 시트 관계 칸 안에서 열기. 관계도 보드(실 잇기 · 실 고치기, graph_ui newRel · editRel)는 시트가 없으니 같은 칸을 창에 담아 연다
   적는 칸은 한 번에 하나(CUR). 다시 그려져도(실시간 갱신) 고르던 것 · 적던 글이 남게 CUR.S 에 들고 있는다.
   데이터는 관계도의 rels {a, b, label, kind, two, note} 그대로. GM 은 모든 실을, PL 은 제 시트에서 나가는 실(a = 제 좌석)만 (supabase/patch_2026-12-11_관계_PL.sql). */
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
  /* 지금 적는 칸: { sid (시트 칸이면), modal (보드 창이면), S: 상태 } */
  let CUR = null;

  /* ===== 시트의 관계 칸 ===== */
  function card(x) {
    const k = kindOf(x.kind);
    const lock = x.vis === 'gm' ? '<em>🔒 GM만</em>' : x.vis && x.vis !== 'pub' ? '<em>👤 전용</em>' : '';
    const body = `${face(x)}<span class="ux-rlt"><b>${esc(x.name)}${lock}</b><span class="ux-rlk">${dirOf(x)} ${esc(k[1])}</span><span class="ux-rll">${esc(x.label || '—')}</span>${x.note ? `<small>${esc(x.note)}</small>` : ''}</span>`;
    return N().gm() || x.mine
      ? `<button type="button" class="ux-rlc" style="--rc:${k[2]}" data-relid="${esc(x.id)}" title="관계 고치기">${body}</button>`
      : `<div class="ux-rlc" style="--rc:${k[2]}">${body}</div>`;
  }
  const count = sid => (GR() ? GR().relsOf(sid).length : 0);
  function sheetSec(sid) {
    if (!GR()) return '';
    if (CUR && CUR.sid === sid) return `<div class="ux-rels editing" data-relsid="${esc(sid)}">${editorHtml(CUR.S)}</div>`;
    const L = GR().relsOf(sid);
    const add = canWrite(sid)
      ? `<button type="button" class="btn xs" data-reladd="${esc(sid)}" title="${N().gm() ? '관계 적기' : '관계 적기 — 내 캐릭터에서 나가는 관계(→)만 적고 고쳐요'}">＋ 관계</button>`
      : '';
    const list = L.length
      ? `<div class="ux-rlg">${L.map(card).join('')}</div>`
      : '<p class="small dim" style="margin:2px 0 0">아직 적은 관계가 없어요.</p>';
    return `<div class="ux-rels" data-relsid="${esc(sid)}"><div class="ux-rlh"><b>관계</b>${L.length ? `<small>${L.length}</small>` : ''}<span class="sp"></span>${add}<button type="button" class="btn xs ghost" data-relgo="${esc(sid)}" title="관계도에서 보기">🕸 관계도</button></div>${list}</div>`;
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
  function formHtml(S) {
    return `<div class="ux-rlform ${S.b ? '' : 'wait'}">${pairHtml(S)}
   <label class="lbl">관계 글<input type="text" data-rlf="label" value="${esc(S.label)}" placeholder="예: 예언에 의지해 마을을 지킨다"></label>
   <div class="lbl">종류<div class="ux-rlkinds">${kindsHtml(S)}</div></div>
   <div class="ux-rlrow"><label class="lbl">공개${visSel(S.vis)}</label><label class="chk"><input type="checkbox" data-rlf="two" ${S.two ? 'checked' : ''}> 양방향 (↔)</label></div>
   <label class="lbl">메모<textarea rows="3" data-rlf="note">${esc(S.note)}</textarea></label>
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
  const curBox = () => (CUR ? (CUR.modal ? $('.modal.ux-relm .ux-rled') : $(`.ux-rels[data-relsid="${CSS.escape(CUR.sid)}"] .ux-rled`)) : null);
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
  /* 시트 칸을 적기 칸 ↔ 관계 목록으로 바꿔 그린다 (앱 전체를 다시 그리지 않고 그 칸만) */
  function redrawSheet(sid) {
    const box = $(`.ux-rels[data-relsid="${CSS.escape(sid)}"]`);
    if (box) box.outerHTML = sheetSec(sid);
  }
  function open(o) {
    if (!GR()) return N().toast('관계도를 불러오지 못했어요');
    if (o.id && !N().data('rels', o.id)) return;
    const prev = CUR;
    CUR = { S: initState(o), sid: o.sheet || '', modal: !o.sheet };
    if (prev && prev.sid && prev.sid !== CUR.sid) redrawSheet(prev.sid);
    if (CUR.sid) {
      redrawSheet(CUR.sid);
      const box = curBox();
      if (box) box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    const md = N().openModal(editorHtml(CUR.S), 'ux-relm');
    md.parentElement.addEventListener('nt:close', () => {
      if (CUR && CUR.modal) CUR = null;
    });
  }
  function close() {
    const c = CUR;
    CUR = null;
    if (!c) return;
    if (c.modal) N().closeModal();
    else redrawSheet(c.sid);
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
    const c = CUR;
    const data = { a: S.a, b: S.b, label: S.label.trim(), kind: S.kind, two: S.two, note: S.note.trim() };
    CUR = null;
    const ok = await N().put('rels', S.id || N().uid('r'), data, S.vis);
    if (ok === false) {
      CUR = c;
      return;
    }
    if (c.modal) N().closeModal();
    else redrawSheet(c.sid);
  }
  async function remove() {
    const c = CUR;
    if (!(await N().confirmBox('이 관계선을 지울까요?', '지우기'))) return;
    CUR = null;
    await N().del('rels', c.S.id);
    if (c.modal) N().closeModal();
    else redrawSheet(c.sid);
  }
  /* 적기 칸 단추 */
  function onEditorClick(e) {
    const t = e.target;
    const S = CUR.S;
    const pick = t.closest('[data-pick]');
    if (pick) {
      S.b = pick.dataset.pick;
      S.pick = false;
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
    const sheet = box.dataset.relsid;
    if (r) return open({ id: r.dataset.relid, sheet });
    if (a) return open({ sid: a.dataset.reladd, sheet });
    N().go('graph');
    setTimeout(() => GR().focus(GR().nodeOf(g.dataset.relgo)), 0);
  });
  /* 적던 글은 CUR.S 에 바로 담는다 — 실시간 갱신으로 칸이 다시 그려져도 남게 */
  document.addEventListener('input', e => {
    if (!CUR || !e.target.closest || !e.target.closest('.ux-rled')) return;
    const f = e.target.dataset.rlf;
    if (f === 'label' || f === 'note') CUR.S[f] = e.target.value;
    if (e.target.matches('.ux-rlq')) {
      CUR.S.q = e.target.value.trim();
      redraw(true);
    }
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
  return { sheetSec, count, open };
})();
