/* ---------- 마을 고치는 창 (GM · js/town_ui.js 의 「고치기」) ----------
   칸은 모두 FIELDS 표에서 나온다 — 새 칸은 표에 한 줄. 「다가올 일」과 메모는 sec 'town:<id>' 에만 저장한다(PL 에게 가는 town 문서에 섞지 않는다). */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, esc } = window.NT;
  const T = () => N().MOD.town;
  const S = { id: '', tab: 'base', town: null, sec: null, vis: 'gm', open: {}, sp: '', on: false, timer: 0, state: '' };

  const PH_OPT = [
    ['', '언제나'],
    ['0', '낮'],
    ['1', '밤']
  ];
  const KIND_OPT = [
    ['sk', '기술 도전'],
    ['enc', '조우']
  ];
  const named = (L, none) => [['', none]].concat((L || []).map(x => [x.id, x.n || x.name || '이름 없음']));
  const SPOT = () => named(T().spotsOf(S.town), '(장소 없음)');
  const FAC = () => named(S.town.fac, '(없음)');
  const BOND = () => named(S.town.bond, '(없음)');
  const GAUGE = () => named(S.town.gauge, '(없음)');
  /* 탭: [열쇠, 이름, 담는 곳(town|sec), 줄 목록 칸, 안내, [칸 [열쇠, 이름, 꼴, 고를 것 · 자리 글]]] */
  const FIELDS = [
    [
      'quest',
      '퀘스트',
      'town',
      'quest',
      '풀면 시설이 한 단계 올라요. 바로 다음 단계의 퀘스트만 지도에 떠요. 빨간 이름의 칸은 GM 에게만 보여요.',
      [
        ['n', '이름', 'text'],
        ['fac', '오르는 시설', 'sel', FAC],
        ['to', '몇 단계로', 'num', '1'],
        ['kind', '푸는 방법', 'sel', () => KIND_OPT],
        ['goal', '성공 몇 번', 'num', '4'],
        ['miss', '실패 몇 번', 'num', '3'],
        ['bond', '쌓이는 인연', 'sel', BOND],
        ['sp', '장소(시설이 없을 때)', 'sel', SPOT],
        ['open', '마을 크기', 'num', '0'],
        ['gain', '얻는 것', 'text', ''],
        ['d', '설명', 'area'],
        ['chk', '판정 (한 줄에 하나)', 'area', '운동 보통 들보를 들어 올린다'],
        ['cost', '실패했을 때의 대가', 'area'],
        ['@enc', '4판 제작기 조우 id', 'text', 'amz_05'],
        ['@t', '진행 글', 'area']
      ]
    ],
    [
      'res',
      '자원',
      'town',
      'res',
      '드는 것과 얻는 것은 여기 적은 이름으로 찾아요.',
      [
        ['n', '이름', 'text'],
        ['v', '지금', 'num'],
        ['day', '하루마다', 'num', '-2']
      ]
    ],
    [
      'gauge',
      '눈금',
      'town',
      'gauge',
      '마을 전체에 걸린 흐름. PL 에게도 보여요.',
      [
        ['n', '이름', 'text'],
        ['v', '지금', 'num'],
        ['max', '끝', 'num', '5'],
        ['day', '하루마다', 'num', '1'],
        ['d', '설명', 'area']
      ]
    ],
    [
      'fac',
      '시설',
      'town',
      'fac',
      '단계는 한 줄에 하나씩 효과만 적으면 돼요. 올리는 일은 「퀘스트」에 적어요. 「목재 3 → 효과」처럼 드는 것을 적으면 자재로 짓는 할 일이 생겨요.',
      [
        ['n', '이름', 'text'],
        ['sp', '장소', 'sel', SPOT],
        ['lv', '지금 단계', 'num', '0'],
        ['d', '설명', 'area'],
        ['open', '빈터가 열리는 마을 크기', 'num', '0'],
        ['art', '지도에 서는 그림', 'sel', () => T().ARTS],
        ['w', '그림 너비(지도의 %)', 'num', '16'],
        ['lvs', '단계', 'area', '긴 휴식 뒤 회복 기운 +1'],
        ['imgs', '내 그림으로 (바탕이 투명한 그림이 좋아요)', 'imgs']
      ]
    ],
    [
      'act',
      '할 일',
      'town',
      'act',
      '낮이나 밤 한 번에 한 사람이 하나를 골라요.',
      [
        ['n', '이름', 'text'],
        ['sp', '장소', 'sel', SPOT],
        ['ph', '때', 'sel', () => PH_OPT],
        ['chk', '판정', 'text', '자연 16'],
        ['gain', '얻는 것', 'text', '식량 2'],
        ['cost', '드는 것', 'text', '목재 1'],
        ['bond', '쌓이는 인연', 'sel', BOND],
        ['fac', '필요한 시설', 'sel', FAC],
        ['flv', '그 시설의 단계', 'num', '1'],
        ['d', '설명', 'area']
      ]
    ],
    [
      'bond',
      '인연',
      'town',
      'bond',
      '설명은 PL 에게 보여요. 쌓이면 벌어지는 일은 「다가올 일」에 적어 주세요.',
      [
        ['n', '이름', 'text'],
        ['sp', '있는 곳', 'sel', SPOT],
        ['v', '지금', 'num'],
        ['max', '끝', 'num', '5'],
        ['img', '그림 주소', 'text'],
        ['d', '설명', 'area']
      ]
    ],
    [
      'guest',
      '동행',
      'town',
      'guest',
      'PC 시트가 없는데 같이 움직이는 사람.',
      [
        ['n', '이름', 'text'],
        ['img', '그림 주소', 'text']
      ]
    ],
    [
      'ev',
      '다가올 일',
      'sec',
      'ev',
      'GM 에게만 보여요. 적은 조건이 모두 맞으면 지도에 느낌표가 떠요. 「일어났다」를 누르면 공개 글만 기록에 남아요.',
      [
        ['t', '제목', 'text'],
        ['sp', '장소', 'sel', SPOT],
        ['day', '며칠째부터', 'num'],
        ['ph', '때', 'sel', () => PH_OPT],
        ['bond', '인연', 'sel', BOND],
        ['bv', '인연이 이만큼', 'num', '3'],
        ['gauge', '눈금', 'sel', GAUGE],
        ['gv', '눈금이 이만큼', 'num', '3'],
        ['fac', '시설', 'sel', FAC],
        ['fl', '시설 단계', 'num', '1'],
        ['d', 'GM 글', 'area'],
        ['pub', '공개 글(기록에)', 'area'],
        ['done', '일어났다', 'chk']
      ]
    ]
  ];
  const holder = src => (src === 'sec' ? S.sec : S.town);

  /* 12-18 망령 「마을 고치기 UI 가 파멸적으로 불편」: 장소 하나만 골라 그 장소에 딸린 줄만 본다(S.sp). 새 줄은 그 장소로 채워 둔다.
     장소 칸이 없는 탭(자원 · 눈금 · 동행)은 장소를 골라도 다 보인다 */
  const hasSpot = F => F[5].some(f => f[0] === 'sp');
  function atSpot(F, x) {
    if (!S.sp || !hasSpot(F)) return true;
    if (x.sp === S.sp) return true;
    const f = F[0] === 'quest' && (S.town.fac || []).find(y => y.id === x.fac);
    return !!f && f.sp === S.sp;
  }
  function freshRow(F) {
    const x = { id: T().uid(F[0][0]), [F[0] === 'ev' ? 't' : 'n']: '' };
    if (!S.sp || !hasSpot(F)) return x;
    const f = (S.town.fac || []).find(y => y.sp === S.sp);
    if (F[0] === 'quest' && f) return Object.assign(x, { fac: f.id, to: (+f.lv || 0) + 1 });
    return Object.assign(x, { sp: S.sp });
  }
  /* 열쇠가 @ 로 시작하는 칸은 GM 만 볼 글 — sec.q[<줄 id>] 에 둔다 */
  const getField = (x, k) => (k[0] === '@' ? ((S.sec.q || {})[x.id] || {})[k.slice(1)] : x[k]);
  function setField(x, k, v) {
    if (k[0] !== '@') x[k] = v;
    else {
      S.sec.q = S.sec.q || {};
      (S.sec.q[x.id] = S.sec.q[x.id] || {})[k.slice(1)] = v;
    }
  }

  /* ----- 그리기 ----- */
  /* 시설 그림: 빈터(0)부터 단계마다 한 장. 올리지 않은 단계는 앞 단계 그림이나 기본 그림을 쓴다 */
  function imgsHtml(x, i, label) {
    const n = T().levels(x).length;
    const cell = lv => {
      const own = (x.imgs || [])[lv];
      const u = window.NT_MAP_STYLE.artUrl(S.town.map, T().artUrl(x, lv));
      return `<div class="te-img"><i ${u ? `style="background-image:url(${N().cssu(u)})"` : ''}></i><small>${lv ? lv + '단계' : '빈터'}</small><label class="btn xs ghost">올리기<input type="file" accept="image/*" hidden data-up="${i}|${lv}"></label>${own ? `<button type="button" class="btn xs ghost" data-noimg="${i}|${lv}">빼기</button>` : ''}</div>`;
    };
    return `<div class="lbl wide">${label}<div class="te-imgs">${Array.from({ length: n + 1 }, (_, lv) => cell(lv)).join('')}</div></div>`;
  }
  async function upload(el) {
    const [i, lv] = el.dataset.up.split('|').map(Number);
    const f = el.files[0];
    if (!f) return;
    const x = S.town.fac[i];
    try {
      const u = await N().upload(f, 'thumb', 'town_' + x.id);
      x.imgs = x.imgs || [];
      for (let k = 0; k < lv; k++) x.imgs[k] = x.imgs[k] || '';
      x.imgs[lv] = u;
      later();
      N().render();
    } catch (e) {
      N().toast('올리지 못했어요: ' + e.message);
    }
  }
  /* 12-18 망령 「여전히 가시성이 엉망」: 그 줄에 상관없는 칸은 숨긴다 — [탭.열쇠] = 보일 때. 이 칸들을 바꾸면 줄을 다시 그린다 */
  const WHEN = {
    'quest.sp': x => !x.fac,
    'quest.chk': x => x.kind !== 'enc',
    'quest.goal': x => x.kind !== 'enc',
    'quest.miss': x => x.kind !== 'enc',
    'quest.cost': x => x.kind !== 'enc',
    'quest.@enc': x => x.kind === 'enc',
    'act.flv': x => !!x.fac,
    'ev.bv': x => !!x.bond,
    'ev.gv': x => !!x.gauge,
    'ev.fl': x => !!x.fac
  };
  const REDRAW = { kind: 1, fac: 1, bond: 1, gauge: 1, n: 0 };
  const shown = (F, x, f) => !WHEN[F[0] + '.' + f[0]] || WHEN[F[0] + '.' + f[0]](x);
  /* 접힌 줄에서도 요점이 보이게 */
  const nameOf = (L, id) => ((L || []).find(y => y.id === id) || {}).n || '';
  const GIST = {
    quest: x => [nameOf(S.town.fac, x.fac) && `${nameOf(S.town.fac, x.fac)} → ${+x.to || 1}단계`, x.kind === 'enc' ? '조우' : '기술 도전'],
    fac: x => [`${+x.lv || 0}단계`, T().levels(x).length + '단계까지'],
    act: x => [['언제나', '낮', '밤'][x.ph === '' || x.ph == null ? 0 : +x.ph + 1], x.chk, x.gain && '+ ' + x.gain],
    bond: x => [`${+x.v || 0} / ${+x.max || 5}`],
    res: x => [`${+x.v || 0}`, x.day && `하루 ${x.day}`],
    gauge: x => [`${+x.v || 0} / ${+x.max || 5}`],
    ev: x => [x.day && `${x.day}일째부터`, x.done && '일어남']
  };
  /* 짧은 칸 먼저, 긴 글은 아래에 넓게 */
  const LONG = { area: 1, imgs: 1 };
  const ordered = F => F[5].filter(f => !LONG[f[2]]).concat(F[5].filter(f => LONG[f[2]]));
  function inputHtml(F, x, i, [k, label, type, extra]) {
    const got = getField(x, k);
    const v = got == null ? '' : got;
    if (k[0] === '@') label = `<em class="te-sec">${label}</em>`;
    const at = `data-t="${F[0]}" data-f="${k}" data-i="${i}"`;
    if (type === 'area')
      return `<label class="lbl wide">${label}<textarea rows="3" ${at} placeholder="${extra ? '예: ' + esc(extra) : ''}">${esc(v)}</textarea></label>`;
    if (type === 'sel')
      return `<label class="lbl">${label}<select ${at}>${extra()
        .map(([a, b]) => `<option value="${esc(a)}" ${String(v) === String(a) ? 'selected' : ''}>${esc(b)}</option>`)
        .join('')}</select></label>`;
    if (type === 'imgs') return imgsHtml(x, i, label);
    if (type === 'chk') return `<label class="chk"><input type="checkbox" ${at} ${v ? 'checked' : ''}> ${label}</label>`;
    return `<label class="lbl ${type}">${label}<input type="${type === 'num' ? 'number' : 'text'}" ${at} value="${esc(v)}" placeholder="${extra ? '예: ' + esc(extra) : ''}"></label>`;
  }
  function rowHtml(F, x, i) {
    const name = x.n || x.t || '이름 없음';
    const sp = !S.sp && x.sp && N().data('spots', x.sp);
    const gist = (GIST[F[0]] ? GIST[F[0]](x) : []).filter(Boolean).concat(sp ? [sp.name] : []);
    return `<details class="te-row" data-row="${esc(x.id)}" ${S.open[x.id] ? 'open' : ''}><summary><b>${esc(name)}</b><small>${esc(gist.join(' · '))}</small><span class="sp"></span>
   <button type="button" class="btn xs ghost" data-t="${F[0]}" data-mv="${i}" ${i ? '' : 'disabled'} title="위로">↑</button><button type="button" class="btn xs ghost danger" data-t="${F[0]}" data-rm="${i}" title="지우기">✕</button></summary><div class="te-grid">${ordered(
     F
   )
     .filter(f => shown(F, x, f))
     .map(f => inputHtml(F, x, i, f))
     .join('')}</div></details>`;
  }
  function baseHtml() {
    const t = S.town;
    const maps = N().list('maps');
    return `<div class="te-grid"><label class="lbl">마을 이름<input type="text" data-b="name" value="${esc(t.name || '')}"></label>
   <label class="lbl">지도<select data-b="map">${[['', '(없음)']]
     .concat(maps.map(m => [m.id, m.name || '지도']))
     .map(([a, b]) => `<option value="${esc(a)}" ${a === (t.map || '') ? 'selected' : ''}>${esc(b)}</option>`)
     .join('')}</select></label>
   <label class="lbl num">일행 레벨<input type="number" data-b="plv" min="1" max="30" value="${+t.plv || 1}"></label>
   <label class="lbl num">며칠째<input type="number" data-b="day" min="1" value="${+t.day || 1}"></label>
   <label class="lbl">때<select data-b="ph">${T()
     .PHASES.map((p, i) => `<option value="${i}" ${i === (t.ph || 0) ? 'selected' : ''}>${p}</option>`)
     .join('')}</select></label>
   <label class="lbl">공개 범위${N().visSelect(S.vis, 'teVis', { noPl: true })}</label>
   <label class="lbl wide">GM 메모 (GM 에게만)<textarea rows="8" data-memo>${esc(S.sec.t || '')}</textarea></label></div>
   <p class="small dim">장소를 더하거나 옮기고 이름 · 그림을 바꾸는 것은 「꾸미기」에서 해요.</p>
   <div class="row"><span class="sp"></span><button type="button" class="btn xs ghost danger" data-drop>마을 지우기</button></div>`;
  }
  const tabsHtml = () =>
    `<div class="seg te-tabs">${[['base', '기본']]
      .concat(FIELDS)
      .map(([k, n, src, list]) => {
        const c = list ? (holder(src)[list] || []).length : 0;
        return `<button type="button" data-tab="${k}" class="${S.tab === k ? 'on' : ''}">${n}${c ? ` <i>${c}</i>` : ''}</button>`;
      })
      .join('')}</div>`;
  function listHtml(F, add) {
    const L = holder(F[2])[F[3]] || [];
    const rows = L.map((x, i) => (atSpot(F, x) ? rowHtml(F, x, i) : '')).join('');
    return `${rows}<button type="button" class="btn xs" data-t="${F[0]}" data-add>+ ${esc(add || F[1])}</button>`;
  }
  /* 장소를 골랐을 때: 그 장소에 딸린 시설 · 퀘스트 · 할 일 · 인연 · 다가올 일을 한 칸에 */
  const SPOT_TABS = ['fac', 'quest', 'act', 'bond', 'ev'];
  function spotHtml() {
    const s = N().data('spots', S.sp) || {};
    return `<h3 class="te-spname">${esc(s.name || '장소')}</h3>${s.summary ? `<p class="small dim">${esc(s.summary)}</p>` : ''}${SPOT_TABS.map(k => {
      const F = FIELDS.find(x => x[0] === k);
      return `<section class="te-sec-box"><h4>${esc(F[1])}</h4>${listHtml(F)}</section>`;
    }).join(
      ''
    )}<p class="small dim">이름 · 설명 · 자리는 「꾸미기」에서 장소를 눌러 고쳐요. 마을 전체 것은 지도 빈 곳을 누르거나 아래 단추로.</p><button type="button" class="btn xs ghost" data-tspot="">마을 전체 보기</button>`;
  }
  function wholeHtml() {
    const F = FIELDS.find(x => x[0] === S.tab);
    return tabsHtml() + (F ? `<p class="small dim">${esc(F[4])}</p>${listHtml(F)}` : baseHtml());
  }

  /* ----- 고치기 (오른쪽 칸) -----
     12-18 망령 「마을 고치기는 진짜 파멸적」: 따로 뜨는 창을 걷고, 마을 화면 오른쪽 칸에서 바로 고친다. 적으면 잠시 뒤 저절로 저장.
     지도의 장소를 누르면 그 장소 것만, 아무것도 안 고르면 탭(기본 · 자원 · …)으로 마을 전체 */
  const isOn = () => !!S.on;
  function panelHtml(t, spot) {
    if (S.id !== t.id) load(t.id);
    S.sp = spot || '';
    return `<div class="te-panel" data-tep><div class="row tl-head"><h3>고치기</h3><span class="sp"></span><small class="dim te-state">${esc(S.state || '')}</small><button type="button" class="btn sm pri" data-tedit>끝내기</button></div>${S.sp ? spotHtml() : wholeHtml()}</div>`;
  }
  function load(id) {
    const d = N().doc('town', id);
    Object.assign(S, { id, town: N().clone(d.data), sec: N().clone(N().data('sec', 'town:' + id) || {}), vis: d.vis, open: {}, state: '' });
  }
  /* tab · row 를 주면 그 탭의 그 줄을 편 채로. o.sp = 그 장소 · o.add = 새 줄 하나를 더해 편 채로 */
  function open(id, tab, row, o = {}) {
    if (!N().doc('town', id) || !N().gm()) return;
    if (window.NT_TOWN_LAYOUT.isOn()) window.NT_TOWN_LAYOUT.click({ id }, 'off');
    load(id);
    S.on = true;
    S.tab = tab || 'base';
    S.sp = o.sp || '';
    if (row) S.open[row] = true;
    const F = o.add && FIELDS.find(x => x[0] === S.tab);
    if (F) {
      const x = freshRow(F);
      (holder(F[2])[F[3]] = holder(F[2])[F[3]] || []).push(x);
      S.open[x.id] = true;
      later();
    }
    T().showSpot(S.sp);
    N().render();
  }
  async function close() {
    await flush();
    S.on = false;
    N().render();
  }
  const toggle = id => (S.on ? close() : open(id));

  /* ----- 저장: 적고 0.8초 쉬면 ----- */
  function later() {
    clearTimeout(S.timer);
    S.state = '저장 기다리는 중…';
    S.timer = setTimeout(flush, 800);
  }
  async function flush() {
    if (!S.timer) return;
    clearTimeout(S.timer);
    S.timer = 0;
    const { id, town, sec, vis } = S;
    const ok = await N().put('town', id, N().clone(town), vis);
    if (ok && ((sec.ev || []).length || sec.t || sec.q)) await N().put('sec', 'town:' + id, N().clone(sec), 'gm');
    S.state = ok ? '저장했어요' : '저장 못 했어요';
    const el = $('.te-state');
    if (el) el.textContent = S.state;
    const bad = unknownNames(town);
    if (bad.length) N().toast(`자원 목록에 없는 이름이 있어요: ${bad.join(', ')} — 그 값은 셈에서 빠져요`);
  }
  const typing = () => {
    const a = document.activeElement;
    return isOn() && a && a.closest && a.closest('[data-tep]') && /INPUT|TEXTAREA|SELECT/.test(a.tagName);
  };

  /* ----- 적은 것 받기 ----- */
  const NUMS = { num: true };
  const fieldsOf = el => FIELDS.find(x => x[0] === (el.dataset.t || S.tab));
  function onInput(e) {
    const el = e.target;
    if (!el.closest('[data-tep]') || el.dataset.up) return;
    if (el.matches('[data-memo]')) S.sec.t = el.value;
    else if (el.id === 'teVis') S.vis = el.value;
    else if (el.dataset.b) S.town[el.dataset.b] = ['day', 'ph', 'plv'].includes(el.dataset.b) ? +el.value : el.value;
    else if (el.dataset.f) {
      const F = fieldsOf(el);
      const f = F[5].find(x => x[0] === el.dataset.f);
      const x = holder(F[2])[F[3]][+el.dataset.i];
      setField(x, f[0], f[2] === 'chk' ? el.checked : NUMS[f[2]] && el.value !== '' ? +el.value : el.value);
      if (e.type === 'change' && REDRAW[f[0]]) redrawRow(el, F, +el.dataset.i);
      else if (f[0] === 'n' || f[0] === 't') el.closest('details').querySelector('summary b').textContent = el.value || '이름 없음';
    } else return;
    later();
  }
  function redrawRow(el, F, i) {
    const row = el.closest('details');
    const x = holder(F[2])[F[3]][i];
    const box = document.createElement('div');
    box.innerHTML = rowHtml(F, x, i);
    row.replaceWith(box.firstElementChild);
  }
  function onClick(e) {
    const b = e.target.closest('[data-tep] button');
    if (!b) return false;
    const F = fieldsOf(b);
    const L = F && (holder(F[2])[F[3]] = holder(F[2])[F[3]] || []);
    if (b.dataset.tab) S.tab = b.dataset.tab;
    else if (b.hasAttribute('data-add')) {
      const x = freshRow(F);
      L.push(x);
      S.open[x.id] = true;
    } else if (b.dataset.rm) {
      e.preventDefault();
      e.stopPropagation();
      removeRow(L, +b.dataset.rm);
      return true;
    } else if (b.dataset.mv) L.splice(+b.dataset.mv - 1, 0, L.splice(+b.dataset.mv, 1)[0]);
    else if (b.dataset.noimg) {
      const [i, lv] = b.dataset.noimg.split('|').map(Number);
      L[i].imgs[lv] = '';
    } else if (b.hasAttribute('data-drop')) {
      drop();
      return true;
    } else return false;
    e.preventDefault();
    e.stopPropagation();
    if (!b.dataset.tab) later();
    N().render();
    return true;
  }
  async function removeRow(L, i) {
    const x = L[i];
    if ((x.n || x.t) && !(await N().confirmBox(`「${x.n || x.t}」을(를) 지울까요?`, '지우기'))) return;
    L.splice(L.indexOf(x), 1);
    later();
    N().render();
  }
  /* 자원 이름을 잘못 적으면 조용히 빠지므로 저장할 때 알려 준다 */
  function unknownNames(t) {
    const texts = (t.act || [])
      .flatMap(a => [a.gain, a.cost])
      .concat(
        (t.fac || []).flatMap(f =>
          T()
            .levels(f)
            .map(l => l.cost)
        ),
        (t.quest || []).map(q => q.gain)
      );
    return [
      ...new Set(
        texts
          .flatMap(x => T().amounts(t, x))
          .filter(a => !a.r)
          .map(a => a.name)
      )
    ];
  }
  async function drop() {
    const { id, town } = S;
    if (!(await N().confirmBox(`「${town.name || '마을'}」을(를) 지울까요? 지도와 장소는 그대로 남아요.`, '지우기'))) return;
    clearTimeout(S.timer);
    S.timer = 0;
    S.on = false;
    if (N().doc('sec', 'town:' + id)) await N().del('sec', 'town:' + id);
    await N().del('town', id);
    N().toastUndo('마을을 지웠어요');
  }
  function bind(el) {
    if (el._teBound) return;
    el._teBound = 1;
    el.addEventListener('input', onInput);
    el.addEventListener('change', e => (e.target.dataset.up ? upload(e.target) : onInput(e)));
    el.addEventListener('click', e => onClick(e), true);
    el.addEventListener('focusout', () => setTimeout(() => !typing() && S.dirtyView && ((S.dirtyView = 0), N().render()), 0));
    el.addEventListener(
      'toggle',
      e => {
        if (e.target.dataset && e.target.dataset.row) S.open[e.target.dataset.row] = e.target.open;
      },
      true
    );
  }
  window.NT_TOWN_EDIT = { open, close, toggle, isOn, panelHtml, bind, typing, skipped: () => (S.dirtyView = 1) };
})();
