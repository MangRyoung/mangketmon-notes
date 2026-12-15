/* ---------- 마을에 서 있는 인물 (js/town_ui.js 의 판 위 얼굴) ----------
   12-16 망령 「기존 지도처럼 NPC 배치도 할 수 있고?」: 지도 탭의 인물 배치(인물 항목 · PC · NPC 시트의 at · atPos)를 그대로 쓴다 — 어느 쪽에서 옮겨도 같다.
     · 얼굴을 끌어 건물이나 팻말에 놓으면 그 장소 앞에 줄을 서고, 빈 곳에 놓으면 가장 가까운 장소 사람으로 그 자리에 선다
     · GM 은 누구나, PL 은 자기 캐릭터만(지도 탭 canPlace 와 같은 규칙). 공개 범위는 그 인물의 것을 따른다 — 「GM만」이면 점선
     · 조직(도안 › 조직)의 인물은 놓을 때 인물 카드를 만들어 잇는다(js/cast_ui.js memCard — 처음에는 GM만) */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, $$, esc, cssu } = window.NT;
  const T = () => N().MOD.town;
  const M = () => N().MOD.map;
  const U = { sel: '', drag: null };
  const LINE_MAX = 5;

  /* ----- 누가 어디에 ----- */
  const spot = id => N().data('spots', id);
  const inTown = t => {
    const ids = new Set(
      T()
        .spotsOf(t)
        .map(s => s.id)
    );
    return M()
      .people()
      .filter(x => x.at.some(a => ids.has(a)));
  };
  const at = (t, sid) => inTown(t).filter(x => x.at.includes(sid));
  const mark = x =>
    `<button type="button" class="tw-npc ${x.vis && x.vis !== 'pub' ? 'hid' : ''} ${U.sel === M().pKey(x) ? 'on' : ''}" data-tperson="${esc(M().pKey(x))}"`;
  const inner = x =>
    `<i ${x.img ? `style="background-image:url(${cssu(x.img)})"` : ''}>${x.img ? '' : esc([...(x.name || '?')][0] || '?')}</i><small>${esc(x.name || '')}</small>${M().stBub(x)}</button>`;
  /* skip = 이번 낮 · 밤에 할 일을 고른 PC(팻말 위에 따로 뜬다) */
  function layer(t, skip) {
    const out = [];
    for (const s of T().spotsOf(t)) {
      const L = at(t, s.id).filter(x => !skip(x));
      const f = (t.fac || []).find(y => y.sp === s.id);
      const line = L.filter(x => !x.pos[s.id]);
      const n = Math.min(line.length, LINE_MAX);
      for (const x of L.filter(y => y.pos[s.id]))
        out.push(`${mark(x)} data-from="${esc(s.id)}" style="left:${+x.pos[s.id].x}%;top:${+x.pos[s.id].y}%">${inner(x)}`);
      line
        .slice(0, n)
        .forEach((x, i) =>
          out.push(
            `${mark(x)} data-from="${esc(s.id)}" style="left:${+s.x}%;top:${+s.y}%;--i:${i - (n - 1) / 2};--drop:${f ? T().signDrop(f) : 0}cqw" data-line>${inner(x)}`
          )
        );
      /* 줄이 길면 나머지는 「+n」 — 누르면 장소 칸에 다 나온다 */
      if (line.length > n)
        out.push(
          `<button type="button" class="tw-npc more" data-line data-tspot="${esc(s.id)}" title="${esc(
            line
              .slice(n)
              .map(x => x.name)
              .join(', ')
          )}" style="left:${+s.x}%;top:${+s.y}%;--i:${(n + 1) / 2};--drop:${f ? T().signDrop(f) : 0}cqw"><i>+${line.length - n}</i></button>`
        );
    }
    return out.join('');
  }

  /* ----- 옆 칸 ----- */
  function cardHtml(t) {
    const x = U.sel && M().personOf(U.sel);
    if (!x || !x.at.some(a => (spot(a) || {}).map === t.map)) return '';
    const s = spot(x.at.find(a => (spot(a) || {}).map === t.map));
    const e = x.k === 'ents' ? N().data('ents', x.id) || {} : {};
    const key = esc(U.sel);
    const rows = (e.rows || []).filter(r => r.k && r.v);
    const b = (a, label, cls) => `<button type="button" class="btn sm ${cls || 'ghost'}" data-twho="${a}|${key}">${label}</button>`;
    return `<div class="tw-spot"><div class="row"><h3>${esc(x.name || '이름 없음')}</h3>${N().gm() ? N().visBadge(x.vis, x.k, x.id) : ''}<span class="sp"></span><button type="button" class="btn xs ghost" data-twho="close|">닫기</button></div>
   ${x.img ? `<div class="tw-port" style="background-image:url(${cssu(e.photo || x.img)})"></div>` : ''}<p class="dim small">${esc([x.sub, s && s.name].filter(Boolean).join(' · '))}</p>
   ${e.body ? `<p class="tw-sum">${esc(e.body)}</p>` : ''}${rows.length ? `<dl class="mpr">${rows.map(r => `<dt>${esc(r.k)}</dt><dd>${esc(r.v)}</dd>`).join('')}</dl>` : ''}
   <div class="row">${b('open', x.k === 'ents' ? '인물 항목 보기' : '시트 보기')}${M().canPlace(x) ? b('off', '마을에서 빼기') : ''}</div></div>`;
  }
  /* 장소 칸: 여기 있는 사람 · GM 은 「인물 놓기」(지도 탭의 놓기 창) */
  function atHtml(t, s) {
    const L = at(t, s.id);
    const can = N().gm();
    if (!L.length && !can) return '';
    return `<div class="tw-ppl">${L.map(x => `<button type="button" data-tperson="${esc(M().pKey(x))}">${T().face({ n: x.name, img: x.img })}<span>${esc(x.name)}</span></button>`).join('')}${can ? `<button type="button" class="add" data-twho="pick|${esc(s.id)}">+ 인물 놓기</button>` : ''}</div>`;
  }
  /* 꾸미기 옆 칸 「인물」: 놓을 수 있는 사람 + 아직 카드가 없는 조직 인물 */
  function castList() {
    const C = window.NT_CAST;
    const have = new Set(
      M()
        .people()
        .map(x => x.name)
    );
    return N()
      .list('grp')
      .flatMap(g => (g.mem || []).map(m => ({ g, m })))
      .filter(({ m }) => C && C.nameOf(m) && !(m.ent && N().data('ents', m.ent)) && !have.has(C.nameOf(m)))
      .map(({ g, m }) => ({ key: `grp:${g.id}:${m.id}`, name: C.nameOf(m), img: C.faceOf(m) || m.img, sub: g.name }));
  }
  function paletteHtml(t) {
    const here = new Set(inTown(t).map(M().pKey));
    const P = M()
      .people()
      .filter(M().canPlace)
      .map(x => ({ key: M().pKey(x), name: x.name, img: x.img, sub: x.sub }));
    const tile = (x, on) =>
      `<button type="button" class="tl-tile who ${on ? 'on' : ''}" data-pal="who|${esc(x.key)}" title="${esc([x.name, x.sub].filter(Boolean).join(' · '))}">${x.img ? `<i style="background-image:url(${cssu(x.img)})"></i>` : `<i class="none">${esc([...(x.name || '?')][0])}</i>`}<small>${esc(x.name || '이름 없음')}</small></button>`;
    const cast = castList();
    return `${P.length ? `<div class="tl-tiles">${P.map(x => tile(x, here.has(x.key))).join('')}</div>` : ''}
   ${cast.length ? `<div class="lbl">조직에 적어 둔 인물 (놓으면 자료 탭에 GM만 보는 인물 카드가 생겨요)</div><div class="tl-tiles">${cast.map(x => tile(x)).join('')}</div>` : ''}
   ${P.length || cast.length ? '' : '<p class="dim">자료 탭의 인물 항목이나 PC · NPC 시트, 조직의 인물이 여기에 떠요.</p>'}`;
  }

  /* ----- 놓기 ----- */
  const ON_SPOT = 5; /* 장소에서 이 안(지도 너비의 %)에 놓으면 그 앞에 줄을 선다 */
  function nearest(t, x, y) {
    const m = N().data('maps', t.map) || {};
    const ratio = (+m.h || 1000) / (+m.w || 1600);
    return T()
      .spotsOf(t)
      .map(s => {
        const f = (t.fac || []).find(y2 => y2.sp === s.id);
        const far = Math.hypot(s.x - x, (s.y - y) * ratio);
        return { s, far, on: far < Math.max(ON_SPOT, f ? (+f.w || 16) * 0.35 : 0) };
      })
      .sort((a, b) => a.far - b.far)[0];
  }
  async function keyOf(key) {
    if (!key.startsWith('grp:')) return key;
    const [, gid, mid] = key.split(':');
    const id = await window.NT_CAST.card(gid, mid, true);
    return id ? 'ents:' + id : '';
  }
  async function drop(t, key0, x, y) {
    const near = nearest(t, x, y);
    if (!near) return N().toast('장소가 하나는 있어야 인물을 놓을 수 있어요');
    const key = await keyOf(key0);
    const p = key && M().personOf(key);
    if (!p) return;
    const before = N().clone(N().data(p.k, p.id));
    const set = N().clone(before);
    const ids = new Set(
      T()
        .spotsOf(t)
        .map(s => s.id)
    );
    /* 이 마을의 다른 장소에서는 빼고 여기에 — 다른 지도에 놓인 곳은 그대로(지도 탭 placeMove 와 같다) */
    set.at = (set.at || []).filter(a => !ids.has(a)).concat(near.s.id);
    set.atPos = Object.fromEntries(Object.entries(set.atPos || {}).filter(([k]) => set.at.includes(k) && k !== near.s.id));
    if (!near.on) set.atPos[near.s.id] = { x, y };
    if (!Object.keys(set.atPos).length) delete set.atPos;
    await N().put(p.k, p.id, set);
    N().toast(`${p.name} — ${near.s.name || '장소'}`, { undo: () => N().put(p.k, p.id, before, null, { force: true }) });
  }
  async function off(t, key) {
    const p = M().personOf(key);
    if (!p || !M().canPlace(p)) return;
    const before = N().clone(N().data(p.k, p.id));
    await N().patch(p.k, p.id, d => {
      d.at = (d.at || []).filter(a => (spot(a) || {}).map !== t.map);
      for (const k of Object.keys(d.atPos || {})) if (!d.at.includes(k)) delete d.atPos[k];
    });
    U.sel = '';
    N().render();
    N().toast(`${p.name} — 마을에서 뺐어요`, { undo: () => N().put(p.k, p.id, before, null, { force: true }) });
  }

  /* ----- 끌기 ----- */
  const MOVE_PX = 5;
  function bind(t) {
    for (const el of $$('.tw-npc[data-tperson]')) el.onpointerdown = e => down(e, el, t);
  }
  function down(e, el, t) {
    e.stopPropagation();
    if (e.button > 0 || !M().canPlace(M().personOf(el.dataset.tperson))) return;
    e.preventDefault();
    const st = $('.tw-stage').getBoundingClientRect();
    const g = (U.drag = { x: e.clientX, y: e.clientY, moved: false });
    const pct = v => [((v.clientX - st.left) / st.width) * 100, ((v.clientY - st.top) / st.height) * 100].map(n => Math.max(0, Math.min(100, n)));
    const move = v => {
      if (!g.moved && Math.hypot(v.clientX - g.x, v.clientY - g.y) < MOVE_PX) return;
      g.moved = true;
      const [x, y] = pct(v);
      el.classList.add('drag');
      el.removeAttribute('data-line');
      el.style.left = x + '%';
      el.style.top = y + '%';
    };
    const up = v => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      U.drag = null;
      if (!g.moved) return show(el.dataset.tperson);
      if (v.type === 'pointercancel') return N().render();
      const [x, y] = pct(v).map(n => Math.round(n * 10) / 10);
      return drop(t, el.dataset.tperson, x, y);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }
  function show(key) {
    U.sel = U.sel === key ? '' : key;
    N().render();
    if (U.sel && innerWidth < 900) $('.tw-side').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function click(t, v) {
    const i = v.indexOf('|');
    const a = v.slice(0, i);
    const x = v.slice(i + 1);
    if (a === 'close') return show(U.sel);
    if (a === 'open') return M().openPerson(x);
    if (a === 'off') return off(t, x);
    if (a === 'pick') return M().placePick(x);
  }
  window.NT_TOWN_PEOPLE = {
    layer,
    cardHtml,
    atHtml,
    paletteHtml,
    drop,
    bind,
    show,
    click,
    busy: () => !!U.drag,
    clear: () => (U.sel = '')
  };
})();
