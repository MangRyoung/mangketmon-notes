/* ---------- 지도의 구역과 안개 ----------
   12-16 망령 「구역 마킹은 해뒀어? 이건 탐사물이니까 미탐사 지역은 안개로 가려놓고 싶은데」
     · 구역 = 지도 위에 그은 테두리. 탐사한 구역만 안개가 걷힌다. 붓으로 조금씩 걷거나 덮을 수도 있다
     · 안개는 PL 이 받는 그림 자체에 구워 넣는다: 원본 그림 주소와 안 간 구역의 이름 · 모양은 GM 만 보는 sec 'map:<지도 id>' 에만 있고,
       maps 에는 구운 그림(img)과 걷힌 구역(zn)만 둔다 → PL 화면 · 웹툴은 따로 고칠 것 없이 안개 낀 그림을 받는다
     · sec = { fog, img 원본, zones:[{id, n, c, on 탐사함, pts:[[x%, y%]…]}], brush:[[x%, y%, r 지도 너비의 %, 1 걷기 | 0 덮기]…] } */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, $$, esc } = window.NT;
  const STY = () => window.NT_MAP_STYLE; /* 지도 풍: js/map_style.js */
  const COLORS = ['#f3c552', '#7fd1a0', '#6fb8e8', '#c79bea', '#f08f8f', '#f2a45c', '#e6e0d0'];
  const U = { tool: 'pick', size: 4, sel: '', pts: [], asPl: false, hide: false, busy: false, timer: 0, stroke: null };
  try {
    U.hide = localStorage.getItem('nt_zone_hide') === '1';
  } catch (e) {}

  /* ----- 자료 ----- */
  const key = id => 'map:' + id;
  const BLANK = { fog: false, img: '', zones: [], brush: [] };
  const conf = id => Object.assign({}, BLANK, N().data('sec', key(id)));
  const fogged = id => {
    const c = conf(id);
    return !!(c.fog && c.img);
  };
  const src = m => (N().gm() && fogged(m.id) ? conf(m.id).img : m.img);
  const zoneOf = (c, id) => c.zones.find(z => z.id === id);
  const hash = s => {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  };
  /* 안개 색이 지도 풍을 따르므로 풍도 표식에 넣는다. 풍이 없는 지도는 표식이 예전과 같다(괜히 다시 굽지 않게) */
  const maskSig = (c, id) => {
    const style = c.fog && STY().styleOf(id);
    return hash(JSON.stringify([c.fog, c.img, c.fog && c.zones.filter(z => z.on).map(z => z.pts), c.fog && c.brush].concat(style || [])));
  };
  const openZones = c => c.zones.filter(z => z.on || !c.fog).map(({ id, n, c: col, pts, lp }) => Object.assign({ id, n, c: col, pts }, lp && { lp }));
  const stale = m => {
    const c = conf(m.id);
    if (!N().data('sec', key(m.id))) return false;
    return maskSig(c, m.id) !== m.fm || JSON.stringify(openZones(c)) !== JSON.stringify(m.zn || []);
  };
  async function save(id, fn, opt) {
    const before = N().data('sec', key(id)) ? N().clone(conf(id)) : null;
    const d = N().clone(conf(id));
    fn(d);
    await N().put('sec', key(id), d, 'gm', opt);
    later(id);
    N().render();
    return () => save(id, x => Object.assign(x, BLANK, before || {}), { force: true });
  }

  /* ----- 안개 그리기 ----- */
  const FOG_W = 720;
  const noiseMem = {};
  const ease = (a, b, v) => {
    const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  function octave(out, w, h, cell, amp, seed) {
    const gw = Math.ceil(w / cell) + 2;
    const gh = Math.ceil(h / cell) + 2;
    let s = seed;
    const g = Float32Array.from({ length: gw * gh }, () => (s = (s * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < h; y++) {
      const gy = Math.floor(y / cell);
      const v = ease(0, 1, y / cell - gy);
      for (let x = 0; x < w; x++) {
        const gx = Math.floor(x / cell);
        const u = ease(0, 1, x / cell - gx);
        const i = gy * gw + gx;
        out[y * w + x] += amp * ((g[i] * (1 - u) + g[i + 1] * u) * (1 - v) + (g[i + gw] * (1 - u) + g[i + gw + 1] * u) * v);
      }
    }
  }
  function noise(w, h) {
    const k = w + 'x' + h;
    if (noiseMem[k]) return noiseMem[k];
    const out = new Float32Array(w * h);
    [0.2, 0.1, 0.05, 0.025, 0.013, 0.007].forEach((c, i) => octave(out, w, h, Math.max(2, w * c), 0.4 * 0.62 ** i, 91 + i * 17));
    return (noiseMem[k] = out);
  }
  /* 한 줄로 미는 흐림(가로 · 세로) */
  function blur(a, w, h, r) {
    const pass = (n, len, step, jump) => {
      const line = new Float32Array(len);
      for (let i = 0; i < n; i++) {
        const o = i * jump;
        for (let j = 0; j < len; j++) line[j] = a[o + j * step];
        let sum = line[0] * (r + 1);
        for (let j = 0; j < r; j++) sum += line[Math.min(len - 1, j)];
        for (let j = 0; j < len; j++) {
          sum += line[Math.min(len - 1, j + r)] - line[Math.max(0, j - r - 1)];
          a[o + j * step] = sum / (2 * r + 1);
        }
      }
    };
    for (let t = 0; t < 3; t++) {
      pass(h, w, 1, w);
      pass(w, h, w, 1);
    }
  }
  /* 걷힌 곳: 구역을 한 번에 칠한 뒤 붓 자국을 차례로 얹는다(붙은 구역 사이에 안개 줄이 안 남게) */
  function openMask(c, w, h) {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const x = cv.getContext('2d', { willReadFrequently: true });
    x.lineWidth = 2;
    for (const z of c.zones.filter(q => q.on)) {
      x.beginPath();
      z.pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo']((a / 100) * w, (b / 100) * h));
      x.closePath();
      x.fill();
      x.stroke();
    }
    for (const [a, b, r, on] of c.brush) {
      x.globalCompositeOperation = on ? 'source-over' : 'destination-out';
      x.beginPath();
      x.arc((a / 100) * w, (b / 100) * h, (r / 100) * w, 0, 7);
      x.fill();
    }
    const px = x.getImageData(0, 0, w, h).data;
    return Float32Array.from({ length: w * h }, (_, i) => px[i * 4 + 3] / 255);
  }
  function fogCanvas(c, id, w, h) {
    const [dark, light] = STY().look(id).fog;
    const m = openMask(c, w, h);
    blur(m, w, h, Math.max(1, Math.round(w * 0.01)));
    const n = noise(w, h);
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const x = cv.getContext('2d');
    const im = x.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      /* 아직 안 걷힌 곳(m = 0)은 언제나 꽉 찬 안개다 — 흔들림 폭이 0.35 보다 작다 */
      const v = m[i] + (n[i] - 0.5) * 0.5;
      const a = m[i] < 0.02 ? 1 : 1 - ease(0.35, 0.72, v);
      const t = ease(0.3, 0.72, n[i]) * (1 - 0.35 * m[i]);
      for (let k = 0; k < 3; k++) im.data[i * 4 + k] = dark[k] + (light[k] - dark[k]) * t;
      im.data[i * 4 + 3] = a * 255;
    }
    x.putImageData(im, 0, 0);
    return cv;
  }
  const ratio = m => (m.w && m.h ? m.h / m.w : 0.66);

  /* ----- PL 이 받는 그림 굽기 ----- */
  const BAKE_W = 2000;
  const imgMem = {};
  function loadImg(u) {
    if (imgMem[u]) return imgMem[u];
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.src = /^(data|blob):/.test(u) ? u : u + (u.includes('?') ? '&' : '?') + 'c=1';
    return (imgMem[u] = im.decode().then(
      () => im,
      () => {
        delete imgMem[u];
        throw new Error('그림을 읽지 못했어요 — 다른 사이트의 그림 주소면 파일로 올려 주세요');
      }
    ));
  }
  async function bakedBlob(id, c) {
    const im = await loadImg(c.img);
    const cv = document.createElement('canvas');
    cv.width = Math.min(BAKE_W, im.naturalWidth);
    cv.height = Math.round((cv.width * im.naturalHeight) / im.naturalWidth);
    const x = cv.getContext('2d');
    x.imageSmoothingQuality = 'high';
    x.drawImage(im, 0, 0, cv.width, cv.height);
    x.drawImage(fogCanvas(c, id, FOG_W, Math.round((FOG_W * cv.height) / cv.width)), 0, 0, cv.width, cv.height);
    return new Promise(ok => cv.toBlob(ok, 'image/webp', 0.82));
  }
  function later(id) {
    clearTimeout(U.timer);
    U.timer = setTimeout(() => bake(id), 1200);
  }
  async function bake(id) {
    const m = N().data('maps', id);
    if (U.busy) return later(id);
    if (!m || !N().gm() || !stale(Object.assign({ id }, m))) return;
    U.busy = true;
    status(id);
    const c = N().clone(conf(id));
    const sig = maskSig(c, id);
    try {
      let img = m.img;
      if (sig !== m.fm)
        img = c.fog
          ? await N()
              .DBS()
              .uploadImage(`notes/${N().ST.camp}/map`, await bakedBlob(id, c))
          : c.img || m.img;
      await N().patch('maps', id, d => {
        d.img = img;
        d.fm = sig;
        d.zn = openZones(c);
      });
    } catch (e) {
      N().toast('PL 화면에 반영하지 못했어요: ' + e.message);
    }
    U.busy = false;
    status(id);
    if (N().data('maps', id) && maskSig(conf(id), id) !== sig) later(id);
  }
  const statusText = m =>
    U.busy ? 'PL 화면을 만드는 중…' : stale(m) ? '<button type="button" class="btn xs" data-zn="bake|">PL 화면에 반영</button>' : 'PL 화면에 반영됨';
  function status(id) {
    const el = $('.mzst');
    const m = N().data('maps', id);
    if (el && m) el.innerHTML = statusText(Object.assign({ id }, m));
  }

  /* ----- 지도 위 ----- */
  const editing = () => N().gm() && mode() === 'zone';
  let mode = () => '';
  const center = pts => {
    let a = 0;
    let x = 0;
    let y = 0;
    pts.forEach(([px, py], i) => {
      const [qx, qy] = pts[(i + 1) % pts.length];
      const k = px * qy - qx * py;
      a += k;
      x += (px + qx) * k;
      y += (py + qy) * k;
    });
    return Math.abs(a) < 1e-6 ? pts[0] : [x / (3 * a), y / (3 * a)];
  };
  const inside = (pts, x, y) => {
    let on = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[j];
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on;
    }
    return on;
  };
  function layer(m) {
    const G = N().gm();
    const c = G ? conf(m.id) : null;
    const E = editing();
    const Z = G && N().data('sec', key(m.id)) ? c.zones : (m.zn || []).map(z => Object.assign({ on: true }, z));
    const show = E || !U.hide;
    const poly = z => {
      const pts = `points="${z.pts.map(p => p.join(',')).join(' ')}"`;
      return `<polygon class="rim" ${pts}/><polygon ${pts} style="--c:${esc(z.c || COLORS[0])}" class="${z.on ? 'on' : 'off'} ${E && U.sel === z.id ? 'sel' : ''}"/>`;
    };
    /* 12-16 망령 「장소 태그가 두개씩 있는데?」: 평소에는 장소 핀이 있는 구역의 이름은 안 띄운다 — 핀 이름과 겹친다. 빈 구역만 글씨로 */
    const label = z => {
      if (!E && spotsIn(m, z).length) return '';
      const [x, y] = z.lp || center(z.pts);
      const cls = `mzlab ${z.on ? 'on' : 'off'} ${E && U.sel === z.id ? 'sel' : ''}`;
      const at = `style="--x:${x}%;top:${y}%;--c:${esc(z.c || COLORS[0])}"`;
      return E && U.tool === 'pick'
        ? `<button type="button" class="${cls}" ${at} data-zn="flip|${esc(z.id)}" title="${z.on ? '누르면 다시 안개로 덮어요' : '누르면 안개를 걷어요'} · 끌면 이름 자리가 옮겨져요">${esc(z.n || '구역')}</button>`
        : `<span class="${cls}" ${at}>${esc(z.n || '')}</span>`;
    };
    return `${G && c.fog ? `<i class="mapfog" data-fog="${esc(m.id)}"></i>` : ''}${
      show && Z.length ? `<svg class="mz" viewBox="0 0 100 100" preserveAspectRatio="none">${Z.map(poly).join('')}</svg>${Z.map(label).join('')}` : ''
    }${E ? `<svg class="mz mzdraw" viewBox="0 0 100 100" preserveAspectRatio="none"></svg><div class="mzh">${handles(c)}</div>` : ''}`;
  }
  function handles(c) {
    const z = U.tool === 'pick' && zoneOf(c, U.sel);
    if (!z) return '';
    return z.pts
      .map(([x, y], i) => {
        const [a, b] = z.pts[(i + 1) % z.pts.length];
        return `<b data-vx="${i}" style="left:${x}%;top:${y}%" title="끌어서 옮기기 · 두 번 눌러 지우기"></b><b class="mid" data-mid="${i}" style="left:${(x + a) / 2}%;top:${(y + b) / 2}%" title="끌면 꼭짓점이 생겨요"></b>`;
      })
      .join('');
  }
  let shown = { sig: '', cv: null };
  function putFog(el, m) {
    const slot = $('.mapfog', el);
    if (!slot) return;
    const c = conf(m.id);
    const sig = m.id + maskSig(c, m.id);
    if (shown.sig !== sig) shown = { sig, cv: fogCanvas(c, m.id, FOG_W, Math.round(FOG_W * ratio(m))) };
    shown.cv.className = 'mapfog' + (U.asPl && editing() ? ' full' : '');
    slot.replaceWith(shown.cv);
  }
  function liveFog(el, m, c) {
    const old = $('canvas.mapfog', el);
    if (!old) return;
    const cv = fogCanvas(c, m.id, FOG_W / 2, Math.round((FOG_W / 2) * ratio(m)));
    cv.className = old.className;
    old.replaceWith(cv);
    shown = { sig: '', cv: null };
  }

  /* ----- 옆 칸 ----- */
  const TOOLS = { pick: '고르기', draw: '구역 그리기', clear: '걷기 붓', cover: '덮기 붓' };
  const HELP = {
    pick: '지도에서 이름을 누르면 안개가 걷히거나 덮여요. 구역 안을 누르면 골라지고, 점을 끌면 모양이 바뀌어요.',
    draw: '지도를 차례로 눌러 테두리를 그어요. 첫 점을 다시 누르거나 「완성」을 누르면 닫혀요.',
    clear: '문지른 자리만 안개가 걷혀요. 구역과 상관없이 길만 보여 줄 때 좋아요.',
    cover: '문지른 자리를 다시 안개로 덮어요.'
  };
  const spotsIn = (m, z) =>
    N()
      .list('spots')
      .filter(s => s.map === m.id && inside(z.pts, +s.x, +s.y));
  const encs = (m, z) => {
    const n = window.NT_ENC.count(`z|${m.id}|${z.id}`, spotsIn(m, z));
    return n ? ` · 조우 ${n}` : '';
  };
  function zoneRow(m, z) {
    return `<div class="mzrow ${U.sel === z.id ? 'on' : ''}"><button type="button" class="nm" data-zn="sel|${esc(z.id)}"><i style="background:${esc(z.c || COLORS[0])}"></i><b>${esc(z.n || '구역')}</b><small>${spotsIn(m, z).length}곳${encs(m, z)}</small></button><button type="button" class="btn xs ${z.on ? 'pri' : 'ghost'}" data-zn="flip|${esc(z.id)}" title="누르면 ${z.on ? '안개로 덮어요' : '안개를 걷어요'}">${z.on ? '탐사함' : '안개'}</button></div>`;
  }
  function zoneCard(m, z) {
    const S = spotsIn(m, z);
    const hid = S.filter(s => s._vis !== 'pub').length;
    return `<div class="mzcard"><label class="lbl">구역 이름<input type="text" data-zname value="${esc(z.n || '')}"></label>
   <div class="row">${COLORS.map(c => `<button type="button" class="mzc ${c === z.c ? 'on' : ''}" style="background:${c}" data-zn="col|${c}" aria-label="색 ${c}"></button>`).join('')}</div>
   ${S.length ? `<ul class="lnk">${S.map(s => `<li><button type="button" class="linkbtn" data-go="${esc(s.id)}">${esc((s.num ? s.num + '. ' : '') + (s.name || '장소'))}</button> ${N().visBadge(s._vis, 'spots', s.id)}</li>`).join('')}</ul>` : '<p class="small dim">이 안에 장소가 없어요.</p>'}
   ${window.NT_ENC.zoneHtml(`z|${m.id}|${z.id}`, S)}
   <div class="row">${hid ? `<button type="button" class="btn xs" data-zn="pub|${esc(z.id)}">장소 ${hid}곳 PL에게 공개</button>` : ''}${S.some(s => s.area !== z.n) ? `<button type="button" class="btn xs ghost" data-zn="area|${esc(z.id)}" title="장소 목록이 이 구역 이름으로 묶여요">장소 목록도 이 구역으로 묶기</button>` : ''}<button type="button" class="btn xs ghost danger" data-zn="del|${esc(z.id)}">구역 지우기</button></div></div>`;
  }
  function panel(m) {
    const c = conf(m.id);
    const n = c.zones.filter(z => z.on).length;
    const sel = zoneOf(c, U.sel);
    const brush = U.tool === 'clear' || U.tool === 'cover';
    return `<div class="card mzp"><div class="row"><h3>구역 · 안개</h3><span class="sp"></span><button type="button" class="btn sm ${c.fog ? 'pri' : ''}" data-zn="fog|" ${m.img ? '' : 'disabled'}>안개 ${c.fog ? '켜짐' : '꺼짐'}</button><button type="button" class="btn sm ghost" data-mode="sel">닫기</button></div>
   <div class="seg">${Object.entries(TOOLS)
     .map(([k, l]) => `<button type="button" class="${U.tool === k ? 'on' : ''}" data-zn="tool|${k}">${l}</button>`)
     .join('')}</div>
   <p class="small dim">${HELP[U.tool]}${brush && !c.fog ? ' 먼저 안개를 켜 주세요.' : ''}</p>
   ${brush ? `<label class="lbl">붓 크기<input type="range" min="1" max="12" step="0.5" value="${U.size}" data-zsize></label>` : ''}
   ${U.tool === 'draw' ? `<div class="row"><button type="button" class="btn sm pri" data-zn="close|" ${U.pts.length < 3 ? 'disabled' : ''}>완성</button><button type="button" class="btn sm ghost" data-zn="back|" ${U.pts.length ? '' : 'disabled'}>한 점 무르기</button></div>` : ''}
   ${sel ? zoneCard(m, sel) : ''}
   <div class="sec">구역 <small class="dim">탐사 ${n} / ${c.zones.length}</small></div>
   <div class="mzlist">${c.zones.map(z => zoneRow(m, z)).join('') || '<p class="small dim">아직 없어요. 「구역 그리기」로 그어 주세요.</p>'}</div>
   ${c.fog ? `<div class="row"><label class="chkl"><input type="checkbox" data-zaspl ${U.asPl ? 'checked' : ''}> PL에게 보이는 안개로 보기</label><span class="sp"></span><span class="mzst small dim">${statusText(m)}</span></div>` : ''}
   ${c.zones.length || c.brush.length ? `<div class="row">${c.zones.length ? '<button type="button" class="btn xs ghost" data-zn="all|0">전부 덮기</button><button type="button" class="btn xs ghost" data-zn="all|1">전부 걷기</button>' : ''}${c.brush.length ? '<button type="button" class="btn xs ghost" data-zn="wipe|">붓 자국 지우기</button>' : ''}</div>` : ''}</div>`;
  }
  const toolBtns = m => {
    const n = (N().gm() ? conf(m.id).zones : m.zn || []).length;
    return `${N().gm() ? `<button data-mode="zone" class="${mode() === 'zone' ? 'on' : ''}" title="지도에 구역을 긋고, 안 가 본 곳을 안개로 가려요">구역 · 안개</button>` : ''}${n && mode() !== 'zone' ? `<button data-zn="hide|" class="${U.hide ? '' : 'on'}" title="지도 위의 구역 테두리와 빈 구역의 이름">구역 ${U.hide ? '숨김' : '보임'}</button>` : ''}`;
  };

  /* ----- 하는 일 ----- */
  const ACT = {
    tool: (m, v) => {
      U.tool = v;
      U.pts = [];
      N().render();
    },
    sel: (m, v) => {
      U.sel = U.sel === v ? '' : v;
      N().render();
    },
    hide: () => {
      U.hide = !U.hide;
      try {
        localStorage.setItem('nt_zone_hide', U.hide ? '1' : '0');
      } catch (e) {}
      N().render();
    },
    fog: async m => {
      const undo = await save(m.id, d => {
        d.fog = !d.fog;
        if (d.fog) d.img = fogged(m.id) ? d.img : m.img;
      });
      N().toast(conf(m.id).fog ? '안개를 켰어요 — 탐사한 구역만 PL에게 보여요' : '안개를 껐어요 — 그림 전체가 보여요', { undo });
    },
    flip: async (m, v) => {
      const undo = await save(m.id, d => {
        const z = zoneOf(d, v);
        z.on = !z.on;
        if (z.on) U.sel = v;
      });
      const z = zoneOf(conf(m.id), v);
      const hid = spotsIn(m, z).filter(s => s._vis !== 'pub').length;
      N().toast(`「${z.n || '구역'}」 ${z.on ? '안개를 걷었어요' + (hid ? ` — 장소 ${hid}곳은 아직 GM만 보여요` : '') : '다시 덮었어요'}`, { undo });
    },
    all: async (m, v) => {
      if (v === '1' && !(await N().confirmBox('안개를 모두 걷을까요? PL에게 그림 전체가 보여요.', '걷기'))) return;
      const undo = await save(m.id, d => d.zones.forEach(z => (z.on = v === '1')));
      N().toast(v === '1' ? '안개를 모두 걷었어요' : '모든 구역을 덮었어요', { undo });
    },
    wipe: async m => N().toast('붓 자국을 지웠어요', { undo: await save(m.id, d => (d.brush = [])) }),
    col: (m, v) => save(m.id, d => (zoneOf(d, U.sel).c = v)),
    del: async (m, v) => {
      const undo = await save(m.id, d => (d.zones = d.zones.filter(z => z.id !== v)));
      N().toast('구역을 지웠어요 — 안의 장소는 그대로예요', { undo });
    },
    pub: async (m, v) => {
      for (const s of spotsIn(m, zoneOf(conf(m.id), v))) if (s._vis !== 'pub') await N().put('spots', s.id, N().data('spots', s.id), 'pub');
      N().toast('이 구역의 장소를 공개했어요');
    },
    area: async (m, v) => {
      const z = zoneOf(conf(m.id), v);
      for (const s of spotsIn(m, z)) await N().patch('spots', s.id, d => void (d.area = z.n));
      N().toast(`장소 목록을 「${z.n}」(으)로 묶었어요`);
    },
    back: () => {
      U.pts.pop();
      N().render();
    },
    close: m => closeZone(m),
    bake: m => bake(m.id)
  };
  async function closeZone(m) {
    if (U.pts.length < 3) return;
    const id = N().uid('z');
    const pts = U.pts;
    U.pts = [];
    U.tool = 'pick';
    U.sel = id;
    const undo = await save(m.id, d =>
      d.zones.push({ id, n: '구역 ' + (d.zones.length + 1), c: COLORS[d.zones.length % COLORS.length], on: false, pts })
    );
    N().toast('구역을 만들었어요 — 옆 칸에서 이름을 적어 주세요', { undo });
  }

  /* ----- 손잡이 ----- */
  const CLICK_PX = 6;
  const r1 = v => Math.round(Math.max(0, Math.min(100, v)) * 10) / 10;
  function pos(e) {
    const r = $('#mapInner').getBoundingClientRect();
    return [r1(((e.clientX - r.left) / r.width) * 100), r1(((e.clientY - r.top) / r.height) * 100)];
  }
  function drawDraft() {
    const el = $('.mzdraw');
    if (el)
      el.innerHTML = `<polyline points="${U.pts.map(p => p.join(',')).join(' ')}"/>${U.pts.map(([x, y], i) => `<path d="M${x} ${y}h0" class="${i ? '' : 'first'}"/>`).join('')}`;
  }
  const follow = (move, done) => {
    const up = e => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      done(e);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  function dragVertex(m, b) {
    const z = N().clone(zoneOf(conf(m.id), U.sel));
    let i = +b.dataset.vx;
    let moved = false;
    const sel = $('.mz polygon.sel');
    follow(
      e => {
        if (!moved && b.dataset.mid) z.pts.splice((i = +b.dataset.mid + 1), 0, [0, 0]);
        moved = true;
        z.pts[i] = pos(e);
        b.style.left = z.pts[i][0] + '%';
        b.style.top = z.pts[i][1] + '%';
        sel.setAttribute('points', z.pts.map(p => p.join(',')).join(' '));
      },
      () => moved && save(m.id, d => (zoneOf(d, z.id).pts = z.pts))
    );
  }
  /* 이름표: 누르면 걷기 · 덮기, 끌면 이름 자리만 옮긴다 */
  function dragLabel(m, b, e0) {
    const id = b.dataset.zn.split('|')[1];
    let to = null;
    follow(
      e => {
        if (!to && Math.hypot(e.clientX - e0.clientX, e.clientY - e0.clientY) < CLICK_PX) return;
        to = pos(e);
        b.style.setProperty('--x', to[0] + '%');
        b.style.top = to[1] + '%';
      },
      () => {
        if (!to) return;
        window.addEventListener('click', e => e.stopPropagation(), { capture: true, once: true });
        setTimeout(() => save(m.id, d => (zoneOf(d, id).lp = to)), 0);
      }
    );
  }
  function paint(el, m, e) {
    const c = N().clone(conf(m.id));
    const on = U.tool === 'clear' ? 1 : 0;
    const add = v => {
      const [x, y] = pos(v);
      const [a, b] = c.brush.length ? c.brush[c.brush.length - 1] : [-99, -99];
      if (c.brush.length > n0 && Math.hypot(x - a, (y - b) * ratio(m)) < U.size * 0.3) return;
      c.brush.push([x, y, U.size, on]);
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => liveFog(el, m, c));
    };
    const n0 = c.brush.length;
    let raf = 0;
    add(e);
    follow(add, () => {
      cancelAnimationFrame(raf);
      save(m.id, d => (d.brush = d.brush.concat(c.brush.slice(n0))));
    });
  }
  function tap(m, e) {
    const p = pos(e);
    if (U.tool === 'pick') {
      const hit = conf(m.id).zones.filter(z => inside(z.pts, ...p));
      U.sel = hit.length ? hit[hit.length - 1].id : '';
      return N().render();
    }
    const r = $('#mapInner').getBoundingClientRect();
    const f = U.pts[0];
    if (U.pts.length > 2 && Math.hypot(((f[0] - p[0]) * r.width) / 100, ((f[1] - p[1]) * r.height) / 100) < 14) return closeZone(m);
    U.pts.push(p);
    N().render();
  }
  function down(el, m, e) {
    if (e.button > 0 || e.target.closest('.mpop')) return;
    const lab = e.target.closest('button.mzlab');
    if (lab) {
      e.stopImmediatePropagation();
      return dragLabel(m, lab, e);
    }
    const vx = e.target.closest('.mzh b');
    const brush = (U.tool === 'clear' || U.tool === 'cover') && conf(m.id).fog && e.isPrimary;
    if (vx || brush) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return vx ? dragVertex(m, vx) : paint(el, m, e);
    }
    const [x, y] = [e.clientX, e.clientY];
    follow(
      () => {},
      v => v.type === 'pointerup' && e.isPrimary && Math.hypot(v.clientX - x, v.clientY - y) < CLICK_PX && tap(m, v)
    );
  }
  function bind(el, m) {
    putFog(el, m);
    if (!el._zoneClick) {
      el._zoneClick = 1;
      el.addEventListener('click', e => {
        const b = e.target.closest('[data-zn]');
        const id = $('#mapWrap', el) && $('#mapWrap', el).dataset.map;
        if (!b || !id || !N().data('maps', id)) return;
        e.stopPropagation();
        const i = b.dataset.zn.indexOf('|');
        ACT[b.dataset.zn.slice(0, i)](Object.assign({ id }, N().data('maps', id)), b.dataset.zn.slice(i + 1));
      });
    }
    if (!editing()) return;
    const w = $('#mapWrap', el);
    w.addEventListener('pointerdown', e => down(el, m, e), true);
    w.addEventListener('dblclick', e => {
      const b = e.target.closest('[data-vx]');
      if (b && zoneOf(conf(m.id), U.sel).pts.length > 3) save(m.id, d => zoneOf(d, U.sel).pts.splice(+b.dataset.vx, 1));
    });
    drawDraft();
    const nm = $('[data-zname]', el);
    if (nm) nm.onchange = () => save(m.id, d => (zoneOf(d, U.sel).n = nm.value.trim()));
    const sz = $('[data-zsize]', el);
    if (sz) sz.oninput = () => (U.size = +sz.value);
    const pl = $('[data-zaspl]', el);
    if (pl)
      pl.onchange = () => {
        U.asPl = pl.checked;
        $$('.mapfog', el).forEach(x => x.classList.toggle('full', U.asPl));
      };
  }
  document.addEventListener('keydown', e => {
    if (!U.pts.length || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'Escape') U.pts = [];
    else if (e.key === 'Backspace') U.pts.pop();
    else return;
    N().render();
  });

  /* ----- 그림을 바꿀 때 (지도 설정 · 핀에 맞추기 · 마을 바탕) -----
     안개가 켜져 있으면 새 원본은 sec 로만 가고, maps 에는 다시 구울 때까지 전 그림이 남는다 */
  async function keep(id, img) {
    if (!fogged(id)) return img;
    if (img && img !== conf(id).img) await save(id, d => (d.img = img));
    return N().data('maps', id).img;
  }
  async function refit(id, img, conv) {
    if (!N().data('sec', key(id))) return;
    const k = conv(1, 0).x - conv(0, 0).x;
    const at = (x, y) => {
      const q = conv(x, y);
      return [r1(q.x), r1(q.y)];
    };
    await save(id, d => {
      if (d.fog) d.img = img;
      for (const z of d.zones) {
        z.pts = z.pts.map(p => at(...p));
        if (z.lp) z.lp = at(...z.lp);
      }
      d.brush = d.brush.map(([x, y, r, on]) => [...at(x, y), r * k, on]);
    });
  }
  const forget = id => N().doc('sec', key(id)) && N().del('sec', key(id));
  window.NT_MAP_ZONE = { src, fogged, layer, panel, toolBtns, bind, keep, refit, forget, rebake: later, useMode: f => (mode = f) };
})();
