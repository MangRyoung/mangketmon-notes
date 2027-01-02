/* ---------- 지도 탭 「마을」 — 거점 마을의 하루 ----------
   12-16 망령 「현재로썬 도중에 나올 타운맵 시스템」: 캠페인 도중에 머무는 마을. 낮 · 밤마다 사람마다 할 일을 하나 고르고, GM 이 그 시간을 마치면
   자원 · 시설 · 인연이 움직이고 기록이 남는다. 지도와 장소는 지도 탭의 것(maps · spots)을 그대로 쓴다 — 핀을 옮기거나 그림을 바꾸는 것은 지도 탭에서.
   town 문서(GM 만 쓴다): {name, map, order, day, ph(0 낮 · 1 밤), guest[{id,n,img}], res[{id,n,v,day 하루마다}], gauge[{id,n,v,max,day,d}],
     fac[{id,n,sp,d,lv,lvs 글, art 기본 그림, imgs[단계마다 올린 그림], w 지도 너비의 몇 %, open 마을 크기가 이만큼일 때 빈터가 열린다}], act[{id,n,sp,d,ph,chk,gain,cost,bond,fac,flv}], bond[{id,n,img,sp,v,max,d}], log[{d,p,L[글]}]}
     · 드는 것 · 얻는 것은 글로 적는다 「목재 3, 광석 1」(자원 이름 + 수). 시설 단계(lvs)는 한 줄에 한 단계 「목재 3, 광석 1 → 효과」
   12-16 망령 「진행에 따라 마을 건물이 추가/개선 되는 느낌의」: 시설은 지도 위에 단계마다 다른 그림(img/town/<이름>_<단계>.webp · 0 = 빈터)으로 서고,
     지은 단계의 합(마을 크기)이 커지면 새 빈터가 열린다. 바탕 지도 그림을 바꿔도 건물은 그 위에 따로 얹힌다.
   건물은 보통 퀘스트(quest[] · js/town_quest.js)를 풀어 올린다. 단계 글에 드는 것을 적어 두면 예전처럼 자재를 내고 짓는 할 일도 생긴다.
   비밀(다가올 일 · 메모)은 공개되는 town 문서에 두지 않고 sec 'town:<id>' {ev[], t} 에만 — GM 눈에만 보인다.
   고른 것은 avail 'town_<마을>_<사람>' {town, day, ph, act}: PL 은 서버 규칙(avail 은 자기 자리 것만)으로 자기 것만 쓴다. 날짜 · 시간이 다르면 지난 것으로 본다.
   고치는 창은 js/town_edit.js */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, esc, cssu } = window.NT;
  const PHASES = ['낮', '밤'];
  const WHO = () => window.NT_TOWN_PEOPLE; /* 판 위의 인물: js/town_people.js */
  const LAY = () => window.NT_TOWN_LAYOUT; /* 꾸미기 · 건물과 장식 · 길 그리기: js/town_layout.js */
  const Q = () => window.NT_TOWN_QUEST; /* 퀘스트: js/town_quest.js */
  const STY = window.NT_MAP_STYLE; /* 지도 풍: js/map_style.js */
  const EDIT = () => window.NT_TOWN_EDIT; /* 고치기 (오른쪽 칸): js/town_edit.js */
  const U = { town: '', spot: '', tab: 'today' };
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  /* ----- 읽기 ----- */
  const towns = () =>
    N()
      .list('town')
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  const curTown = () => {
    const L = towns();
    return L.find(t => t.id === U.town) || L[0] || null;
  };
  const spotsOf = t =>
    N()
      .list('spots')
      .filter(s => s.map === t.map)
      .sort((a, b) => (+a.num || 99) - (+b.num || 99));
  const secretOf = t => N().data('sec', 'town:' + t.id) || {};
  const when = (d, p) => `${d}일째 ${PHASES[p] || ''}`;
  /* 「목재 3, 숲 -1」 → [{name, r 자원이나 눈금, n 수}] · 모르는 이름은 r 이 없다 */
  function amounts(t, text) {
    return String(text || '')
      .split(/[,·]/)
      .map(x => /^\s*(.+?)\s*([+-]?\d+)\s*$/.exec(x))
      .filter(Boolean)
      .map(m => ({ name: m[1], r: (t.res || []).concat(t.gauge || []).find(r => r.n === m[1]), n: +m[2] }));
  }
  const affordable = (t, text) => amounts(t, text).every(a => !a.r || (a.r.v || 0) >= a.n);
  /* 시설 단계 글 → [{cost, d}] */
  const levels = f =>
    String(f.lvs || '')
      .split('\n')
      .map(x => x.trim())
      .filter(Boolean)
      .map(x => {
        const i = x.indexOf('→');
        return i < 0 ? { cost: '', d: x } : { cost: x.slice(0, i).trim(), d: x.slice(i + 1).trim() };
      });
  const facLv = (t, id) => ((t.fac || []).find(f => f.id === id) || {}).lv || 0;
  /* ----- 자라는 마을 ----- */
  const ARTS = [
    ['', '그림 없음'],
    ['green', '온실'],
    ['forge', '대장간'],
    ['cure', '치료소'],
    ['dock', '나루터'],
    ['pen', '짐승 쉼터'],
    ['tower', '전망대'],
    ['well', '우물'],
    ['home', '집'],
    ['market', '장터'],
    ['song', '돌 원'],
    /* 12-18 망령 「꾸미기는 건물 종류 더 늘려줘」 */
    ['lodge', '여관'],
    ['store', '창고'],
    ['shrine', '사당'],
    ['kitchen', '부엌'],
    ['mill', '방앗간'],
    ['workshop', '공방'],
    ['hall', '회관'],
    ['gate', '방책 문']
  ];
  /* 12-29 망령 「건물 차이점이 지붕 색밖에 없다」: 건물 그림을 비스듬히 본 모습으로 다시 그리면서 3단계 그림을 늘렸다 */
  const ART_MAX = { green: 3, forge: 3, cure: 3, market: 3, pen: 3, song: 3, well: 3, tower: 3, home: 3 }; /* 적지 않은 것은 2단계까지 그려 두었다 */
  const artUrl = (f, lv) => {
    const own = (f.imgs || []).slice(0, lv + 1).filter(Boolean);
    return own.length ? own[own.length - 1] : f.art ? `img/town/${f.art}_${Math.min(lv, ART_MAX[f.art] || 2)}.webp` : '';
  };
  const townSize = t => (t.fac || []).reduce((a, f) => a + (f.lv || 0), 0);
  const locked = (t, f) => !f.lv && townSize(t) < (+f.open || 0);
  const openFacs = t => (t.fac || []).filter(f => !locked(t, f));
  /* 아직 안 열린 빈터뿐인 장소: PL 에게는 안 보이고 GM 에게는 흐리게 */
  const closedSpot = (t, s) => {
    const F = (t.fac || []).filter(f => f.sp === s.id);
    return F.length > 0 && F.every(f => locked(t, f)) && !(t.act || []).some(a => a.sp === s.id && !a.fac);
  };
  /* 방금 지은 건물은 커지며 나타난다: 앞서 그린 단계와 견줘 올랐으면 잠깐 표시 — GM · PL 어느 화면에서나 */
  const SEEN = {};
  const GROW_MS = 1500;
  function grewNow(t) {
    const was = SEEN[t.id];
    const now = Date.now();
    const grow = (was && was.grow) || {};
    const lv = {};
    for (const f of t.fac || []) {
      lv[f.id] = f.lv || 0;
      if (was && lv[f.id] > (was.lv[f.id] || 0)) grow[f.id] = now;
    }
    SEEN[t.id] = { lv, grow };
    return f => now - (grow[f.id] || 0) < GROW_MS;
  }
  /* 밤의 불빛: 지은 곳과 쉬는 곳(핀 종류 「휴식」). 건물 그림 밑에 깐다 */
  const glowHtml = t =>
    spotsOf(t)
      .filter(s => (t.fac || []).some(f => f.sp === s.id && f.lv) || s.kind === '휴식')
      .map(s => `<span class="tw-glow" style="left:${+s.x}%;top:${+s.y}%"></span>`)
      .join('');
  function sizeHtml(t) {
    const next = (t.fac || []).filter(f => locked(t, f)).map(f => +f.open);
    return (t.fac || []).length
      ? `<span class="tw-res size" title="지은 단계를 모두 더한 수"><em>마을 크기</em><b>${townSize(t)}</b>${next.length ? `<small>${Math.min(...next)}이면 새 빈터</small>` : ''}</span>`
      : '';
  }
  /* 이 마을에서 움직이는 사람: PC 시트(객원 · PVP 빼고) + 마을에 적어 둔 동행 */
  function folks(t) {
    const map = N().MOD.map;
    const pcs = map && map.people ? map.people().filter(x => x.k === 'pc' && x.cls === 'pc') : [];
    return pcs
      .map(p => ({ id: p.id, n: p.name || '?', img: p.img }))
      .concat((t.guest || []).map(g => ({ id: g.id, n: g.n, img: g.img, guest: true })));
  }
  const pickId = (t, who) => `town_${t.id}_${who}`;
  function pickOf(t, who) {
    const a = N().data('avail', pickId(t, who));
    return a && a.act && a.day === t.day && a.ph === t.ph ? a.act : '';
  }
  /* 단계에 드는 것이 적혀 있고 맡은 퀘스트가 없으면, 자재를 내고 짓는 할 일이 저절로 생긴다: id 'up:<시설>' */
  function buildAct(t, f) {
    const next = levels(f)[f.lv || 0];
    return next && next.cost && !Q().covers(t, f)
      ? { id: 'up:' + f.id, n: f.n + (f.lv ? ' 키우기' : ' 짓기'), sp: f.sp, d: '', gain: '', cost: next.cost, up: f, next }
      : null;
  }
  const actsAt = (t, sp) =>
    (t.act || [])
      .filter(a => a.sp === sp && (a.ph === '' || a.ph == null || +a.ph === t.ph) && (!a.fac || facLv(t, a.fac) >= (a.flv || 1)))
      .concat(
        (t.fac || [])
          .filter(f => f.sp === sp && !locked(t, f))
          .map(f => buildAct(t, f))
          .filter(Boolean)
      );
  const findAct = (t, id) => {
    if (!String(id).startsWith('up:')) return (t.act || []).find(a => a.id === id);
    const f = (t.fac || []).find(x => 'up:' + x.id === id);
    return f && buildAct(t, f);
  };
  /* 다가올 일(GM): 적어 둔 조건이 모두 맞고 아직 안 일어난 것 */
  const EV_WHEN = {
    day: (t, e) => t.day >= +e.day,
    ph: (t, e) => t.ph === +e.ph,
    bond: (t, e) => (((t.bond || []).find(b => b.id === e.bond) || {}).v || 0) >= (+e.bv || 1),
    gauge: (t, e) => (((t.gauge || []).find(g => g.id === e.gauge) || {}).v || 0) >= (+e.gv || 1),
    fac: (t, e) => facLv(t, e.fac) >= (+e.fl || 1)
  };
  const ripe = (t, e) => !e.done && Object.keys(EV_WHEN).every(k => e[k] == null || e[k] === '' || EV_WHEN[k](t, e));
  const ripeEvents = t => (N().gm() ? (secretOf(t).ev || []).filter(e => ripe(t, e)) : []);

  /* ----- 그리기 ----- */
  const face = (p, cls) =>
    `<span class="tw-face ${cls || ''}" title="${esc(p.n)}"><b>${esc(String(p.n || '?').slice(0, 1))}</b>${p.img ? `<i style="background-image:url(${cssu(p.img)})"></i>` : ''}</span>`;
  const pips = (v, max) =>
    `<span class="tw-pips" aria-label="${v} / ${max}">${'<i class="on"></i>'.repeat(v)}${'<i></i>'.repeat(Math.max(0, max - v))}</span>`;
  const signed = n => (n > 0 ? '+' : '') + n;
  const step = (kind, id, v) =>
    N().gm()
      ? `<button type="button" data-tstep="${kind}|${esc(id)}|-1" aria-label="내리기">−</button><b>${v}</b><button type="button" data-tstep="${kind}|${esc(id)}|1" aria-label="올리기">+</button>`
      : `<b>${v}</b>`;
  function barHtml(t) {
    const res = (t.res || []).map(
      r =>
        `<span class="tw-res ${(r.v || 0) + (+r.day || 0) < 0 ? 'low' : ''}" ${r.day ? `title="하루가 지날 때마다 ${signed(+r.day)}"` : ''}><em>${esc(r.n)}</em>${step('res', r.id, r.v || 0)}${+r.day ? `<small>하루 ${signed(+r.day)}</small>` : ''}</span>`
    );
    const gauge = (t.gauge || []).map(
      g =>
        `<span class="tw-res gauge" title="${esc(g.d || '')}"><em>${esc(g.n)}</em>${pips(g.v || 0, g.max || 5)}${N().gm() ? step('gauge', g.id, g.v || 0) : ''}</span>`
    );
    return `<div class="tw-bar">${sizeHtml(t)}${res.concat(gauge).join('')}</div>`;
  }
  /* 팻말이 건물을 가리지 않게 그림 아래쪽으로 내린다(지도 너비의 %) */
  const signDrop = f => ((+f.w || 16) * [0.2, 0.26, 0.34, 0.37][Math.min(3, f.lv || 0)]).toFixed(1);
  /* 팻말이 내려갈 거리를 pin 의 class · style 로: 건물이 있으면 건물에, 없으면 그 자리의 큰 장식에 맞춘다 */
  function dropOf(t, s, f) {
    const deco = f ? 0 : STY.signDrop(t, s);
    return {
      cls: deco || (f && artUrl(f, 0)) ? 'built' : '',
      css: f ? `;--drop:${signDrop(f)}cqw` : deco ? `;--drop:${deco.toFixed(1)}cqw` : ''
    };
  }
  /* 꾸미기 중에는 팻말도 끌 수 있는 손잡이다 */
  function layPinHtml(t, s) {
    const f = (t.fac || []).find(x => x.sp === s.id);
    const lay = f ? 'fac|' + f.id : 'spot|' + s.id;
    const drop = dropOf(t, s, f);
    return `<div class="tw-pin ${drop.cls} ${LAY().selected() === lay ? 'on' : ''}" style="left:${+s.x}%;top:${+s.y}%${drop.css}" data-lay="${esc(lay)}" data-at="spot|${esc(s.id)}"><span class="tw-sign">${STY.signIcon(s, f)}${esc(s.name || '장소')}</span></div>`;
  }
  function pinHtml(t, s, F, hot) {
    const here = F.filter(p => (findAct(t, pickOf(t, p.id)) || {}).sp === s.id);
    const f = (t.fac || []).find(x => x.sp === s.id);
    const closed = closedSpot(t, s);
    if (closed && !N().gm()) return '';
    const quest = Q().atSpot(t, s.id);
    const drop = dropOf(t, s, f);
    return `<button type="button" class="tw-pin ${closed ? 'closed' : ''} ${drop.cls} ${U.spot === s.id ? 'on' : ''}" style="left:${+s.x}%;top:${+s.y}%${drop.css}" data-tspot="${esc(s.id)}">
   ${here.length ? `<span class="tw-here">${here.map(p => face(p)).join('')}</span>` : ''}
   <span class="tw-sign">${STY.signIcon(s, f)}${hot ? '<u title="일어날 일이 있어요 (GM 에게만)">!</u>' : ''}${quest.length ? `<s class="${quest.some(q => q.st === 'run') ? 'run' : ''}" title="퀘스트가 있어요">?</s>` : ''}${esc(s.name || '장소')}${f ? pips(f.lv || 0, levels(f).length) : ''}</span></button>`;
  }
  function stageHtml(t) {
    const m = N().data('maps', t.map);
    if (!m || !m.img)
      return `<div class="empty">마을 지도가 아직 없어요. ${N().gm() ? '지도 탭에서 그림을 올리고 장소를 찍은 뒤 「고치기」에서 골라 주세요.' : ''}</div>`;
    const F = folks(t);
    const E = ripeEvents(t);
    const on = LAY().isOn();
    const art = LAY().artsHtml(t, grewNow(t));
    const pins = spotsOf(t).map(s =>
      on
        ? layPinHtml(t, s)
        : pinHtml(
            t,
            s,
            F,
            E.some(e => e.sp === s.id)
          )
    );
    return `<div class="tw-stage ${t.ph === 1 && !on ? 'night' : ''} ${on ? 'lay' : ''}"><img src="${esc(window.NT_MAP_ZONE.src(Object.assign({ id: t.map }, m)))}" alt="${esc(t.name || '마을')} 지도" draggable="false" ${m.w ? `width="${+m.w}" height="${+m.h}"` : ''}>
   ${LAY().roadSvg(t)}${art.low}${t.ph === 1 && !on ? glowHtml(t) : ''}${art.top}${pins.join('')}${WHO().layer(t, x => x.k === 'pc' && !on && !!pickOf(t, x.id))}${on ? '<div class="tl-box" hidden><b data-size title="끌어서 크기 바꾸기"></b></div>' : ''}</div>`;
  }
  function chips(t, a) {
    const b = (t.bond || []).find(x => x.id === a.bond);
    return [
      a.ph === 0 || a.ph === '0' ? '낮에만' : a.ph === 1 || a.ph === '1' ? '밤에만' : '',
      a.chk && `판정 ${a.chk}`,
      a.cost && `<span class="${affordable(t, a.cost) ? '' : 'no'}">드는 것 ${esc(a.cost)}</span>`,
      a.gain && `얻는 것 ${a.gain}`,
      b && `인연 ${b.n}`
    ]
      .filter(Boolean)
      .map(x => `<li>${x.startsWith('<') ? x : esc(x)}</li>`)
      .join('');
  }
  /* 할 일 한 장: 아래 얼굴을 누르면 그 사람이 이 일을 한다(다시 누르면 거둔다). GM 은 모두, PL 은 자기 얼굴만 */
  function actHtml(t, a, F) {
    const can = affordable(t, a.cost);
    return `<article class="tw-act ${a.up ? 'up' : ''}"><h4>${esc(a.n)}</h4>${a.d ? `<p>${esc(a.d)}</p>` : ''}${a.next ? `<p>다 지으면: ${esc(a.next.d)}</p>` : ''}<ul>${chips(t, a)}</ul>
   <div class="tw-who">${
     F.map(p => {
       const on = pickOf(t, p.id) === a.id;
       const mine = N().canEdit('avail', pickId(t, p.id));
       return `<button type="button" class="${on ? 'on' : ''}" data-tpick="${esc(p.id)}|${esc(a.id)}" ${mine && (can || on) ? '' : 'disabled'} aria-pressed="${on}" title="${esc(p.n)}${on ? ' — 거두기' : ' 이(가) 하기'}">${face(p)}<span>${esc(p.n)}</span></button>`;
     }).join('') || '<small class="dim">PC 시트나 동행이 생기면 여기에 얼굴이 떠요.</small>'
   }</div></article>`;
  }
  /* 12-29 망령 「마을 성장 보상은 아르마 강화/추가로 할 것 같아」: 그 단계에서 열리는 아르마 도안(js/d4_craft.js). 4판이 아니면 도안이 없어 빈 글 */
  const armaAt = (f, lv) => (window.NT_D4CRAFT ? window.NT_D4CRAFT.stageHtml(f.id, lv) : '');
  const armaSync = async () => (window.NT_D4CRAFT ? window.NT_D4CRAFT.sync() : { say: '', back: async () => {} });
  function facHtml(t, f) {
    const L = levels(f);
    const lv = f.lv || 0;
    const shut = locked(t, f) ? `<p class="tw-shut">마을 크기가 ${+f.open} 이상이면 빈터가 열려요.</p>` : '';
    const pics = artUrl(f, 0)
      ? `<div class="tw-grow">${[{}]
          .concat(L)
          .map(
            (x, i) =>
              `<i class="${i === lv ? 'now' : i > lv ? 'yet' : ''}" style="background-image:url(${cssu(STY.artUrl(t.map, artUrl(f, i)))})" title="${i ? i + '단계' : '빈터'}"></i>`
          )
          .join('')}</div>`
      : '';
    return `<section class="tw-fac"><h4>${esc(f.n)} ${pips(lv, L.length)}${N().gm() ? `<span class="tw-res" title="손으로 올리고 내리기">${step('fac', f.id, lv)}</span>` : ''}</h4>${f.d ? `<p>${esc(f.d)}</p>` : ''}${shut}${pics}<ol>${L.map((x, i) => `<li class="${i < lv ? 'on' : ''}">${esc(x.d)}${i >= lv && x.cost ? ` <small>${esc(x.cost)}</small>` : ''}${armaAt(f, i + 1)}</li>`).join('')}</ol></section>`;
  }
  const bondHtml = b =>
    `<div class="tw-bond">${face(b)}<div><b>${esc(b.n)}</b>${pips(b.v || 0, b.max || 5)}${b.d ? `<p>${esc(b.d)}</p>` : ''}</div>${N().gm() ? `<span class="tw-res">${step('bond', b.id, b.v || 0)}</span>` : ''}</div>`;
  const eventHtml = (t, e) =>
    `<div class="tw-ev"><b>${esc(e.t || '일어날 일')}</b>${e.sp ? ` <small>${esc((N().data('spots', e.sp) || {}).name || '')}</small>` : ''}<p>${esc(e.d || '')}</p><button type="button" class="btn xs" data-tev="${esc(e.id)}" title="일어난 것으로 하고, 공개 글을 마을 기록에 남겨요">일어났다</button></div>`;
  function spotHtml(t, s) {
    const F = folks(t);
    const memo = N().gm() && N().data('sec', 'spot:' + s.id);
    const E = ripeEvents(t).filter(e => e.sp === s.id);
    return `<div class="tw-spot"><div class="row"><h3>${esc(s.name || '장소')}</h3><span class="sp"></span><button type="button" class="btn xs ghost" data-tspot="">닫기</button></div>
   ${s.img ? `<div class="tw-simg" style="background-image:url(${cssu(s.img)})"></div>` : ''}${s.summary ? `<p class="tw-sum">${esc(s.summary)}</p>` : ''}
   ${WHO().atHtml(t, s)}
   ${E.map(e => eventHtml(t, e)).join('')}
   ${Q()
     .atSpot(t, s.id)
     .map(q => Q().cardHtml(t, q))
     .join('')}
   ${(t.fac || [])
     .filter(f => f.sp === s.id)
     .map(f => facHtml(t, f))
     .join('')}
   ${(t.bond || [])
     .filter(b => b.sp === s.id)
     .map(bondHtml)
     .join('')}
   ${
     actsAt(t, s.id)
       .map(a => actHtml(t, a, F))
       .join('') || (Q().atSpot(t, s.id).length ? '' : '<p class="dim small">지금 할 수 있는 일이 없어요.</p>')
   }
   ${memo && memo.t ? `<div class="tw-ev memo"><b>GM 메모</b><p>${esc(memo.t)}</p></div>` : ''}${N().gm() ? spotToolsHtml(t, s) : ''}</div>`;
  }
  /* 12-18 망령 「지도를 클릭했을 때 뭔가 편집할 방법도 없고」: 장소 칸 아래 GM 단추 — 이 장소 것만 걸러 고치기 창을 연다 */
  const SPOT_ADD = [
    ['act', '할 일'],
    ['quest', '퀘스트'],
    ['fac', '시설'],
    ['bond', '인연'],
    ['ev', '다가올 일']
  ];
  function spotToolsHtml(t, s) {
    const hasFac = (t.fac || []).some(f => f.sp === s.id);
    const adds = SPOT_ADD.filter(([k]) => k !== 'fac' || !hasFac)
      .map(([k, n]) => `<button type="button" class="btn xs ghost" data-tspedit="${k}|${esc(s.id)}|1">+ ${n}</button>`)
      .join('');
    return `<div class="tw-gmtools"><button type="button" class="btn sm" data-tspedit="${hasFac ? 'fac' : 'act'}|${esc(s.id)}|">이 장소 고치기</button><button type="button" class="btn sm ghost" data-tlay="on" title="이름 · 설명 · 자리는 꾸미기에서 장소를 눌러 고쳐요">이름 · 자리</button><div class="row">${adds}</div></div>`;
  }
  function todayHtml(t) {
    const rows = folks(t).map(p => {
      const a = findAct(t, pickOf(t, p.id));
      const s = a && N().data('spots', a.sp);
      return `<button type="button" class="tw-row ${a ? '' : 'none'}" ${s ? `data-tspot="${esc(a.sp)}"` : ''}>${face(p)}<b>${esc(p.n)}</b><span>${a ? `${esc((s || {}).name || '')} · ${esc(a.n)}` : '아직 고르지 않았어요'}</span></button>`;
    });
    return `${rows.join('') || '<p class="dim">이 캠페인에 PC 시트가 생기면 여기에 떠요. 동행은 「고치기」에서 적어요.</p>'}
   <p class="dim small">지도의 장소를 눌러 할 일을 골라요. ${PHASES[t.ph]} 한 번에 한 사람이 하나씩.</p>
   ${Q()
     .openList(t)
     .filter(q => q.st === 'run')
     .map(q => Q().cardHtml(t, q))
     .join('')}
   ${ripeEvents(t)
     .map(e => eventHtml(t, e))
     .join('')}`;
  }
  const logHtml = t =>
    (t.log || [])
      .slice()
      .reverse()
      .map(l => `<section class="tw-log"><h4>${esc(when(l.d, l.p))}</h4><ul>${(l.L || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>`)
      .join('') || '<p class="dim">아직 지나간 날이 없어요.</p>';
  /* 마을을 떠날 때 읽어 줄 것: 지금까지 지은 단계의 효과를 한자리에 */
  function boonsHtml(t) {
    const L = (t.fac || []).flatMap(f =>
      levels(f)
        .slice(0, f.lv || 0)
        .map(x => [f.n, x.d])
    );
    return L.length
      ? `<section class="tw-boon"><h4>지금 받는 효과</h4><ul>${L.map(([n, d]) => `<li><b>${esc(n)}</b> ${esc(d)}</li>`).join('')}</ul></section>`
      : '';
  }
  const facTabHtml = t =>
    boonsHtml(t) + ((N().gm() ? t.fac || [] : openFacs(t)).map(f => facHtml(t, f)).join('') || '<p class="dim">시설이 없어요.</p>');
  const SIDE = [
    ['today', '지금', todayHtml],
    ['quest', '퀘스트', t => Q().tabHtml(t)],
    ['fac', '시설', facTabHtml],
    ['bond', '인연', t => (t.bond || []).map(bondHtml).join('') || '<p class="dim">인연이 없어요.</p>'],
    ['log', '기록', logHtml]
  ];
  function sideHtml(t) {
    const who = WHO().cardHtml(t);
    if (who) return who;
    if (LAY().isOn()) return LAY().panelHtml(t);
    if (EDIT().isOn()) return EDIT().panelHtml(t, U.spot);
    const s = U.spot && spotsOf(t).find(x => x.id === U.spot);
    if (s) return spotHtml(t, s);
    const cur = SIDE.find(x => x[0] === U.tab) || SIDE[0];
    return `<div class="seg tw-tabs">${SIDE.map(([k, n]) => `<button type="button" data-ttab="${k}" class="${k === cur[0] ? 'on' : ''}">${n}</button>`).join('')}</div><div class="tw-list">${cur[2](t)}</div>`;
  }
  /* 마을만 공개하고 지도 · 장소가 「GM만」이면 PL 눈에는 빈 마을이다 → GM 에게 한 번에 공개하는 단추 */
  function hiddenParts(t) {
    const m = N().doc('maps', t.map);
    return (m && m.vis !== 'pub' ? [['maps', t.map, m]] : []).concat(
      spotsOf(t)
        .filter(s => s._vis !== 'pub')
        .map(s => ['spots', s.id, N().doc('spots', s.id)])
    );
  }
  async function showParts(t) {
    const L = hiddenParts(t);
    if (!(await N().confirmBox(`이 마을의 지도와 장소 ${L.length}개를 「모두」에게 공개할까요?`, '공개'))) return;
    await N().putMany(L.map(([kind, id, d]) => ({ kind, id, data: N().clone(d.data), vis: 'pub' })));
    N().toast('지도와 장소도 공개했어요');
  }
  function headHtml(t) {
    const L = towns();
    const g = N().gm();
    const m = N().data('maps', t.map) || {};
    const up = m.up && N().data('maps', m.up);
    const back = up
      ? `<button type="button" class="btn sm mapgo up" data-tup="${esc(m.up)}" title="큰 지도로">↖ ${esc(up.name || '지도')}</button>`
      : '';
    return `<div class="toolbar"><h2>마을</h2>${back}${L.length > 1 ? `<select data-tsel>${L.map(x => `<option value="${esc(x.id)}" ${x.id === t.id ? 'selected' : ''}>${esc(x.name || '마을')}</option>`).join('')}</select>` : `<b class="tw-name">${esc(t.name || '마을')}</b>`}
   <span class="tw-when ${t.ph === 1 ? 'night' : ''}">${esc(when(t.day || 1, t.ph || 0))}</span>${g ? N().visBadge(t._vis, 'town', t.id) : ''}${g && t._vis === 'pub' && hiddenParts(t).length ? '<button type="button" class="btn xs" data-tshow title="지금은 PL 에게 지도나 장소가 안 보여요">지도 · 장소도 공개</button>' : ''}<span class="sp"></span>
   ${g ? `<button type="button" class="btn sm ghost" data-tlay="${LAY().isOn() ? 'off' : 'on'}" title="건물 · 장식 · 길을 지도에서 바로 놓고 옮기고 지워요">${LAY().isOn() ? '꾸미기 끝' : '꾸미기'}</button><button type="button" class="btn sm ${EDIT().isOn() ? 'pri' : 'ghost'}" data-tedit title="퀘스트 · 시설 · 할 일 · 인연 · 다가올 일을 오른쪽 칸에서 바로 고쳐요">${EDIT().isOn() ? '고치기 끝' : '고치기'}</button><button type="button" class="btn sm ghost" data-tnew title="마을을 하나 더">+ 마을</button><button type="button" class="btn sm pri" data-tend>${PHASES[t.ph || 0]} 마치기</button>` : ''}</div>`;
  }
  function emptyHtml() {
    return `<div class="toolbar"><h2>마을</h2></div><div class="empty">${N().gm() ? '머무는 마을을 만들면, 낮과 밤마다 PC가 어디서 무엇을 할지 지도 위에서 고를 수 있어요.<br>먼저 지도 탭에 마을 그림을 올리고 장소를 찍어 두면 편해요.<br><br><button type="button" class="btn pri" data-tnew>마을 만들기</button>' : '아직 공개된 마을이 없어요.'}</div>`;
  }
  function render(el) {
    /* 끄는 중에 남의 저장이 들어와 다시 그려지면 손에서 놓친다 — 놓을 때 저장하며 다시 그린다 */
    if ((LAY().busy() || WHO().busy()) && $('.tw-stage', el)) return;
    /* 고치기 칸에 적는 중이면 다시 그리지 않는다(글자를 놓친다) — 칸을 벗어날 때 그린다 */
    if (EDIT().typing() && $('.tw-side', el)) return EDIT().skipped();
    const t = curTown();
    if (t) U.town = t.id;
    el.innerHTML = t
      ? `${headHtml(t)}<div class="town ${STY.styleOf(t.map)}">${barHtml(t)}<div class="tw-main"><div class="tw-left">${stageHtml(t)}</div><aside class="tw-side card">${sideHtml(t)}</aside></div></div>`
      : emptyHtml();
    el.onclick = e => N().ST.view === 'town' && onClick(e);
    if (t) WHO().bind(t);
    if (t && LAY().isOn()) LAY().bind(t);
    if (t && N().gm()) EDIT().bind(el);
    const sel = $('[data-tsel]', el);
    if (sel)
      sel.onchange = () => {
        U.town = sel.value;
        U.spot = '';
        N().render();
      };
  }

  /* ----- 움직이기 ----- */
  async function pick(t, who, act) {
    const id = pickId(t, who);
    if (!N().canEdit('avail', id)) return;
    const same = pickOf(t, who) === act;
    await N().put('avail', id, { town: t.id, day: t.day, ph: t.ph, act: same ? '' : act }, t._vis === 'gm' ? 'gm' : 'pub');
  }
  async function stepValue(t, kind, id, by) {
    await N().patch('town', t.id, d => {
      const x = (d[kind] || []).find(y => y.id === id);
      if (!x) return false;
      if (kind === 'fac') {
        x.lv = Math.max(0, Math.min(levels(x).length, (x.lv || 0) + by));
        return;
      }
      x.v = Math.max(0, Math.min(kind === 'res' ? 9999 : x.max || 5, (x.v || 0) + by));
    });
    if (kind === 'fac' && by > 0) {
      const arma = await armaSync();
      if (arma.say) N().toast('시설이 자랐어요' + arma.say, { undo: () => arma.back(), undoLabel: '도안은 가려 두기', ms: 8000 });
    }
  }
  function addLog(d, day, ph, lines) {
    if (!lines.length) return;
    d.log = d.log || [];
    const last = d.log[d.log.length - 1];
    if (last && last.d === day && last.p === ph) last.L.push(...lines);
    else d.log.push({ d: day, p: ph, L: lines });
  }
  async function eventDone(t, id) {
    const e = (secretOf(t).ev || []).find(x => x.id === id);
    if (!e) return;
    await N().patch('sec', 'town:' + t.id, s => {
      (s.ev || []).find(x => x.id === id).done = true;
    });
    if (e.pub) await N().patch('town', t.id, d => addLog(d, d.day, d.ph, [e.pub]));
    N().toast(e.pub ? '기록에 남겼어요' : '일어난 것으로 했어요');
  }

  /* ----- 시간 마치기 -----
     고른 일마다 결과(잘 됨 · 반쯤 · 안 됨)와 실제로 얻은 것을 GM 이 확인하고 한꺼번에 얹는다. 시설은 「잘 됨」일 때만 값을 치르고 한 단계 오른다 */
  const RESULTS = [
    ['ok', '잘 됨'],
    ['half', '반쯤'],
    ['no', '안 됨']
  ];
  const halfGain = (t, text) =>
    amounts(t, text)
      .map(a => ({ name: a.name, n: Math.ceil(a.n / 2) }))
      .filter(a => a.n)
      .map(a => `${a.name} ${a.n}`)
      .join(', ');
  function settleRow(t, p) {
    const a = findAct(t, pickOf(t, p.id));
    if (!a) return `<div class="tw-set none">${face(p)}<b>${esc(p.n)}</b><span class="dim">쉬었다</span></div>`;
    const b = (t.bond || []).find(x => x.id === a.bond);
    return `<div class="tw-set" data-sp="${esc(p.id)}" data-sa="${esc(a.id)}">${face(p)}<div><b>${esc(p.n)}</b> · ${esc((N().data('spots', a.sp) || {}).name || '')} · ${esc(a.n)}${a.chk ? ` <small class="dim">판정 ${esc(a.chk)}</small>` : ''}
   <div class="row"><span class="seg">${RESULTS.map(([k, n]) => `<button type="button" data-sr="${k}" class="${k === 'ok' ? 'on' : ''}">${n}</button>`).join('')}</span>
   ${a.up ? `<small class="dim">드는 것 ${esc(a.cost || '없음')}</small>` : `<label class="lbl ${a.gain || (t.res || []).length ? '' : 'hidden'}">얻는 것<input type="text" data-sg value="${esc(a.gain || '')}" placeholder="없음"></label>`}
   ${b ? `<label class="chk"><input type="checkbox" data-sb checked> ${esc(b.n)} 인연 +1</label>` : ''}</div>
   <input type="text" data-sn placeholder="한 줄 기록 (비우면 기본 글로)"></div></div>`;
  }
  function settle(t) {
    const m = N().openModal(
      `<div class="mhead"><h2>${esc(when(t.day, t.ph))} 마치기</h2></div><div class="tw-sets">${
        folks(t)
          .map(p => settleRow(t, p))
          .join('') || '<p class="dim">움직인 사람이 없어요. 시간만 지나가요.</p>'
      }</div>
   ${t.ph === 1 ? `<p class="small dim">밤이 지나면 하루가 넘어가요: ${dayNotes(t) || '저절로 변하는 것은 없어요.'}</p>` : ''}
   <div class="mfoot"><span class="sp"></span><button type="button" class="btn ghost" data-x>닫기</button><button type="button" class="btn pri" data-sok>${t.ph === 1 ? '다음 날로' : '밤으로'}</button></div>`,
      'tw-modal'
    );
    m.addEventListener('click', e => {
      const r = e.target.closest('[data-sr]');
      if (r) return setResult(t, r);
      if (e.target.closest('[data-sok]')) finish(t, m);
    });
  }
  const dayNotes = t =>
    (t.res || [])
      .concat(t.gauge || [])
      .filter(x => +x.day)
      .map(x => `${esc(x.n)} ${signed(+x.day)}`)
      .join(' · ');
  function setResult(t, btn) {
    const row = btn.closest('[data-sa]');
    row.querySelectorAll('[data-sr]').forEach(b => b.classList.toggle('on', b === btn));
    const a = findAct(t, row.dataset.sa) || {};
    const g = $('[data-sg]', row);
    if (g) g.value = { ok: a.gain || '', half: halfGain(t, a.gain), no: '' }[btn.dataset.sr];
    const b = $('[data-sb]', row);
    if (b) b.checked = btn.dataset.sr !== 'no';
  }
  const readRow = row => ({
    who: row.dataset.sp,
    act: row.dataset.sa,
    r: $('[data-sr].on', row).dataset.sr,
    gain: ($('[data-sg]', row) || {}).value || '',
    bond: !!($('[data-sb]', row) || {}).checked,
    note: $('[data-sn]', row).value.trim()
  });
  function spend(d, text, sign) {
    for (const a of amounts(d, text)) if (a.r) a.r.v = Math.max(0, Math.min(a.r.max || 9999, (a.r.v || 0) + sign * a.n));
  }
  /* 한 사람 몫을 d(마을 사본)에 얹고 기록 한 줄을 돌려준다 */
  function applyRow(d, x, name) {
    const a = findAct(d, x.act);
    if (!a) return `${name}: ${x.note || '하던 일이 없어졌다'}`;
    const word = RESULTS.find(r => r[0] === x.r)[1];
    let tail = '';
    if (a.up) {
      if (x.r === 'ok' && affordable(d, a.cost)) {
        spend(d, a.cost, -1);
        a.up.lv = (a.up.lv || 0) + 1;
        tail = ` (${a.up.n} ${a.up.lv}단계)`;
      } else tail = x.r === 'ok' ? ' (자재가 모자라 멈췄다)' : ` (${word})`;
    } else {
      spend(d, a.cost, -1);
      spend(d, x.gain, 1);
      tail = x.r === 'ok' ? '' : ` (${word})`;
      if (x.gain) tail += ` · ${x.gain}`;
    }
    const b = x.bond && (d.bond || []).find(y => y.id === a.bond);
    if (b && (b.v || 0) < (b.max || 5)) {
      b.v = (b.v || 0) + 1;
      tail += ` · ${b.n} 인연 ${b.v}`;
    }
    return `${name}: ${x.note || a.n}${tail}`;
  }
  const hasLog = d => (d.log || []).some(l => l.d === d.day && l.p === d.ph);
  /* 벌어 온 것을 먼저 얹고 그다음에 짓는다. 여럿이 같은 건물을 고르면 자재도 단계도 한 번만 — 함께 지은 것으로 남긴다 */
  function applyRows(d, rows, names) {
    const build = x => String(x.act).startsWith('up:');
    const name = x => names[x.who] || '?';
    const lines = rows.filter(x => !build(x)).map(x => applyRow(d, x, name(x)));
    const teams = {};
    for (const x of rows.filter(build)) (teams[x.act] = teams[x.act] || []).push(x);
    for (const L of Object.values(teams)) {
      const lead = L.find(x => x.r === 'ok') || L[0];
      lines.push(applyRow(d, Object.assign({}, lead, { note: L.map(x => x.note).find(Boolean) || '' }), L.map(name).join(' · ')));
    }
    return lines;
  }
  /* 밤이 지나 하루가 넘어갈 때 저절로 변하는 것 */
  function passDay(d, lines) {
    for (const r of d.res || []) {
      if (!+r.day) continue;
      const left = (r.v || 0) + +r.day;
      if (left < 0) lines.push(`${r.n}이(가) ${-left}만큼 모자랐다`);
      r.v = Math.max(0, left);
    }
    for (const g of d.gauge || []) if (+g.day) g.v = Math.max(0, Math.min(g.max || 5, (g.v || 0) + +g.day));
  }
  async function finish(t, m) {
    const rows = [...m.querySelectorAll('[data-sa]')].map(readRow);
    const names = Object.fromEntries(folks(t).map(p => [p.id, p.n]));
    const before = N().clone(N().data('town', t.id));
    N().closeModal();
    const ok = await N().patch('town', t.id, d => {
      const lines = applyRows(d, rows, names);
      if (d.ph === 1) passDay(d, lines);
      addLog(d, d.day, d.ph, lines.length || hasLog(d) ? lines : ['별일 없이 지나갔다']);
      d.day = (d.day || 1) + (d.ph === 1 ? 1 : 0);
      d.ph = d.ph === 1 ? 0 : 1;
    });
    if (!ok) return;
    U.spot = '';
    U.tab = 'today';
    N().render();
    const arma = await armaSync();
    N().toast('시간이 지났어요' + arma.say, { undo: () => arma.back() && N().put('town', t.id, before, null, { force: true }), ms: 8000 });
  }

  /* ----- 누르기 ----- */
  const CLICK = {
    tspot: (t, v) => {
      WHO().clear();
      U.spot = U.spot === v ? '' : v;
      N().render();
      if (U.spot && innerWidth < 900) $('.tw-side').scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    ttab: (t, v) => {
      U.tab = v;
      N().render();
    },
    tpick: (t, v) => pick(t, ...v.split('|')),
    tstep: (t, v) => {
      const [k, id, by] = v.split('|');
      return stepValue(t, k, id, +by);
    },
    tev: (t, v) => eventDone(t, v),
    tquest: (t, v) => Q().click(t, v),
    tlay: async (t, v) => {
      if (v === 'on' && EDIT().isOn()) await EDIT().close();
      LAY().click(t, v);
    },
    twho: (t, v) => WHO().click(t, v),
    tperson: (t, v) => WHO().show(v),
    tend: t => settle(t),
    tshow: t => showParts(t),
    tedit: t => EDIT().toggle(t.id),
    tspedit: (t, v) => {
      const [tab, sp, add] = v.split('|');
      EDIT().open(t.id, tab, '', { sp, add: !!add });
    },
    tup: (t, v) => {
      window.NT_MAP.selectMap(v);
      N().go('map');
    },
    tnew: () => create()
  };
  function onClick(e) {
    const b = e.target.closest(
      Object.keys(CLICK)
        .map(k => `[data-${k}]`)
        .join(',')
    );
    const art = !b && !LAY().isOn() && e.target.closest('.tw-art[data-at^="spot|"]');
    if (art) return CLICK.tspot(curTown(), art.dataset.at.slice(5));
    if (!b || b.disabled) return;
    const k = Object.keys(CLICK).find(x => b.hasAttribute('data-' + x));
    CLICK[k](curTown(), b.getAttribute('data-' + k));
  }
  async function create() {
    if (!N().gm()) return;
    const id = uid('t');
    const used = towns().map(t => t.map);
    const maps = N().list('maps');
    const map = maps.find(m => !used.includes(m.id)) || maps[0];
    const ok = await N().put('town', id, { name: '새 마을', map: map ? map.id : '', order: towns().length, day: 1, ph: 0, plv: 1 }, 'gm');
    if (!ok) return;
    U.town = id;
    U.spot = '';
    N().render();
    EDIT().open(id);
  }
  /* 지도 탭에서 마을 지도로 갈 때 (js/map_ui.js openTown) */
  const showSpot = id => (U.spot = id || '');
  function selectTown(id) {
    U.town = id;
    U.spot = '';
  }
  N().MOD.town = {
    showSpot,
    selectTown,
    render,
    spotsOf,
    amounts,
    levels,
    uid,
    PHASES,
    ARTS,
    artUrl,
    facLv,
    townSize,
    locked,
    folks,
    face,
    addLog,
    armaSync,
    spend,
    signDrop
  };
})();
