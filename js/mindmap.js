/* ---------- 마인드맵 관계도 ----------
   12-29 슬라임 「핀이랑 선이 너무 지저분… 전용 모드를 따로 만들어서 인원을 클릭하면 그 사람한테만 주변으로 뻗어가게」:
   고르기 전에는 핀 · 실 없이 세력별 얼굴만, 고르면 그 사람을 가운데 두고 이어진 사람만 둘레로 뻗는다. 둘레 사람을 누르면 그 사람이 가운데로 온다.
   NT_MIND.mount(el, opt)
     opt.nodes [{id, name, img, group, x, y, gmOnly}] · opt.edges [{id, a, b, kind, label, gmOnly}] — 코르크보드(NT_BOARD)와 같은 꼴
     opt.sel 고른 사람 · opt.trail 지나온 사람들 · opt.dossier(id, ctx) · opt.empty 고르기 전 서류철 글 · opt.onPick(id) */
'use strict';
window.NT_MIND = (() => {
  const { esc } = window.NT;
  /* 관계 종류마다 색 · 이름 — 둘레에 놓는 순서도 이 순서 */
  const KINDS = {
    love: { name: '애정 · 유대', color: '#ff7fa3' },
    ally: { name: '우호 · 협력', color: '#3ddc84' },
    tie: { name: '보통', color: '#b9bec7' },
    doubt: { name: '적대 · 긴장', color: '#ff4d5e' },
    secret: { name: '비밀 · 의혹', color: '#c58bff' }
  };
  const KIND_ORDER = Object.keys(KINDS);
  const GAP = 14;
  const NARROW = 560;

  const faceHtml = n =>
    n.img
      ? `<span class="mm-face" style="background-image:url('${esc(String(n.img).replace(/'/g, '%27'))}')"></span>`
      : `<span class="mm-face none">${esc([...String(n.name || '?')][0])}</span>`;

  /* 고르기 전: 세력마다 한 칸. 사람 많은 세력부터, 칸 안은 보드에 놓인 차례(위 → 아래 · 왼 → 오른) */
  function rosterHtml(nodes) {
    const groups = new Map();
    for (const n of nodes) {
      const key = n.group || '기타';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(n);
    }
    const byBoard = (a, b) => Math.round((a.y - b.y) / 120) || a.x - b.x;
    return [...groups]
      .sort((a, b) => b[1].length - a[1].length)
      .map(
        ([name, list]) =>
          `<section class="mm-group"><h3>${esc(name)} <small>${list.length}</small></h3><div class="mm-roster">${list
            .sort(byBoard)
            .map(
              n => `<button type="button" class="mm-pick" data-mm="${esc(n.id)}">${faceHtml(n)}<b>${esc(n.name)}${n.gmOnly ? ' 🔒' : ''}</b></button>`
            )
            .join('')}</div></section>`
      )
      .join('');
  }

  /* 가운데 사람과 이어진 사람들. 같은 두 사람 사이의 실 여럿은 한 사람으로 묶는다 */
  function neighborsOf(id, edges, byId) {
    const found = new Map();
    for (const e of edges) {
      if (e.a === e.b || (e.a !== id && e.b !== id)) continue;
      const node = byId[e.a === id ? e.b : e.a];
      if (!node) continue;
      if (!found.has(node.id)) found.set(node.id, { node, kind: e.kind, labels: [], gmOnly: true });
      const item = found.get(node.id);
      if (e.label) item.labels.push(e.label);
      if (!e.gmOnly) item.gmOnly = false;
    }
    const order = item => KIND_ORDER.indexOf(item.kind);
    return [...found.values()].sort((a, b) => order(a) - order(b) || a.node.name.localeCompare(b.node.name, 'ko'));
  }

  /* 타원 둘레를 같은 길이로 나눈 n 자리 (맨 위에서 시계 방향) */
  function ellipseSpots(n, rx, ry) {
    const STEPS = 720;
    const at = i => {
      const angle = (i / STEPS) * Math.PI * 2 - Math.PI / 2;
      return { x: Math.cos(angle) * rx, y: Math.sin(angle) * ry };
    };
    const walked = [0];
    for (let i = 1; i <= STEPS; i++) {
      const p = at(i - 1),
        q = at(i);
      walked.push(walked[i - 1] + Math.hypot(q.x - p.x, q.y - p.y));
    }
    const spots = [];
    let i = 0;
    for (let k = 0; k < n; k++) {
      while (walked[i] < (walked[STEPS] * k) / n) i++;
      spots.push(at(i));
    }
    return spots;
  }

  /* 좁은 화면: 가운데 사람의 오른쪽 · 왼쪽 두 줄로 세운다 */
  function sideSpots(width, sizes) {
    const half = Math.ceil(sizes.length / 2);
    const column = (list, side) => {
      const total = list.reduce((sum, s) => sum + s.h + GAP, -GAP);
      let y = -total / 2;
      return list.map(s => {
        const spot = { x: side * (width / 2 - s.w / 2 - 2), y: y + s.h / 2 };
        y += s.h + GAP;
        return spot;
      });
    };
    return [...column(sizes.slice(0, half), 1), ...column(sizes.slice(half), -1)];
  }

  /* 카드 크기를 재서 서로 · 가운데와 안 겹칠 때까지 타원을 세로로 늘린다 */
  function placeAround(width, center, sizes) {
    if (width < NARROW) return sideSpots(width, sizes);
    const widest = Math.max(...sizes.map(s => s.w));
    const rx = Math.max(60, Math.min(width / 2 - widest / 2 - 6, 580));
    const hit = (p, s, q, t) => Math.abs(p.x - q.x) < (s.w + t.w) / 2 + GAP && Math.abs(p.y - q.y) < (s.h + t.h) / 2 + GAP;
    const clash = spots =>
      spots.some((p, i) => hit(p, sizes[i], { x: 0, y: 0 }, center) || spots.some((q, k) => k > i && hit(p, sizes[i], q, sizes[k])));
    let ry = 190,
      spots = ellipseSpots(sizes.length, rx, ry);
    while (clash(spots) && ry < 2400) {
      ry += 20;
      spots = ellipseSpots(sizes.length, rx, ry);
    }
    return spots;
  }

  const branchHtml = (item, i) =>
    `<button type="button" class="mm-node" data-mm="${esc(item.node.id)}" style="--mk:${KINDS[item.kind].color};--mi:${i}">${faceHtml(item.node)}<b>${esc(item.node.name)}${item.gmOnly ? ' 🔒' : ''}</b>${item.labels.length ? `<span>${esc(item.labels.join(' / '))}</span>` : ''}</button>`;

  function legendHtml(items) {
    const used = KIND_ORDER.filter(k => items.some(x => x.kind === k));
    return `<div class="mm-legend">${used.map(k => `<span><i style="background:${KINDS[k].color}"></i>${KINDS[k].name}</span>`).join('')}</div>`;
  }

  function mapHtml(node, items, trail, byId) {
    const back = trail.length && byId[trail[trail.length - 1]];
    return `<div class="mm-top"><button type="button" class="cb-btn" data-mm="">▦ 전체 인물</button>${back ? `<button type="button" class="cb-btn" data-mmback>← ${esc(back.name)}</button>` : ''}<span class="cb-sp"></span>${legendHtml(items)}</div>
   <div class="mm-map"><svg class="mm-lines" aria-hidden="true"></svg>
    <div class="mm-node mm-center">${faceHtml(node)}<b>${esc(node.name)}${node.gmOnly ? ' 🔒' : ''}</b></div>${items.map(branchHtml).join('')}</div>${items.length ? '' : '<p class="mm-none">아직 이어진 관계가 없어요.</p>'}`;
  }

  /* 잰 크기로 자리를 잡고 가지를 긋는다 */
  function layoutMap(stage, items) {
    const map = stage.querySelector('.mm-map');
    if (!map || !map.clientWidth) return;
    const center = map.querySelector('.mm-center'),
      cards = [...map.querySelectorAll('.mm-node:not(.mm-center)')];
    const sizeOf = el => ({ w: el.offsetWidth, h: el.offsetHeight });
    const sizes = cards.map(sizeOf);
    const spots = cards.length ? placeAround(map.clientWidth, sizeOf(center), sizes) : [];
    const reach = Math.max(center.offsetHeight / 2, ...spots.map((p, i) => Math.abs(p.y) + sizes[i].h / 2)) + 12;
    const cx = map.clientWidth / 2;
    map.style.height = reach * 2 + 'px';
    center.style.left = cx + 'px';
    center.style.top = reach + 'px';
    cards.forEach((card, i) => {
      card.style.left = cx + spots[i].x + 'px';
      card.style.top = reach + spots[i].y + 'px';
      card.style.setProperty('--dx', -spots[i].x + 'px');
      card.style.setProperty('--dy', -spots[i].y + 'px');
    });
    map.querySelector('.mm-lines').innerHTML = spots
      .map((p, i) => {
        const bend = `${cx + p.x * 0.5 - p.y * 0.08} ${reach + p.y * 0.5 + p.x * 0.08}`;
        return `<path class="${items[i].gmOnly ? 'gm' : ''}" stroke="${KINDS[items[i].kind].color}" d="M${cx} ${reach} Q${bend} ${cx + p.x} ${reach + p.y}"/>`;
      })
      .join('');
  }

  function mount(el, opt) {
    const byId = Object.fromEntries(opt.nodes.map(n => [n.id, n]));
    const node = byId[opt.sel];
    const trail = (opt.trail || []).filter(id => byId[id]);
    const items = node ? neighborsOf(node.id, opt.edges, byId) : [];
    el.innerHTML = `<div class="cb-wrap mm-wrap"><div class="mm-stage">${node ? mapHtml(node, items, trail, byId) : rosterHtml(opt.nodes)}</div><aside class="cb-dossier" data-tab="${node ? 'CASE FILE · ' + esc(node.group || '') : 'CASE FILE'}">${node ? opt.dossier(node.id, { edges: opt.edges.filter(e => e.a === node.id || e.b === node.id), byId }) : opt.empty}</aside></div>`;
    el.onclick = ev => {
      if (ev.target.closest('[data-mmback]')) return opt.onPick(trail[trail.length - 1], true);
      const pick = ev.target.closest('[data-mm],[data-go]');
      if (pick) opt.onPick(pick.dataset.mm != null ? pick.dataset.mm : pick.dataset.go);
    };
    if (!node) return;
    const stage = el.querySelector('.mm-stage');
    layoutMap(stage, items);
    let lastWidth = stage.clientWidth;
    const watch = new ResizeObserver(() => {
      if (!stage.isConnected) return watch.disconnect();
      if (Math.abs(stage.clientWidth - lastWidth) < 4) return;
      lastWidth = stage.clientWidth;
      layoutMap(stage, items);
    });
    watch.observe(stage);
  }
  return { mount };
})();
