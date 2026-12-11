/* ---------- 관계 칸 · 관계 적기 창 ----------
   12-11 망령 「시트 … 관계도랑 연동해서 해당 캐릭터 관계 적고 한눈에 볼 수 있는 칸」 → 「카드 보관소 칸 낭비중인데 관계를 저기다 큼직하게」
   → 「UI 좀 더 꾸며봐 · 다다닥 붙이지 말고 · 필터링 · 폴더 관리」「PVP 애들이나 객원 같은건 꺼둘 수 있어야지」「클릭하고 새창 띄울 필욘 없잖아 · 같은 UI」.
   - sheetSec(sid): 시트 은열쇠 카드 칸 오른쪽의 관계 칸 (univ_ui deckSec 이 부른다)
   - open(o): 상대 고르기 + 관계 글 · 종류 · 공개 · 메모를 한 창에서. 관계도 보드의 실 잇기 · 실 고치기도 이 창을 쓴다(graph_ui newRel · editRel)
   데이터는 관계도의 rels {a, b, label, kind, two, note} 그대로. GM 은 모든 실을, PL 은 제 시트에서 나가는 실(a = 제 좌석)만 (supabase/patch_2026-12-11_관계_PL.sql). */
'use strict';
window.NT_REL = (() => {
  const N = () => window.NT;
  const { $, $$, esc, cssu } = window.NT;
  const GR = () => window.NT_GRAPH;
  const PREF_KEY = 'nt-relpick';
  /* 고르기 창 설정 (이 브라우저만): off = 꺼 둔 분류, by = 묶는 기준(cls 분류 · team 소속), fold = 접어 둔 폴더 */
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
    const L = GR().relsOf(sid);
    const add = canWrite(sid)
      ? `<button type="button" class="btn xs" data-reladd="${esc(sid)}" title="${N().gm() ? '관계 적기' : '관계 적기 — 내 캐릭터에서 나가는 관계(→)만 적고 고쳐요'}">＋ 관계</button>`
      : '';
    const list = L.length
      ? `<div class="ux-rlg">${L.map(card).join('')}</div>`
      : '<p class="small dim" style="margin:2px 0 0">아직 적은 관계가 없어요.</p>';
    return `<div class="ux-rels"><div class="ux-rlh"><b>관계</b>${L.length ? `<small>${L.length}</small>` : ''}<span class="sp"></span>${add}<button type="button" class="btn xs ghost" data-relgo="${esc(sid)}" title="관계도에서 보기">🕸 관계도</button></div>${list}</div>`;
  }

  /* ===== 관계 적기 · 고치기 창 ===== */
  /* o = {id} 고치기 · {sid} 시트에서 새로(상대 고르기) · {a, b} 보드에서 새로(둘 다 정해짐) */
  function initState(o) {
    const r = o.id ? N().data('rels', o.id) : null;
    const G = N().gm();
    const self = o.sid ? (G ? GR().nodeOf(o.sid) : o.sid) : '';
    return {
      id: o.id || '',
      a: r ? r.a : o.a || self,
      b: r ? r.b : o.b || '',
      kind: r ? r.kind || '' : '',
      vis: r ? (N().doc('rels', o.id) || {}).vis || 'pub' : G ? 'gm' : 'pl:' + N().me(),
      pick: !r && !o.b,
      q: ''
    };
  }
  function visSel(cur) {
    if (N().gm()) return N().visSelect(cur, 'rlVis', { noPl: true });
    const o = [
      ['pl:' + N().me(), '👤 나와 GM만'],
      ['pub', '👥 모두']
    ];
    return `<select class="vissel" id="rlVis" data-vis title="공개 설정">${o.map(([v, l]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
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
  function formHtml(S, r) {
    return `${pairHtml(S)}
   <label class="lbl">관계 글<input id="rlLabel" type="text" value="${esc((r && r.label) || '')}" placeholder="예: 예언에 의지해 마을을 지킨다"></label>
   <div class="lbl">종류<div class="ux-rlkinds">${kindsHtml(S)}</div></div>
   <div class="ux-rlrow"><label class="lbl">공개${visSel(S.vis)}</label><label class="chk"><input type="checkbox" id="rlTwo" ${r && r.two ? 'checked' : ''}> 양방향 (↔)</label></div>
   <label class="lbl">메모<textarea id="rlNote" rows="3">${esc((r && r.note) || '')}</textarea></label>
   <div class="row" style="margin-top:12px">${S.id ? '<button class="btn danger ghost sm" data-rldel>관계 지우기</button>' : ''}<span class="sp"></span><button class="btn pri" data-rlok>저장</button></div>`;
  }
  /* 고르기 칸: 분류 칩(켜고 끄기) · 묶기(분류 · 소속) · 이름 찾기 · 접히는 폴더 */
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
  function pickHtml(S, T, linked) {
    const P = prefs();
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
        const cards = g.L.map(
          x =>
            `<button type="button" class="ux-rlpc ${x.id === S.b ? 'on' : ''}" data-pick="${esc(x.id)}">${face(x)}<span><b>${esc(x.name)}</b><small>${esc(P.by === 'team' ? GR().clsName(x.cls) : (x.teams || [])[0] || '')}</small></span>${linked.has(x.id) ? '<em>이어짐</em>' : ''}</button>`
        );
        return `<div class="ux-rlf ${shut ? 'shut' : ''}"><button type="button" class="ux-rlfh" data-rlfold="${esc(fk)}">${g.color ? `<i style="background:${g.color}"></i>` : '📁'}<b>${esc(g.name)}</b><small>${g.L.length}</small><span class="sp"></span><span class="ux-rlfa">${shut ? '▸' : '▾'}</span></button>${shut ? '' : `<div class="ux-rlpg">${cards.join('')}</div>`}</div>`;
      })
      .join('');
    return `<div class="ux-rlbar"><input type="search" class="ux-rlq" placeholder="이름 찾기" value="${esc(S.q)}" data-nodirty><select class="ux-rlby" data-nodirty title="폴더로 묶는 기준"><option value="cls" ${P.by === 'cls' ? 'selected' : ''}>분류별 폴더</option><option value="team" ${P.by === 'team' ? 'selected' : ''}>소속별 폴더</option></select></div>
   <div class="ux-rlchips">${chips}<span class="sp"></span><button type="button" class="ux-rlfall" data-rlfoldall>모두 접기 · 펴기</button></div>
   <div class="ux-rlfs">${folders || '<p class="small dim">보이는 사람이 없어요 — 꺼 둔 분류나 찾는 이름을 확인해요.</p>'}</div>`;
  }
  function open(o) {
    if (!GR()) return N().toast('관계도를 불러오지 못했어요');
    if (o.id && !N().data('rels', o.id)) return;
    const S = initState(o);
    const r = S.id ? N().data('rels', S.id) : null;
    const T = GR().relTargets(o.sid || S.a);
    const linked = new Set(
      GR()
        .relsOf(o.sid || S.a)
        .map(x => x.o)
    );
    const md = N().openModal(
      `<div class="mhead"><h2>${S.id ? '관계 고치기' : '관계 적기'}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <div class="ux-rle"><div class="ux-rlpick"></div><div class="ux-rlform">${formHtml(S, r)}</div></div>`,
      'ux-relm'
    );
    const drawPick = () => {
      md.classList.toggle('picking', S.pick);
      $('.ux-rlpick', md).innerHTML = S.pick ? pickHtml(S, T, linked) : '';
      $('.ux-rlpair', md).outerHTML = pairHtml(S);
      $('.ux-rlform', md).classList.toggle('wait', !S.b);
    };
    drawPick();
    md.addEventListener('input', e => {
      if (!e.target.matches('.ux-rlq')) return;
      S.q = e.target.value.trim();
      const at = e.target.selectionStart;
      drawPick();
      const q = $('.ux-rlq', md);
      q.focus();
      q.setSelectionRange(at, at);
    });
    md.addEventListener('change', e => {
      if (!e.target.matches('.ux-rlby')) return;
      savePrefs(Object.assign(prefs(), { by: e.target.value }));
      drawPick();
    });
    md.addEventListener('click', e => onClick(e, S, md, drawPick));
  }
  function onClick(e, S, md, drawPick) {
    const t = e.target;
    const pick = t.closest('[data-pick]');
    if (pick) {
      S.b = pick.dataset.pick;
      S.pick = false;
      drawPick();
      $('#rlLabel', md).focus();
      return;
    }
    if (t.closest('[data-rlchange]')) {
      S.pick = !S.pick;
      return drawPick();
    }
    if (t.closest('[data-rlswap]')) {
      [S.a, S.b] = [S.b, S.a];
      return drawPick();
    }
    const kb = t.closest('[data-rlkind]');
    if (kb) {
      S.kind = kb.dataset.rlkind;
      $$('.ux-rlkb', md).forEach(b => b.classList.toggle('on', b === kb));
      return;
    }
    const cb = t.closest('[data-rlcls]');
    if (cb) return toggleIn('off', cb.dataset.rlcls, drawPick);
    const fb = t.closest('[data-rlfold]');
    if (fb) return toggleIn('fold', fb.dataset.rlfold, drawPick);
    if (t.closest('[data-rlfoldall]')) return foldAll(md, drawPick);
    if (t.closest('[data-rlok]')) return save(S, md);
    if (t.closest('[data-rldel]')) return remove(S);
  }
  function toggleIn(key, v, redraw) {
    const P = prefs();
    P[key] = P[key].includes(v) ? P[key].filter(x => x !== v) : P[key].concat(v);
    savePrefs(P);
    redraw();
  }
  function foldAll(md, redraw) {
    const P = prefs();
    const keys = $$('[data-rlfold]', md).map(b => b.dataset.rlfold);
    const allShut = keys.every(k => P.fold.includes(k));
    P.fold = allShut ? P.fold.filter(k => !keys.includes(k)) : [...new Set(P.fold.concat(keys))];
    savePrefs(P);
    redraw();
  }
  async function save(S, md) {
    if (!S.b) return N().toast('관계를 이을 상대를 먼저 골라 주세요');
    const data = {
      a: S.a,
      b: S.b,
      label: $('#rlLabel', md).value.trim(),
      kind: S.kind,
      two: $('#rlTwo', md).checked,
      note: $('#rlNote', md).value.trim()
    };
    const ok = await N().put('rels', S.id || N().uid('r'), data, $('#rlVis', md).value);
    if (ok === false) return;
    N().closeModal();
  }
  async function remove(S) {
    if (!(await N().confirmBox('이 관계선을 지울까요?', '지우기'))) return;
    await N().del('rels', S.id);
    N().closeModal();
  }

  /* 시트 관계 칸의 단추 — 어느 탭에서 그려도 되게 문서에 한 번만 */
  document.addEventListener('click', e => {
    const box = e.target.closest && e.target.closest('.ux-rels');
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
  return { sheetSec, count, open };
})();
