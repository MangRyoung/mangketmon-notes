/* ---------- 지도 풍 ----------
   01-02 망령 「명조풍만 넣기」: 지도마다 지도 설정에서 그리는 풍을 고른다(maps.style). 고르지 않은 지도는 예전 그대로다.
     · 바뀌는 것: 핀(마름모 + 어두운 이름표) · 마을 팻말 · 건물과 장식 그림 · 길 색 · 안개 색. 바탕 그림은 따로 올린다
     · 건물 그림은 img/town/<풍>/ 에 보통 그림과 같은 이름으로 모두 있어야 한다 — img/town 에 그림을 더하면 여기도 더한다
   핀 그림은 장소 이름으로 저절로 고르고(GLYPHS 의 차례대로 먼저 맞는 것), 장소 고치기에서 바꿀 수 있다(spots.ic) */
'use strict';
(() => {
  const N = () => window.NT;
  const { esc } = window.NT;
  /* road 길: 아래부터 [너비, 색, 불투명도] · gap 건물 앞에서 멈추는 거리(지도 너비에 대한 비율) · foot 건물 그림에서 발밑까지(건물 너비에 대한 비율)
     fog 안개: [어두운 쪽, 밝은 쪽] · drop 장소에 놓인 큰 장식 밑으로 팻말을 내리는 거리(장식 너비에 대한 비율) */
  const LOOKS = {
    '': {
      n: '기본',
      /* 12-18 망령 「조우에 넣어둔 맵이랑 톤을 맞춰」: 흙길 — 먹선 테두리 · 밟힌 흙 · 가운데 밝게 */
      road: [
        [38, '#2a1f10', 0.6],
        [32, '#8f6f42', 1],
        [16, '#b08c58', 0.75]
      ],
      gap: 0.028,
      foot: 0,
      drop: {},
      fog: [
        [112, 132, 130],
        [222, 231, 226]
      ]
    },
    wuwa: {
      n: '명조풍',
      road: [
        [36, '#10191a', 0.85],
        [28, '#8b8468', 1],
        [15, '#c9bf9a', 0.7]
      ],
      gap: 0.012,
      foot: 0.22,
      drop: { chief: 0.37, fire: 0.2, camp: 0.2 },
      fog: [
        [26, 42, 48],
        [96, 122, 126]
      ]
    }
  };
  /* [열쇠, 고를 때의 이름, 장소 이름에서 찾을 말, 그림(가운데가 0,0 · 반지름 12)] */
  const GLYPHS = [
    [
      'bar',
      '차단기',
      /차단|검문/,
      '<path d="M-9 10V-6H-5V10Z" fill="currentColor"/><path d="M-5 -5H11V0H-5Z" fill="currentColor"/><path d="M0 -5L-2 0M5 -5L3 0M10 -5L8 0" stroke="#0c1518" stroke-width="1.6"/>'
    ],
    [
      'ruin',
      '폐허',
      /건물|폐허|유적/,
      '<path d="M-10 10V-8L-5 -5L-2 -10L2 -6L6 -9L10 -3V10Z" fill="currentColor"/><path d="M-6 -2H-3V1H-6ZM1 -2H4V1H1ZM-2 10V5H2V10Z" fill="#0c1518"/>'
    ],
    [
      'logs',
      '통나무',
      /쓰러진|통나무/,
      '<g transform="rotate(-18)"><rect x="-10" y="-7" width="20" height="6" rx="3" fill="currentColor"/><rect x="-10" y="1" width="20" height="6" rx="3" fill="currentColor"/><circle cx="-7" cy="-4" r="1.5" fill="#0c1518"/><circle cx="-7" cy="4" r="1.5" fill="#0c1518"/></g>'
    ],
    [
      'floatlog',
      '떠 있는 나무',
      /하늘|떠 있는/,
      '<rect x="-11" y="-7" width="22" height="8" rx="4" fill="currentColor"/><circle cx="7" cy="-3" r="2" fill="#0c1518"/><path d="M-7 4q3 3 6 0M2 5q3 3 6 0M-3 9q3 2 6 0" stroke="currentColor" stroke-width="1.6" fill="none"/>'
    ],
    [
      'ring',
      '버섯 고리',
      /고리/,
      '<path d="M-2.8 -8a2.8 2.8 0 0 1 5.6 0ZM-0.9 -8h1.8v2.6h-1.8Z" fill="currentColor"/><path d="M3.5 -5a2.8 2.8 0 0 1 5.6 0ZM5.4 -5h1.8v2.6h-1.8Z" fill="currentColor"/><path d="M5 1.8a2.8 2.8 0 0 1 5.6 0ZM6.9 1.8h1.8v2.6h-1.8Z" fill="currentColor"/><path d="M0.7 7.2a2.8 2.8 0 0 1 5.6 0ZM2.6 7.2h1.8v2.6h-1.8Z" fill="currentColor"/><path d="M-6.3 7.2a2.8 2.8 0 0 1 5.6 0ZM-4.4 7.2h1.8v2.6h-1.8Z" fill="currentColor"/><path d="M-10.6 1.8a2.8 2.8 0 0 1 5.6 0ZM-8.7 1.8h1.8v2.6h-1.8Z" fill="currentColor"/><path d="M-9.1 -5a2.8 2.8 0 0 1 5.6 0ZM-7.2 -5h1.8v2.6h-1.8Z" fill="currentColor"/>'
    ],
    [
      'spore',
      '포자',
      /포자/,
      '<path d="M-9 1C-9 -5 -5 -8 -1 -8S7 -5 7 1Z" fill="currentColor"/><path d="M-3 2H1V9H-3Z" fill="currentColor"/><circle cx="8" cy="-7" r="1.8" fill="currentColor"/><circle cx="10" cy="-1" r="1.2" fill="currentColor"/><circle cx="4" cy="-10.5" r="1.2" fill="currentColor"/><circle cx="-3.5" cy="-3" r="1.5" fill="#0c1518"/><circle cx="2" cy="-4" r="1.3" fill="#0c1518"/>'
    ],
    [
      'shroom',
      '버섯',
      /버섯|갓$/,
      '<path d="M-10 0C-10 -7 -5 -10 0 -10S10 -7 10 0Z" fill="currentColor"/><path d="M-5 1.5H5V9H-5Z" fill="currentColor"/><path d="M-1.8 9V5a1.8 1.8 0 0 1 3.6 0V9Z" fill="#0c1518"/><circle cx="-4" cy="-4" r="1.7" fill="#0c1518"/><circle cx="3" cy="-6" r="1.5" fill="#0c1518"/><circle cx="5.5" cy="-2.2" r="1.2" fill="#0c1518"/>'
    ],
    [
      'web',
      '거미줄',
      /^거미|거미줄/,
      '<g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M0 -11V11M-9.5 -5.5L9.5 5.5M9.5 -5.5L-9.5 5.5"/><path d="M0 -8L7 -4V4L0 8L-7 4V-4Z"/><path d="M0 -4L3.5 -2V2L0 4L-3.5 2V-2Z"/></g>'
    ],
    [
      'flower',
      '꽃',
      /꽃/,
      '<circle cx="0" cy="-5.4" r="4.2" fill="currentColor"/><circle cx="5.1" cy="-1.7" r="4.2" fill="currentColor"/><circle cx="3.2" cy="4.4" r="4.2" fill="currentColor"/><circle cx="-3.2" cy="4.4" r="4.2" fill="currentColor"/><circle cx="-5.1" cy="-1.7" r="4.2" fill="currentColor"/><circle r="2.8" fill="#0c1518"/>'
    ],
    [
      'tent',
      '천막',
      /캠프|야영|천막/,
      '<path d="M0 -9L11 8H-11Z" fill="currentColor"/><path d="M0 -2L4 8H-4Z" fill="#0c1518"/><path d="M0 -9L2 -12M0 -9L-2 -12" stroke="currentColor" stroke-width="1.6"/>'
    ],
    [
      'dam',
      '둑',
      /물길|둑$|댐/,
      '<path d="M-11 -8H-7V3H-11ZM7 -8H11V3H7ZM-6 -6H6V-3.4H-6ZM-6 -2H6V.6H-6Z" fill="currentColor"/><path d="M-10 7q2.5 -3 5 0t5 0t5 0t5 0" fill="none" stroke="currentColor" stroke-width="1.8"/>'
    ],
    [
      'gem',
      '수정',
      /수정|광맥|광산/,
      '<path d="M0 -11L5 -4V7L0 10L-5 7V-4Z" fill="currentColor"/><path d="M0 -11V10M-5 -4L0 -1L5 -4" stroke="#0c1518" stroke-width="1.1" fill="none"/><path d="M7 0L10 3V8L7 9ZM-7 0L-10 3V8L-7 9Z" fill="currentColor"/>'
    ],
    [
      'star',
      '지휘소',
      /지휘|본부/,
      '<path d="M-9 9V-3L0 -10L9 -3V9Z" fill="currentColor"/><path d="M0 -4.5L1.5 -1.2L5 -.8L2.4 1.5L3.1 5L0 3.2L-3.1 5L-2.4 1.5L-5 -.8L-1.5 -1.2Z" fill="#0c1518"/>'
    ],
    [
      'bunker',
      '참호',
      /참호|벙커|요새/,
      '<path d="M-11 8V2C-9 -4 -4 -6 0 -6S9 -4 11 2V8Z" fill="currentColor"/><rect x="-6" y="0" width="12" height="2.8" fill="#0c1518"/><path d="M0 -6V-12L6 -10L0 -8" fill="currentColor" stroke="currentColor"/>'
    ],
    [
      'rose',
      '가시',
      /가시|장미/,
      '<circle cy="-2" r="7" fill="currentColor"/><path d="M0 -2m-3 0a3 3 0 1 1 3 3a5 5 0 0 1 -5 -5" fill="none" stroke="#0c1518" stroke-width="1.4"/><path d="M0 5V12M0 9L5 6M0 9L-5 6" stroke="currentColor" stroke-width="1.8"/>'
    ],
    [
      'field',
      '밭',
      /밭$/,
      '<path d="M-10 8H10M-10 3H10" stroke="currentColor" stroke-width="2"/><path d="M0 2V-6M0 -3Q-6 -3 -6 -9Q0 -9 0 -3Q0 -8 6 -9Q6 -3 0 -3" fill="currentColor" stroke="currentColor"/>'
    ],
    [
      'tree',
      '큰 나무',
      /세계수|거목/,
      '<path d="M0 -11C5 -11 8 -8 8 -5C11 -4 11 1 7 2H2V7L6 10H-6L-2 7V2H-7C-11 1 -11 -4 -8 -5C-8 -8 -5 -11 0 -11Z" fill="currentColor"/><circle cx="-3" cy="-5" r="1.4" fill="#0c1518"/><circle cx="3" cy="-3" r="1.4" fill="#0c1518"/>'
    ],
    [
      'arch',
      '문 · 동굴',
      /문$|동굴|굴$/,
      '<path d="M-10 10V-1C-10 -14 10 -14 10 -1V10H4.5V0C4.5 -6 -4.5 -6 -4.5 0V10Z" fill="currentColor"/><circle cx="0" cy="5" r="1.8" fill="currentColor"/>'
    ],
    ['eye', '전망', /초소|전망|망루/, '<path d="M-11 0Q0 -11 11 0Q0 11 -11 0Z" fill="currentColor"/><circle r="3.4" fill="#0c1518"/>'],
    [
      'shop',
      '가게',
      /가게|상점/,
      '<path d="M-10 -8H10L11 -2H-11ZM-9 0H9V9H-9Z" fill="currentColor"/><path d="M-6 3H-1V9H-6ZM2 3H6V6H2Z" fill="#0c1518"/>'
    ],
    ['stall', '장터', /장터|시장/, '<path d="M-10 -8H10V-2Q7 2 5 -2Q2 2 0 -2Q-2 2 -5 -2Q-7 2 -10 -2ZM-8 2H-6V6H6V2H8V9H-8Z" fill="currentColor"/>'],
    [
      'pump',
      '물레',
      /양수|물레|방앗간/,
      '<circle cy="0" r="6" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M0 -11V11M-9.5 -5.5L9.5 5.5M9.5 -5.5L-9.5 5.5" stroke="currentColor" stroke-width="2"/><circle r="2" fill="#0c1518"/>'
    ],
    [
      'gas',
      '주유소',
      /주유/,
      '<path d="M-8 10V-9H3V10Z" fill="currentColor"/><rect x="-5.5" y="-6.5" width="6" height="5" fill="#0c1518"/><path d="M3 0H6V6a2 2 0 0 0 4 0V-4L7 -7" fill="none" stroke="currentColor" stroke-width="1.7"/>'
    ],
    [
      'tower',
      '철탑',
      /송전|철탑/,
      '<path d="M-5 11L-2 -11H2L5 11M-4 4H4M-9 -5H9M-7 -1H7M-3.4 0L4 4M3.4 0L-4 4" stroke="currentColor" stroke-width="1.7" fill="none"/>'
    ],
    [
      'fire',
      '불',
      /불터|모닥불|화덕|부엌/,
      '<path d="M0 -11C1 -5 8 -3 7 4C6 9 3 11 0 11S-7 9 -7 4C-7 0 -4 -1 -4 -5C-1 -4 0 -7 0 -11Z" fill="currentColor"/><path d="M0 1C2 4 3 5 2.5 7A2.6 2.6 0 0 1 -2.5 7C-2.5 5 -.5 4 0 1Z" fill="#0c1518"/>'
    ],
    [
      'egg',
      '둥지',
      /둥지/,
      '<ellipse cx="-3" cy="-3" rx="4" ry="5.5" fill="currentColor"/><ellipse cx="4" cy="-2" rx="3.6" ry="5" fill="currentColor"/><path d="M-11 1Q0 7 11 1Q9 10 0 10T-11 1Z" fill="currentColor" stroke="#0c1518" stroke-width="1.2"/>'
    ],
    [
      'fall',
      '폭포',
      /폭포/,
      '<path d="M-8 -10H8M-6 -9V4M-2 -9V6M2 -9V6M6 -9V4" stroke="currentColor" stroke-width="2" fill="none"/><path d="M-10 9q2.5 -3 5 0t5 0t5 0t5 0" fill="none" stroke="currentColor" stroke-width="1.8"/>'
    ],
    [
      'boat',
      '배',
      /배$/,
      '<path d="M-11 2H11L7 9H-7Z" fill="currentColor"/><path d="M-1 -11V0H1V-11ZM2 -9L9 0H2ZM-2 -7L-7 0H-2Z" fill="currentColor"/>'
    ],
    [
      'sunk',
      '물에 잠긴 곳',
      /잠긴|수몰/,
      '<path d="M-9 1V-4L-4 -9L1 -4V1ZM3 1V-2L6.5 -6L10 -2V1Z" fill="currentColor"/><path d="M-11 5q2.7 -3 5.5 0t5.5 0t5.5 0t5.5 0M-8 9q2.5 -2.6 5 0t5 0t5 0" stroke="currentColor" stroke-width="1.7" fill="none"/>'
    ],
    [
      'plane',
      '비행기',
      /비행|추락/,
      '<g transform="rotate(38)"><path d="M0 -12C2 -12 2 -8 2 -4L11 2V5L2 2V7L5 10V12L0 10.5L-5 12V10L-2 7V2L-11 5V2L-2 -4C-2 -8 -2 -12 0 -12Z" fill="currentColor"/></g>'
    ],
    [
      'fly',
      '반딧불',
      /반딧|늪/,
      '<circle r="3.4" fill="currentColor"/><path d="M0 -10V-6.5M0 6.5V10M-10 0H-6.5M6.5 0H10M-7 -7L-4.6 -4.6M7 -7L4.6 -4.6M-7 7L-4.6 4.6M7 7L4.6 4.6" stroke="currentColor" stroke-width="1.8"/>'
    ],
    [
      'wheel',
      '나루',
      /나루|항구|선착/,
      '<circle r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M0 -10V10M-10 0H10M-7 -7L7 7M7 -7L-7 7" stroke="currentColor" stroke-width="1.8"/>'
    ],
    [
      'leaf',
      '잎',
      /온실|약초/,
      '<path d="M-7 8C-9 -4 0 -10 9 -9C10 1 4 9 -7 8Z" fill="currentColor"/><path d="M-9 10L4 -4" stroke="#0c1518" stroke-width="1.6"/>'
    ],
    ['hammer', '망치', /대장간|공방/, '<path d="M-8 -9H6L9 -5L6 -2H-8ZM-2 -2H2V11H-2Z" fill="currentColor"/>'],
    ['cross', '치료', /치료|병원/, '<path d="M-3 -9H3V-3H9V3H3V9H-3V3H-9V-3H-3Z" fill="currentColor"/>'],
    [
      'paw',
      '발자국',
      /짐승|외양간|목장/,
      '<ellipse cy="4" rx="6" ry="5" fill="currentColor"/><circle cx="-7" cy="-2" r="2.6" fill="currentColor"/><circle cx="-2.6" cy="-6.5" r="2.6" fill="currentColor"/><circle cx="2.8" cy="-6.5" r="2.6" fill="currentColor"/><circle cx="7" cy="-2" r="2.6" fill="currentColor"/>'
    ],
    ['drop', '물방울', /우물|샘|수액/, '<path d="M0 -10C5 -3 7 0 7 4A7 7 0 0 1 -7 4C-7 0 -5 -3 0 -10Z" fill="currentColor"/>'],
    ['stones', '선돌', /돌 원|선돌/, '<path d="M-10 9V-2Q-8 -6 -5 -2V9ZM-3 9V-7Q0 -11 3 -7V9ZM5 9V-2Q8 -6 10 -2V9Z" fill="currentColor"/>'],
    ['house', '집', /집$|마을|여관|회관|창고/, '<path d="M0 -10L11 0H7V9H2V3H-2V9H-7V0H-11Z" fill="currentColor"/>'],
    ['trees', '숲', /숲|밀림/, '<path d="M-4 -9L2 1H-2L1 6H-9L-6 1H-10ZM6 -6L11 6H3ZM-5 6H-3V10H-5ZM6 6H8V10H6Z" fill="currentColor"/>']
  ];
  const DOT = '<path d="M0 -6L6 0L0 6L-6 0Z" fill="currentColor"/>';
  const ART_GLYPH = {
    green: 'leaf',
    forge: 'hammer',
    cure: 'cross',
    dock: 'wheel',
    pen: 'paw',
    tower: 'eye',
    well: 'drop',
    home: 'house',
    market: 'stall',
    song: 'stones'
  };

  const styleOf = mapId => {
    const m = N().data('maps', mapId);
    return m && LOOKS[m.style] ? m.style : '';
  };
  const look = mapId => LOOKS[styleOf(mapId)];
  const artUrl = (mapId, u) => {
    const s = styleOf(mapId);
    return s && u.startsWith('img/town/') ? u.replace('img/town/', `img/town/${s}/`) : u;
  };
  function glyph(s, art) {
    const g = GLYPHS.find(x => x[0] === (s.ic || ART_GLYPH[art])) || GLYPHS.find(x => x[2].test(s.name || ''));
    return `<svg viewBox="-13 -13 26 26" aria-hidden="true">${g ? g[3] : DOT}</svg>`;
  }
  const pinIcon = s => (styleOf(s.map) ? glyph(s) : '');
  const signIcon = (s, f) =>
    styleOf(s.map)
      ? `<i class="tw-ic" style="--c:${(window.NT_MAP.KINDS.find(k => k[0] === s.kind) || [0, 0, '#8e8e8e'])[2]}">${glyph(s, f && f.art)}</i>`
      : '';
  /* 이름표가 잘리거나 겹치지 않게: 왼쪽 끝이거나 바로 왼쪽에 다른 핀이 있으면 오른쪽으로만, 오른쪽 끝이면 왼쪽으로만 뻗는다 */
  const EDGE = { left: 5, right: 93.5 };
  const NEAR = { x: 9, y: 2.5 };
  function pinSide(s, list) {
    if (s.x > EDGE.right) return 'toleft';
    const crowded = list.some(o => o.x < s.x && s.x - o.x < NEAR.x && Math.abs(o.y - s.y) < NEAR.y);
    return s.x < EDGE.left || crowded ? 'toright' : '';
  }
  /* 장소 자리에 놓인 큰 장식(큰 갓 · 모닥불 · 야영지)을 팻말이 가리지 않게 내리는 거리(지도 너비의 %) */
  function signDrop(t, s) {
    const on = d => d.sp === s.id || Math.hypot(d.x - s.x, d.y - s.y) < 1.5;
    const drop = look(t.map).drop;
    return Math.max(0, ...(t.deco || []).filter(d => drop[d.art] && on(d)).map(d => (+d.w || 6) * drop[d.art]));
  }
  const option = (v, n, cur) => `<option value="${v}" ${v === (cur || '') ? 'selected' : ''}>${esc(n)}</option>`;
  const styleOptions = cur =>
    Object.entries(LOOKS)
      .map(([k, x]) => option(k, x.n, cur))
      .join('');
  const glyphOptions = cur => option('', '이름을 보고 저절로', cur) + GLYPHS.map(([k, n]) => option(k, n, cur)).join('');
  window.NT_MAP_STYLE = { styleOf, look, artUrl, pinIcon, pinSide, signDrop, signIcon, styleOptions, glyphOptions };
})();
