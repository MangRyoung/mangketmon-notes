/* 사냥 룰 가이드(guide/hunt.html)의 움직이는 그림 — 12-30 망령 「하우스 룰이니 시각적인 자료를 포함해서 알기 쉬운 룰 가이드가 있어야겠다」
   아이콘과 구역 색은 4판 제작기 js/wild_icon.js 한 벌을 그대로 쓴다(맵툴 사냥 판과 같은 그림). 구역 셈은 맵툴 Lib:Wild wild_zone 과 같은 규칙: 정면 ±45도 머리, 딱 대각선은 측면. */
(function () {
  const $ = s => document.querySelector(s);
  const ICONS = window.D4EWildIcon ? D4EWildIcon.all() : {};
  const COLOR = { f: '#e0553a', s: '#c9b07a', r: '#56a0e2' };
  const ZONE = { f: '머리', s: '측면', r: '후면' };
  /* 맵툴 Lib:Wild 의 조건 표 tr_ko 와 같은 글 */
  const CONDS = [
    ['ts_f', '머리 구역에서 턴을 마침'],
    ['ts_s', '측면 구역에서 턴을 마침'],
    ['ts_r', '후면 구역에서 턴을 마침'],
    ['hit_m', '근접 공격으로 맞힘'],
    ['hit_r', '원거리 · 범위 공격으로 맞힘'],
    ['twice', '같은 사람이 두 번 연속 맞힘'],
    ['leave', '몬스터 옆에 있다가 떠남'],
    ['heal', '누가 치유를 받음'],
    ['brk', '부위가 깨짐'],
    ['aggro', '어그로가 바뀜'],
    ['round', '몬스터의 턴이 시작됨']
  ];
  const REACH = 0.92; /* 발밑 고리의 바깥 반지름 (그림 절반을 1 로) */
  const HUNTERS = [
    { id: 'shield', name: '방패꾼', x: 0, y: 0.62 },
    { id: 'blade', name: '쌍검꾼', x: 0.2, y: -0.62 },
    { id: 'bow', name: '활잡이', x: -0.68, y: -0.1 }
  ];
  let aggro = HUNTERS[0];

  const svgIcon = (key, size) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${ICONS[key] || ''}</svg>`;

  function fillIcons() {
    document.querySelectorAll('i[data-ic]').forEach(el => {
      const size = el.closest('.five') ? 34 : el.closest('.rcard') ? 38 : 22;
      el.innerHTML = svgIcon(el.dataset.ic, size);
    });
    $('#conds').innerHTML = CONDS.map(([k, t]) => `<li>${svgIcon(k, 26)}${t}</li>`).join('');
  }

  /* ── 방향 고리 ── */
  function wedge(mid, zone) {
    const at = (deg, r) => [Math.cos((deg * Math.PI) / 180) * r, Math.sin((deg * Math.PI) / 180) * r].map(n => n.toFixed(2)).join(' ');
    const r = REACH * 100;
    return (
      `<path d="M0 0L${at(mid - 45, r)}A${r} ${r} 0 0 1 ${at(mid + 45, r)}Z" fill="${COLOR[zone]}" fill-opacity=".2"/>` +
      `<path d="M${at(mid - 44, r)}A${r} ${r} 0 0 1 ${at(mid + 44, r)}" fill="none" stroke="${COLOR[zone]}" stroke-width="3.4"/>`
    );
  }
  function drawRing() {
    /* 0도 = 몬스터가 보는 쪽 */
    $('#ringTurn').innerHTML = wedge(0, 'f') + wedge(90, 's') + wedge(180, 'r') + wedge(270, 's') + `<path d="M84 0L75 -6V6Z" fill="${COLOR.f}"/>`;
  }
  const angleOf = h => (Math.atan2(h.y, h.x) * 180) / Math.PI;
  function zoneOf(h) {
    const off = Math.abs(((angleOf(h) - angleOf(aggro) + 540) % 360) - 180);
    if (off < 44.9) return 'f';
    return off > 135.1 ? 'r' : 's';
  }
  let turn = 0;
  function turnRing() {
    const to = angleOf(aggro);
    turn += ((to - turn + 540) % 360) - 180; /* 가까운 쪽으로 돈다 */
    $('#ringTurn').style.transform = `rotate(${turn}deg)`;
  }
  function ringText() {
    const back = HUNTERS.filter(h => zoneOf(h) === 'r' && Math.hypot(h.x, h.y) <= REACH);
    const names = back.map(h => h.name).join(' · ');
    return `어그로: ${aggro.name}. ` + (back.length ? `${names}에게 전투 우위 +2` : '후면에 선 사람이 없어요.');
  }
  function paintRing() {
    turnRing();
    HUNTERS.forEach(h => {
      const z = zoneOf(h);
      h.el.style.left = 50 + h.x * 50 + '%';
      h.el.style.top = 50 + h.y * 50 + '%';
      h.el.dataset.z = z;
      h.el.classList.toggle('ag', h === aggro);
      h.el.querySelector('span').textContent = h === aggro ? '어그로 · 머리' : ZONE[z];
    });
    $('#ringSay').textContent = ringText();
  }
  /* 몬스터 토큰 안으로도, 그림 밖으로도 못 나가게 */
  function clampSpot(x, y) {
    const d = Math.hypot(x, y) || 1;
    const to = Math.min(0.9, Math.max(0.56, d));
    return [(x / d) * to, (y / d) * to];
  }
  function bindHunter(h) {
    let moved = false;
    let from = null;
    h.el.addEventListener('pointerdown', e => {
      from = [e.clientX, e.clientY];
      moved = false;
      h.el.setPointerCapture(e.pointerId);
    });
    h.el.addEventListener('pointermove', e => {
      if (!from || (!moved && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 6)) return;
      moved = true;
      const b = $('#ring').getBoundingClientRect();
      [h.x, h.y] = clampSpot(((e.clientX - b.left) / b.width) * 2 - 1, ((e.clientY - b.top) / b.height) * 2 - 1);
      paintRing();
    });
    ['pointerup', 'pointercancel'].forEach(n => h.el.addEventListener(n, () => (from = null)));
    h.el.addEventListener('click', () => {
      if (moved) return;
      aggro = h;
      paintRing();
    });
  }
  function startRing() {
    drawRing();
    HUNTERS.forEach(h => {
      h.el = document.createElement('button');
      h.el.type = 'button';
      h.el.className = 'hunter';
      h.el.setAttribute('aria-label', `${h.name}에게 어그로 주기`);
      h.el.innerHTML = `<img src="img/hunt_${h.id}.webp?v=1" alt="" draggable="false"><span></span>`;
      $('#ring').append(h.el);
      bindHunter(h);
    });
    paintRing();
  }

  /* ── 시프트로는 못 피한다 ── */
  function shiftFigure() {
    const row = (x0, to, ok, text) => {
      const cells = [0, 1, 2, 3]
        .map(
          i =>
            `<rect x="${x0 + i * 34}" y="8" width="32" height="32" rx="3" fill="${i < 2 ? '#56a0e2' : '#3a4534'}" fill-opacity="${i < 2 ? 0.45 : 1}"/>`
        )
        .join('');
      const x = i => x0 + i * 34 + 16;
      const c = ok ? '#a9d6a1' : '#ff9478';
      return (
        cells +
        `<circle cx="${x(0)}" cy="24" r="9" fill="none" stroke="#eee9da" stroke-width="2" stroke-dasharray="3 3"/>` +
        `<path d="M${x(0) + 10} 24H${x(to) - 13}" stroke="${c}" stroke-width="2.5"/><circle cx="${x(to)}" cy="24" r="10" fill="${c}"/>` +
        `<text x="${x0 + 67}" y="62" text-anchor="middle" fill="#eee9da" font-size="13" font-weight="700">${text[0]}</text>` +
        `<text x="${x0 + 67}" y="81" text-anchor="middle" fill="${c}" font-size="13">${text[1]}</text>`
      );
    };
    $('#shiftFig').innerHTML = row(4, 1, false, ['한 칸 시프트', '카드가 나감']) + row(188, 3, true, ['고리 밖까지 이동', '피했음']);
  }

  /* ── 분노 눈금 ── */
  const RAGE_MAX = 4;
  let rage = 0;
  function paintRage(text) {
    const boom = rage >= RAGE_MAX;
    $('#flames').innerHTML = Array.from({ length: RAGE_MAX }, (_, i) => `<i class="${i < rage ? 'on' : ''}">${svgIcon('rage', 46)}</i>`).join('');
    $('#flames').setAttribute('aria-label', `분노 ${RAGE_MAX}칸 중 ${rage}칸`);
    $('.rageFig').classList.toggle('boom', boom);
    if (text) $('#rageSay').textContent = boom ? '다 찼어요. 분노가 터지고 0으로 돌아가요!' : text;
  }
  function startRage() {
    document.querySelectorAll('[data-rage]').forEach(b =>
      b.addEventListener('click', () => {
        const step = +b.dataset.rage;
        if (rage >= RAGE_MAX) rage = 0;
        const text = step < 0 && rage === 0 ? '내릴 분노가 없어요.' : b.dataset.t;
        rage = Math.max(0, rage + step);
        paintRage(text);
      })
    );
    paintRage();
  }

  /* ── 차례: 지금 보는 곳 ── */
  function startToc() {
    const links = [...document.querySelectorAll('.toc a')];
    const spots = links.map(a => $(a.getAttribute('href')));
    const mark = () => {
      let now = -1;
      spots.forEach((s, i) => {
        if (s.getBoundingClientRect().top < 140) now = i;
      });
      links.forEach((a, i) => {
        if (a.classList.toggle('on', i === now)) a.parentElement.scrollLeft = a.offsetLeft - 60;
      });
    };
    addEventListener('scroll', mark, { passive: true });
    mark();
  }

  fillIcons();
  startRing();
  shiftFigure();
  startRage();
  startToc();
})();
