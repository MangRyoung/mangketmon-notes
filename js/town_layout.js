/* ---------- 마을 꾸미기 (GM · js/town_ui.js 의 「꾸미기」) ----------
   12-16 망령 「저 지도 내가 수정 편집 추가 삭제 다 쉽게 할 수 있도록」: 마을 화면에서 건물 · 장식 · 길을 바로 끌고, 놓고, 키우고, 지운다.
     · 건물(fac)과 팻말은 장소(spots)의 자리를 따르고, 길은 장소와 장소를 잇는다 → 장소를 옮기면 건물 · 팻말 · 길이 같이 간다
     · town.deco[{id, art 조각 이름 | img 올린 그림, w 너비 %, rot, x, y, low 바닥에 깔기, sp 장소에 붙은 장식이면 그 장소}] · town.road[[장소, 장소]]
   바꿀 때마다 바로 저장하고, 되돌리기는 이 화면을 연 동안의 것만(HIST). 좌표는 모두 지도 크기에 대한 % */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, $$, esc, cssu } = window.NT;
  const T = () => N().MOD.town;
  const STY = window.NT_MAP_STYLE; /* 지도 풍: js/map_style.js */
  const U = { on: false, sel: '', place: null, link: '', drag: null, tab: 'fac' };
  const HIST = [];
  const HIST_MAX = 40;
  const DECO = [
    ['chief', '큰 갓', 26],
    ['cap_red', '붉은 버섯', 5],
    ['cap_tan', '밤색 버섯', 5],
    ['cap_gold', '노란 버섯', 5],
    ['cap_pale', '흰 버섯', 5],
    ['cap_vio', '보라 버섯', 5],
    ['cap_blue', '푸른 버섯', 5],
    ['caps', '버섯 셋', 8],
    ['tree', '나무', 6],
    ['tree2', '밝은 나무', 6],
    ['grove', '작은 숲', 12],
    ['flowers', '꽃', 5],
    ['rock', '바위', 5],
    ['pond', '못', 9],
    ['fire', '모닥불 마당', 18],
    ['lamp', '등불', 4],
    ['field', '태운 밭', 13],
    ['field2', '갈아 둔 밭', 12],
    ['field3', '푸른 밭', 11],
    ['camp', '야영지', 16],
    ['tent', '천막', 9],
    ['cage', '우리', 5],
    ['fence', '울타리', 9],
    ['bridge', '다리', 12],
    ['boat', '배', 6],
    ['cart', '수레', 11],
    ['logs', '통나무', 5],
    /* 12-18 망령 「장식도 좀 더 있으면 좋고」 */
    ['bush', '덤불', 7],
    ['hay', '건초 더미', 6],
    ['barrels', '통 더미', 6],
    ['crates', '상자 더미', 6],
    ['laundry', '빨랫줄', 10],
    ['totem', '토템', 5],
    ['sign', '이정표', 6],
    ['bench', '긴 의자', 6],
    ['stump', '그루터기', 6],
    ['steps', '디딤돌', 10],
    ['wood', '장작 더미', 8],
    ['scare', '허수아비', 6],
    ['hive', '벌통', 6],
    ['bed', '꽃밭', 9],
    ['ring', '버섯 고리', 9],
    ['banner', '깃발', 6]
  ];
  const decoUrl = d => d.img || (d.art ? `img/town/deco_${d.art}.webp` : '');
  const decoName = d => (DECO.find(x => x[0] === d.art) || [0, '내 그림'])[1];
  const isOn = () => U.on && N().gm();

  /* ----- 그릴 것 ----- */
  const spot = id => N().data('spots', id);
  const posOf = (t, d) => (d.sp && spot(d.sp)) || d;
  /* 판 위 그림 하나하나: lay = 고를 때의 열쇠, at = 자리를 가진 것(같이 움직이는 것끼리 같다) */
  function items(t) {
    const facs = (isOn() ? t.fac || [] : (t.fac || []).filter(f => !T().locked(t, f))).map(f => ({
      lay: 'fac|' + f.id,
      at: 'spot|' + f.sp,
      p: spot(f.sp),
      u: T().artUrl(f, f.lv || 0),
      w: +f.w || 16,
      rot: 0,
      cls: (f.lv ? 'lit ' : '') + (T().locked(t, f) ? 'shut' : ''),
      id: f.id
    }));
    const deco = (t.deco || []).map(d => ({
      lay: 'deco|' + d.id,
      at: d.sp ? 'spot|' + d.sp : 'deco|' + d.id,
      p: posOf(t, d),
      u: decoUrl(d),
      w: +d.w || 6,
      rot: +d.rot || 0,
      low: d.low,
      cls: ['fire', 'lamp'].includes(d.art) ? 'lit' : ''
    }));
    return facs
      .concat(deco)
      .filter(x => x.p && x.u)
      .map(x => Object.assign(x, { u: STY.artUrl(t.map, x.u) }));
  }
  const itemHtml = (x, grew) =>
    `<img class="tw-art ${x.cls} ${grew && x.id && grew(x) ? 'grew' : ''} ${isOn() && U.sel === x.lay ? 'sel' : ''}" src="${esc(x.u)}" alt="" draggable="false" data-lay="${esc(x.lay)}" data-at="${esc(x.at)}" style="left:${+x.p.x}%;top:${+x.p.y}%;width:${x.w}%${x.rot ? `;--rot:${x.rot}deg` : ''}">`;
  function artsHtml(t, grew) {
    const L = items(t).sort((a, b) => a.p.y - b.p.y);
    return {
      low: L.filter(x => x.low)
        .map(x => itemHtml(x))
        .join(''),
      top: L.filter(x => !x.low)
        .map(x => itemHtml(x, grew))
        .join('')
    };
  }
  /* 길: 장소 둘을 살짝 휘어 잇는다. 휘는 쪽은 두 장소 이름에서 정해져 그릴 때마다 같다 */
  function roadPaths(t, moved) {
    const m = N().data('maps', t.map) || {};
    const W = +m.w || 1600;
    const H = +m.h || 1000;
    const { road, gap, foot } = STY.look(t.map);
    const at = id => {
      const p = (moved && moved.id === id && moved) || spot(id);
      const f = (t.fac || []).find(x => x.sp === id && x.art);
      return p && [(p.x * W) / 100, (p.y * H) / 100 + (f ? (foot * (+f.w || 16) * W) / 100 : 0)];
    };
    /* 건물 앞에서 멈춘다(빈터나 나루 위로 길이 올라타지 않게). 팻말만 있는 곳은 끝까지 */
    const short = (p, mid, id) => {
      if (!(t.fac || []).some(f => f.sp === id && (isOn() || !T().locked(t, f)))) return p;
      const far = Math.hypot(mid[0] - p[0], mid[1] - p[1]) || 1;
      const cut = Math.min(0.6, (gap * W) / far);
      return [p[0] + (mid[0] - p[0]) * cut, p[1] + (mid[1] - p[1]) * cut];
    };
    const L = (t.road || [])
      .map(([a, b]) => {
        const p = at(a);
        const q = at(b);
        if (!p || !q) return '';
        const bend = ([...(a + b)].reduce((s, c) => s + c.charCodeAt(0), 0) % 2 ? 1 : -1) * 0.07;
        const mid = [(p[0] + q[0]) / 2 + (q[1] - p[1]) * bend, (p[1] + q[1]) / 2 - (q[0] - p[0]) * bend];
        return `M${short(p, mid, a)}Q${mid} ${short(q, mid, b)}`;
      })
      .filter(Boolean)
      .join('');
    const k = W / 1600;
    return road
      .map(
        ([w, c, o]) =>
          `<path d="${L}" fill="none" stroke="${c}" stroke-opacity="${o}" stroke-width="${w * k}" stroke-linecap="round" stroke-linejoin="round"/>`
      )
      .join('');
  }
  function roadSvg(t) {
    if (!(t.road || []).length) return '';
    const m = N().data('maps', t.map) || {};
    return `<svg class="tw-road" viewBox="0 0 ${+m.w || 1600} ${+m.h || 1000}" preserveAspectRatio="none" aria-hidden="true">${roadPaths(t)}</svg>`;
  }

  /* ----- 저장 · 되돌리기 ----- */
  const cur = () => {
    const d = N().doc('town', U.id);
    return d && Object.assign({ id: U.id, _vis: d.vis }, d.data);
  };
  /* 한 번에 바꿀 것: {town(마을 사본을 고치는 함수), spots{id: 새 값 | null 지움}} */
  async function commit(ch, quiet) {
    const t = cur();
    if (!t) return;
    const S = ch.spots || {};
    const before = { town: N().clone(N().data('town', t.id)), spots: {} };
    for (const id in S) before.spots[id] = spot(id) ? N().clone(spot(id)) : null;
    if (!quiet) HIST.push(before);
    if (HIST.length > HIST_MAX) HIST.shift();
    await writeSpots(S, t._vis);
    if (ch.town) await N().patch('town', t.id, ch.town);
  }
  async function writeSpots(S, vis) {
    const rows = Object.keys(S)
      .filter(id => S[id])
      .map(id => ({ kind: 'spots', id, data: S[id], vis: (N().doc('spots', id) || { vis: vis === 'pub' ? 'pub' : 'gm' }).vis }));
    if (rows.length === 1) await N().put('spots', rows[0].id, rows[0].data, rows[0].vis);
    else if (rows.length) await N().putMany(rows);
    for (const id in S) if (!S[id] && N().doc('spots', id)) await N().del('spots', id);
  }
  async function undo() {
    const h = HIST.pop();
    if (!h) return N().toast('되돌릴 것이 없어요');
    const t = cur();
    await writeSpots(h.spots, t._vis);
    await N().put('town', t.id, h.town, null, { force: true });
    U.sel = '';
    N().render();
    N().toast('되돌렸어요');
  }
  const inTown = (kind, id, fn) => ({
    town: d => {
      const x = (d[kind] || []).find(y => y.id === id);
      return x ? fn(x, d) : false;
    }
  });

  /* ----- 놓기 ----- */
  const round = v => Math.round(v * 10) / 10;
  const clamp = v => Math.max(0, Math.min(100, round(v)));
  const nextNum = t =>
    String(
      Math.max(
        0,
        ...T()
          .spotsOf(t)
          .map(s => +s.num || 0)
      ) + 1
    );
  const newSpot = (t, name, x, y) => ({ map: t.map, num: nextNum(t), name, x, y, kind: '기타', summary: '' });
  async function placeAt(x, y) {
    const p = U.place;
    const t = cur();
    U.place = null;
    if (p.kind === 'who') return window.NT_TOWN_PEOPLE.drop(t, p.art, x, y);
    const id = T().uid('p');
    const sid = 'sp_' + id;
    if (p.kind === 'deco') {
      await commit({ town: d => void (d.deco = (d.deco || []).concat({ id, art: p.art, img: p.img, w: p.w, x, y })) });
      U.sel = 'deco|' + id;
    } else if (p.kind === 'spot') {
      await commit({ spots: { [sid]: newSpot(t, '새 장소', x, y) } });
      U.sel = 'spot|' + sid;
    } else {
      const name = (T().ARTS.find(a => a[0] === p.art) || [0, '새 건물'])[1];
      const f = { id, n: name, sp: sid, lv: 0, art: p.art, w: 16, open: 0, d: '', lvs: '1단계 효과를 적어 주세요\n2단계 효과를 적어 주세요' };
      await commit({ spots: { [sid]: newSpot(t, name, x, y) }, town: d => void (d.fac = (d.fac || []).concat(f)) });
      U.sel = 'fac|' + id;
    }
    N().render();
  }

  /* ----- 지우기 · 복제 ----- */
  const decoOf = (t, id) => (t.deco || []).find(d => d.id === id);
  const facOf = (t, id) => (t.fac || []).find(f => f.id === id);
  /* 장소를 지우면 거기 있던 건물 · 퀘스트 · 할 일 · 길 · 붙은 장식도 같이 */
  function dropSpot(d, sid) {
    const gone = (d.fac || []).filter(f => f.sp === sid).map(f => f.id);
    d.fac = (d.fac || []).filter(f => f.sp !== sid);
    d.quest = (d.quest || []).filter(q => !gone.includes(q.fac) && q.sp !== sid);
    d.act = (d.act || []).filter(a => a.sp !== sid);
    d.road = (d.road || []).filter(r => !r.includes(sid));
    d.deco = (d.deco || []).filter(x => x.sp !== sid);
    for (const b of d.bond || []) if (b.sp === sid) b.sp = '';
  }
  async function remove() {
    const [k, id] = U.sel.split('|');
    const t = cur();
    if (!id) return;
    const sid = k === 'fac' ? (facOf(t, id) || {}).sp : k === 'spot' ? id : '';
    U.sel = '';
    if (k === 'deco') await commit({ town: d => void (d.deco = d.deco.filter(x => x.id !== id)) });
    else await commit({ spots: { [sid]: null }, town: d => dropSpot(d, sid) });
    N().toast('지웠어요', { undo });
  }
  async function copy() {
    const [k, id] = U.sel.split('|');
    const t = cur();
    const nid = T().uid('p');
    if (k === 'deco') {
      const d0 = decoOf(t, id);
      const p = posOf(t, d0);
      await commit({ town: d => void d.deco.push(Object.assign({}, d0, { id: nid, sp: '', x: clamp(p.x + 3), y: clamp(p.y + 4) })) });
      U.sel = 'deco|' + nid;
    } else if (k === 'fac') {
      const f = facOf(t, id);
      const s = spot(f.sp);
      const sid = 'sp_' + nid;
      const ns = Object.assign({}, s, { x: clamp(s.x + 5), y: clamp(s.y + 6), num: nextNum(t) });
      await commit({ spots: { [sid]: ns }, town: d => void d.fac.push(Object.assign({}, f, { id: nid, sp: sid, lv: 0 })) });
      U.sel = 'fac|' + nid;
    }
    N().render();
  }

  /* ----- 옆 칸 ----- */
  const tile = (attr, url, name) =>
    `<button type="button" class="tl-tile" ${attr} title="${esc(name)}">${url ? `<i style="background-image:url(${cssu(url)})"></i>` : '<i class="none">+</i>'}<small>${esc(name)}</small></button>`;
  const PAL = { fac: '건물', deco: '장식', who: '인물' };
  function paletteHtml(t) {
    const fac = T()
      .ARTS.filter(a => a[0])
      .map(([k, n]) => tile(`data-pal="fac|${k}"`, STY.artUrl(t.map, `img/town/${k}_1.webp`), n))
      .join('');
    const deco = DECO.map(([k, n]) => tile(`data-pal="deco|${k}"`, STY.artUrl(t.map, `img/town/deco_${k}.webp`), n)).join('');
    return `<div class="seg tw-tabs">${Object.entries(PAL)
      .map(([k, n]) => `<button type="button" data-tlay="tab|${k}" class="${U.tab === k ? 'on' : ''}">${n}</button>`)
      .join('')}</div>${
      U.tab === 'who'
        ? window.NT_TOWN_PEOPLE.paletteHtml(t)
        : `<div class="tl-tiles">${
            U.tab === 'fac'
              ? fac + tile('data-pal="fac|"', '', '그림 없이') + tile('data-pal="spot|"', '', '팻말만')
              : `<label class="tl-tile" title="내 그림을 올려 장식으로"><i class="none">+</i><small>내 그림</small><input type="file" accept="image/*" hidden data-upl="deco"></label>${deco}`
          }</div>`
    }`;
  }
  const field = (k, label, v, extra) =>
    `<label class="lbl">${label}<input type="text" data-set="${k}" value="${esc(v || '')}" ${extra || ''}></label>`;
  const slider = (k, label, v, min, max, unit) =>
    `<label class="lbl tl-range">${label}<span><input type="range" data-set="${k}" min="${min}" max="${max}" step="${unit === '도' ? 5 : 0.5}" value="${v}"><output>${v}${unit}</output></span></label>`;
  const toolBtn = (act, label, cls) => `<button type="button" class="btn sm ${cls || 'ghost'}" data-tlay="${act}">${label}</button>`;
  function facPanel(t, f) {
    const L = T().levels(f);
    const Q = (t.quest || []).filter(q => q.fac === f.id);
    const s = spot(f.sp) || {};
    const stage = lv =>
      `<div class="te-img"><button type="button" class="tl-stage ${lv === (f.lv || 0) ? 'now' : ''}" data-tlay="lv|${lv}" title="지금 단계를 이것으로" style="background-image:url(${cssu(STY.artUrl(t.map, T().artUrl(f, lv)))})"></button><small>${lv ? lv + '단계' : '빈터'}</small><label class="btn xs ghost">그림<input type="file" accept="image/*" data-upl="lv|${lv}"></label>${(f.imgs || [])[lv] ? toolBtn('noimg|' + lv, '빼기') : ''}</div>`;
    return `${field('name', '이름', f.n)}<label class="lbl">장소 설명<textarea rows="2" data-set="summary">${esc(s.summary || '')}</textarea></label>${slider('w', '크기', +f.w || 16, 5, 40, '%')}
   <div class="lbl">단계 그림 (누르면 지금 단계가 바뀌어요)<div class="te-imgs">${Array.from({ length: L.length + 1 }, (_, i) => stage(i)).join('')}</div></div>
   <label class="lbl">기본 그림<select data-set="art">${T()
     .ARTS.map(([k, n]) => `<option value="${k}" ${k === (f.art || '') ? 'selected' : ''}>${n}</option>`)
     .join('')}</select></label>
   <label class="lbl">단계마다의 효과 (한 줄이 한 단계)<textarea rows="${Math.max(3, L.length + 1)}" data-set="lvs">${esc(f.lvs || '')}</textarea></label>
   <label class="lbl num">빈터가 열리는 마을 크기<input type="number" min="0" data-set="open" value="${+f.open || 0}"></label>
   <div class="lbl">퀘스트<div class="tl-q">${Q.map(q => `<button type="button" class="btn sm ghost" data-tlay="quest|${esc(q.id)}">${+q.to || 1}단계 · ${esc(q.n || '이름 없음')}</button>`).join('')}${toolBtn('addquest', '+ 퀘스트')}</div></div>`;
  }
  const spotPanel = s =>
    `${field('name', '이름', s.name)}<label class="lbl">설명<textarea rows="3" data-set="summary">${esc(s.summary || '')}</textarea></label><div class="row">${toolBtn('tofac', '여기에 건물 세우기')}</div>`;
  const decoPanel = d =>
    `${slider('w', '크기', +d.w || 6, 1, 60, '%')}${slider('rot', '돌리기', +d.rot || 0, -180, 180, '도')}<label class="chk"><input type="checkbox" data-set="low" ${d.low ? 'checked' : ''}> 바닥에 깔기 (다른 것이 위로 올라와요)</label><div class="row"><label class="btn sm ghost">그림 바꾸기<input type="file" accept="image/*" data-upl="swap"></label></div>`;
  function selHtml(t) {
    const [k, id] = U.sel.split('|');
    const x = k === 'fac' ? facOf(t, id) : k === 'deco' ? decoOf(t, id) : spot(id);
    if (!x) return '';
    const sid = k === 'fac' ? x.sp : k === 'spot' ? id : '';
    const title = k === 'fac' ? x.n : k === 'deco' ? decoName(x) : x.name;
    return `<div class="tl-sel"><div class="row"><h3>${esc(title || '이름 없음')}</h3><span class="sp"></span><button type="button" class="btn xs ghost" data-tlay="sel|">닫기</button></div>
   <div class="row">${sid ? toolBtn('link', U.link ? '이을 장소를 눌러 주세요' : '길 잇기 · 끊기', U.link ? 'pri' : '') : ''}${k === 'spot' ? '' : toolBtn('copy', '복제')}${toolBtn('del', '지우기', 'ghost danger')}</div>
   ${k === 'fac' ? facPanel(t, x) : k === 'deco' ? decoPanel(x) : spotPanel(x)}</div>`;
  }
  function panelHtml(t) {
    const head = `<div class="row tl-head"><h3>꾸미기</h3><span class="sp"></span>${toolBtn('undo', '되돌리기')}${toolBtn('off', '끝내기', 'pri')}</div>`;
    const sel = U.sel && selHtml(t);
    if (sel) return head + sel;
    return `${head}<p class="small dim">${U.place ? '지도에서 놓을 자리를 눌러 주세요. ' + toolBtn('cancel', '그만두기') : '지도의 건물이나 장식을 끌면 옮겨지고, 누르면 고칠 수 있어요. 새로 놓을 것은 아래에서 끌어다 놓거나, 누른 뒤 지도를 눌러 주세요.'}</p>${paletteHtml(t)}
   <div class="lbl">바탕<div class="row"><label class="btn sm ghost">바탕 그림 바꾸기<input type="file" accept="image/*" data-upl="base"></label></div><small class="dim">건물과 길, 장식은 그대로 두고 밑그림만 바뀌어요.</small></div>`;
  }

  /* ----- 옆 칸에서 고치기 ----- */
  const FACKEY = { w: 'num', open: 'num', art: 'text', lvs: 'text' };
  async function setField(el) {
    const key = el.dataset.set;
    const v = el.type === 'checkbox' ? el.checked : el.type === 'range' || el.type === 'number' ? +el.value : el.value;
    const [k, id] = U.sel.split('|');
    const t = cur();
    if (k === 'deco') return commit(inTown('deco', id, x => void (x[key] = v)));
    const sid = k === 'fac' ? facOf(t, id).sp : id;
    if (key === 'name' || key === 'summary') {
      const spots = { [sid]: Object.assign({}, spot(sid), { [key]: v }) };
      return commit(Object.assign({ spots }, k === 'fac' && key === 'name' ? inTown('fac', id, x => void (x.n = v)) : {}));
    }
    if (FACKEY[key]) return commit(inTown('fac', id, x => void (x[key] = v)));
  }
  /* 슬라이더는 끄는 동안 그림만 바꾸고 놓을 때 저장 */
  function live(el) {
    const a = $(`.tw-art[data-lay="${CSS.escape(U.sel)}"]`);
    if (el.type !== 'range' || !a) return;
    el.parentElement.querySelector('output').textContent = el.value + (el.dataset.set === 'rot' ? '도' : '%');
    if (el.dataset.set === 'w') a.style.width = el.value + '%';
    else a.style.setProperty('--rot', el.value + 'deg');
    boxSel();
  }
  async function uploaded(el) {
    const f = el.files[0];
    const t = cur();
    if (!f) return;
    const [what, lv] = el.dataset.upl.split('|');
    const id = U.sel.split('|')[1];
    try {
      const u = await N().upload(f, what === 'base' ? 'map' : 'thumb', 'town_' + t.id);
      if (what === 'base') return setBase(t, u);
      if (what === 'deco') {
        U.place = { kind: 'deco', img: u, w: 14 };
        return N().render();
      }
      if (what === 'swap') return commit(inTown('deco', id, x => void ((x.img = u), (x.art = ''))));
      await commit(
        inTown('fac', id, x => {
          x.imgs = Array.from({ length: Math.max((x.imgs || []).length, +lv + 1) }, (_, i) => (x.imgs || [])[i] || '');
          x.imgs[+lv] = u;
        })
      );
    } catch (e) {
      N().toast('올리지 못했어요: ' + e.message);
    }
  }
  async function setBase(t, img) {
    const im = new Image();
    im.src = img;
    await im.decode();
    const old = N().clone(N().data('maps', t.map));
    const write = d => N().put('maps', t.map, d, null, { force: true });
    const Z = window.NT_MAP_ZONE;
    if (Z.fogged(t.map)) return N().toast('안개가 켜진 지도예요 — 지도 탭의 「지도 설정」에서 그림을 바꿔 주세요');
    await write(Object.assign({}, old, { img, w: im.naturalWidth, h: im.naturalHeight }));
    N().toast('바탕을 바꿨어요', { undo: () => write(old), ms: 8000 });
  }

  /* ----- 끌기 ----- */
  const stageEl = () => $('.tw-stage.lay');
  function at(e) {
    const r = stageEl().getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100];
  }
  function moveTo(key, x, y) {
    for (const el of $$(`.tw-stage [data-at="${CSS.escape(key)}"]`)) {
      el.style.left = x + '%';
      el.style.top = y + '%';
    }
    const svg = $('.tw-road');
    if (svg && key.startsWith('spot|')) svg.innerHTML = roadPaths(cur(), { id: key.slice(5), x, y });
    boxSel();
  }
  /* 고른 그림 둘레의 틀과 크기 손잡이 */
  function boxSel() {
    const b = $('.tl-box');
    const a = U.sel && $(`.tw-stage .tw-art[data-lay="${CSS.escape(U.sel)}"]`);
    if (!b) return;
    b.hidden = !a;
    if (!a) return;
    b.style.cssText = `left:${a.style.left};top:${a.style.top};width:${a.offsetWidth}px;height:${a.offsetHeight}px`;
  }
  function down(e) {
    if (!isOn() || e.button > 0) return;
    if (U.place) {
      const [x, y] = at(e);
      e.preventDefault();
      return placeAt(clamp(x), clamp(y));
    }
    if (e.target.closest('[data-size]')) return startDrag(e, { size: true });
    const it = e.target.closest('[data-lay]');
    if (!it) {
      if (U.sel || U.link) {
        U.sel = U.link = '';
        N().render();
      }
      return;
    }
    if (U.link) return linkTo(it.dataset.at);
    startDrag(e, { lay: it.dataset.lay, key: it.dataset.at });
  }
  function startDrag(e, o) {
    const el = o.size ? $(`.tw-stage .tw-art[data-lay="${CSS.escape(U.sel)}"]`) : $(`.tw-stage [data-at="${CSS.escape(o.key)}"]`);
    e.preventDefault();
    U.drag = Object.assign(o, {
      from: at(e),
      x: parseFloat(el.style.left),
      y: parseFloat(el.style.top),
      w: parseFloat(el.style.width),
      el,
      moved: false
    });
    window.addEventListener('pointermove', drag);
    window.addEventListener('pointerup', drop, { once: true });
    window.addEventListener('pointercancel', drop, { once: true });
  }
  const MOVE_MIN = 0.4;
  function drag(e) {
    const g = U.drag;
    if (!g) return;
    const [x, y] = at(e);
    const dx = x - g.from[0];
    const dy = y - g.from[1];
    if (!g.moved && Math.hypot(dx, dy) < MOVE_MIN) return;
    g.moved = true;
    if (g.size) {
      g.nw = Math.max(1, Math.min(70, round(g.w + dx * 2)));
      g.el.style.width = g.nw + '%';
      return boxSel();
    }
    g.nx = clamp(g.x + dx);
    g.ny = clamp(g.y + dy);
    moveTo(g.key, g.nx, g.ny);
  }
  async function drop(e) {
    const g = U.drag;
    window.removeEventListener('pointermove', drag);
    U.drag = null;
    if (!g) return;
    if (!g.moved || e.type === 'pointercancel') {
      if (!g.size) U.sel = g.lay;
      return N().render();
    }
    const [k, id] = (g.size ? U.sel : g.key).split('|');
    if (g.size) return commit(inTown(k, id, x => void (x.w = g.nw)));
    U.sel = g.lay;
    if (k === 'spot') return commit({ spots: { [id]: Object.assign({}, spot(id), { x: g.nx, y: g.ny }) } });
    return commit(inTown('deco', id, x => void ((x.x = g.nx), (x.y = g.ny))));
  }
  /* 놓을 것을 옆 칸에서 바로 끌어다 놓기(마우스) — 누르기만 하면 「지도에서 자리 누르기」로 */
  function palDown(e) {
    const b = e.target.closest('[data-pal]');
    if (!b) return;
    const [kind, art] = b.dataset.pal.split('|');
    const d = kind === 'deco' && DECO.find(x => x[0] === art);
    U.place = { kind, art, w: d ? d[2] : 16 };
    if (e.pointerType !== 'mouse') return N().render();
    e.preventDefault();
    const pic = b.querySelector('i').cloneNode(true);
    pic.className = 'tl-ghost';
    document.body.appendChild(pic);
    const move = v => (pic.style.transform = `translate(${v.clientX - 45}px,${v.clientY - 38}px)`);
    move(e);
    window.addEventListener('pointermove', move);
    window.addEventListener(
      'pointerup',
      v => {
        window.removeEventListener('pointermove', move);
        pic.remove();
        const s = stageEl();
        const [x, y] = s ? at(v) : [-1, -1];
        if (x >= 0 && x <= 100 && y >= 0 && y <= 100 && U.place) return placeAt(clamp(x), clamp(y));
        N().render();
      },
      { once: true }
    );
  }
  function linkTo(key) {
    const a = U.link;
    const b = key.startsWith('spot|') ? key.slice(5) : '';
    if (!b || b === a) return N().toast('길은 다른 건물이나 팻말로 이어요');
    U.link = '';
    const same = r => r.includes(a) && r.includes(b);
    return commit({ town: d => void (d.road = (d.road || []).some(same) ? d.road.filter(r => !same(r)) : (d.road || []).concat([[a, b]])) });
  }

  /* ----- 단추 ----- */
  async function addQuest() {
    const id = U.sel.split('|')[1];
    const qid = T().uid('q');
    const t = cur();
    const f = facOf(t, id);
    const has = (t.quest || []).filter(q => q.fac === id).map(q => +q.to || 1);
    let to = 1;
    while (has.includes(to) && to < T().levels(f).length) to++;
    const q = { id: qid, n: '새 퀘스트', fac: id, to, kind: 'sk', goal: 4, miss: 3, d: '', chk: '', cost: '' };
    await commit({ town: d => void (d.quest = (d.quest || []).concat(q)) });
    window.NT_TOWN_EDIT.open(U.id, 'quest', qid);
  }
  async function toFac() {
    const sid = U.sel.split('|')[1];
    const id = T().uid('p');
    const f = {
      id,
      n: spot(sid).name,
      sp: sid,
      lv: 0,
      art: 'home',
      w: 16,
      open: 0,
      d: '',
      lvs: '1단계 효과를 적어 주세요\n2단계 효과를 적어 주세요'
    };
    U.sel = 'fac|' + id;
    await commit({ town: d => void (d.fac = (d.fac || []).concat(f)) });
  }
  const set = fn => {
    fn();
    N().render();
  };
  const ACT = {
    on: () => set(() => Object.assign(U, { on: true, sel: '', place: null, link: '' })),
    off: () => set(() => Object.assign(U, { on: false, sel: '', place: null, link: '' })),
    tab: v => set(() => (U.tab = v)),
    sel: v => set(() => Object.assign(U, { sel: v || '', link: '' })),
    cancel: () => set(() => (U.place = null)),
    undo,
    copy,
    del: remove,
    link: () =>
      set(() => {
        const [k, id] = U.sel.split('|');
        U.link = U.link ? '' : k === 'fac' ? facOf(cur(), id).sp : id;
      }),
    lv: v => commit(inTown('fac', U.sel.split('|')[1], x => void (x.lv = +v))),
    noimg: v => commit(inTown('fac', U.sel.split('|')[1], x => void (x.imgs[+v] = ''))),
    quest: v => window.NT_TOWN_EDIT.open(U.id, 'quest', v),
    addquest: addQuest,
    tofac: toFac
  };
  function click(t, v) {
    const [a, x] = v.split('|');
    U.id = t.id;
    if (N().gm() && ACT[a]) return ACT[a](x);
  }
  const typing = () => document.activeElement && document.activeElement.matches('input,textarea,select');
  const ARROW = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] };
  function nudge([dx, dy]) {
    const [k, id] = U.sel.split('|');
    const t = cur();
    const d = k === 'deco' && decoOf(t, id);
    const sid = k === 'fac' ? facOf(t, id).sp : k === 'spot' ? id : d.sp;
    const p = sid ? spot(sid) : d;
    const to = { x: clamp(p.x + dx), y: clamp(p.y + dy) };
    return commit(sid ? { spots: { [sid]: Object.assign({}, p, to) } } : inTown('deco', id, x => void Object.assign(x, to)));
  }
  function key(e) {
    if (!isOn() || N().ST.view !== 'town' || typing() || $('.modalbg')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') undo();
    else if (e.key === 'Escape') ACT.sel('');
    else if (U.sel && e.key === 'Delete') remove();
    else if (U.sel && ARROW[e.key]) nudge(ARROW[e.key]);
    else return;
    e.preventDefault();
  }
  document.addEventListener('keydown', key);
  window.addEventListener('resize', () => isOn() && boxSel());

  /* 그린 뒤: 판과 옆 칸에 손잡이를 단다 */
  function bind(t) {
    U.id = t.id;
    const s = stageEl();
    if (!s) return;
    s.onpointerdown = down;
    const a = U.sel && $(`.tw-art[data-lay="${CSS.escape(U.sel)}"]`, s);
    if (a && !a.complete) a.onload = boxSel;
    boxSel();
    const side = $('.tw-side');
    side.onpointerdown = palDown;
    side.oninput = e => e.target.dataset.set && live(e.target);
    side.onchange = e => {
      if (e.target.dataset.upl) return uploaded(e.target);
      if (e.target.dataset.set) return setField(e.target);
    };
  }
  window.NT_TOWN_LAYOUT = { isOn, busy: () => !!U.drag, artsHtml, roadSvg, panelHtml, click, bind, selected: () => U.sel };
})();
