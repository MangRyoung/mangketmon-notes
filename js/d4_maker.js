/* ---------- D&D 4판 제작기와 잇는 줄 (12-16 망령 「세션 노트 4판 버전도 만들자. 이건 제작기랑 연동되도록」) ----------
   캠페인 설정의 룰 시스템이 「D&D 4판」(data.sys = 'dnd4e')일 때 쓴다. 제작기 = MangRyoung/MangRyoung-DnD-4E (같은 공유 DB).
   · 읽는 것: 시트 요약(dnd4e_char 의 sum · sum.ko) · 팀 이름(dnd4e_cfg team_*) · 조우 요약(dnd4e_enc 의 sum). 룰 데이터와 그림은 받지 않는다.
   · 쓰는 것: 팀 만들기, 시트의 이야기 칸(bio). 빌드는 제작기에서만 고친다.
   · 캠페인: data.d4team = 이은 제작기 팀 · data.d4set = 새 시트를 시작할 메이킹 세팅. 자리 문서 pc.d4 = {ch 시트 id, at 마지막으로 맞춘 판, port 초상 주소, now 지금 자원(js/d4_party.js)}
   · 시트를 이으면 자리 문서의 name · sub · image · player 도 채운다 — 지도 · 마을 · 관계도 · 일정이 이 값을 쓴다. */
'use strict';
(() => {
  const N = () => window.NT;
  const URL4 = 'https://mangryoung.github.io/MangRyoung-DnD-4E/';
  const M = { at: 0, chars: {}, teams: {}, sets: {}, err: '', loading: null };
  const FRESH = 60000;
  const on = () => N().sysOf() === 'dnd4e';
  const campData = () => (N().ST.campInfo || {}).data || {};
  const teamId = () => campData().d4team || '';

  async function pull() {
    const DB = N().DBS();
    const [chars, cfg] = await Promise.all([DB.d4Chars(), DB.d4Cfg()]);
    M.chars = Object.fromEntries(chars.map(c => [c.id, c]));
    const named = key => Object.fromEntries(cfg.filter(x => x.id.startsWith(key)).map(x => [x.id, x.name || '이름 없음']));
    M.teams = named('team_');
    M.sets = named('set_');
    M.at = Date.now();
    M.err = '';
  }
  function load(force) {
    if (M.loading) return M.loading;
    if (!force && Date.now() - M.at < FRESH) return Promise.resolve();
    M.loading = pull()
      .catch(e => {
        M.err = e.message;
        M.at = Date.now();
      })
      .then(() => {
        M.loading = null;
      });
    return M.loading;
  }
  /* 화면이 부르는 것: 오래됐으면 받아 온 뒤 다시 그리고, 이은 시트가 새 판이면 자리 문서를 맞춘다 */
  function ensure() {
    if (M.loading || Date.now() - M.at < FRESH) return;
    load().then(() => {
      N().render();
      syncSeats();
    });
  }

  /* ----- 자리 ↔ 시트 ----- */
  const chOf = pc => (pc && pc.d4 && pc.d4.ch) || '';
  const mine = id => N().gm() || N().me() === id;
  /* 주인이 아직 팀에 올리지 않은 시트(priv)는 그 자리 사람과 GM 만 본다 */
  function row(pcId) {
    const r = M.chars[chOf(N().data('pc', pcId))];
    return r && (!r.priv || mine(pcId)) ? r : null;
  }
  const ko = (s, k) => ((s || {}).ko || {})[k] || (s || {})[k] || '';
  function subOf(r) {
    const s = r.sum || {};
    return [[ko(s, 'race'), ko(s, 'cls')].filter(Boolean).join(' ') || '종족 · 클래스 미정', (r.level || 1) + '레벨'].join(' · ');
  }
  async function putPic(src, kind) {
    if (!/^data:image\//.test(src || '')) return src || '';
    const b = await (await fetch(src)).blob();
    return N().upload(new File([b], 'd4.webp', { type: b.type }), kind, 'd4');
  }
  const stamp = s => (s ? s.length + ':' + s.slice(-24) : '');
  /* 시트 한 장의 이름 · 그림을 자리 문서로. 그림은 바뀌었을 때만 다시 올린다(px = 올린 그림의 표식) */
  async function fillSeat(pcId, chId) {
    const full = await N().DBS().makerGet('dnd4e_char', chId);
    if (!full) throw new Error('이 시트가 제작기에 없어요.');
    const d = full.data;
    const old = (N().data('pc', pcId) || {}).d4 || {};
    const face = d.face || d.port || d.tok || '';
    const port = d.port || d.stand || d.face || '';
    const px = [stamp(face), stamp(port)].join('|');
    const pics = px === old.px ? null : [await putPic(face, 'face'), await putPic(port, 'thumb')];
    return N().patch('pc', pcId, p => {
      p.name = d.name || p.name;
      p.sub = subOf(d);
      p.player = p.player || d.owner || '';
      if (pics) p.image = pics[0] || p.image || '';
      p.d4 = Object.assign({}, p.d4, { ch: chId, at: d.at || 0, px });
      if (pics) p.d4.port = pics[1];
    });
  }
  /* 제작기에 코드로 들어 있는 기본 세팅(js/presets.js)의 이름 — 고르는 창을 열 때만 한 번 읽는다 */
  let presets = null;
  function loadPresets() {
    presets =
      presets ||
      new Promise(done => {
        const s = document.createElement('script');
        s.src = URL4 + 'js/presets.js';
        s.onload = s.onerror = done;
        document.head.appendChild(s);
      });
    return presets.then(() => {
      for (const [id, p] of Object.entries(window.D4E_PRESETS || {})) if (!M.sets[id]) M.sets[id] = (p.set || {}).name || id;
    });
  }
  let syncing = false;
  async function syncSeats() {
    if (syncing || N().ST.plView) return;
    const late = N()
      .list('pc')
      .filter(p => mine(p.id) && chOf(p) && M.chars[chOf(p)] && (M.chars[chOf(p)].at || 0) > (p.d4.at || 0));
    if (!late.length) return;
    syncing = true;
    try {
      for (const p of late) await fillSeat(p.id, chOf(p));
      N().render();
    } catch (e) {
      N().toast('시트를 맞추지 못했어요: ' + e.message);
    } finally {
      syncing = false;
    }
  }
  /* 제작기와 같은 주소라 이 브라우저의 제작기 서명을 읽을 수 있다 — 아직 안 올린 시트는 GM 과 그 주인에게만 */
  function signed() {
    try {
      return localStorage.getItem('d4e_me') || '';
    } catch (e) {
      return '';
    }
  }
  const visible = c => !c.priv || N().gm() || (!!c.owner && c.owner === signed());
  /* 아직 어느 자리에도 안 이은 시트. 이은 팀이 있으면 그 팀 것만 */
  function free(all) {
    const used = new Set(N().list('pc').map(chOf));
    return Object.values(M.chars)
      .filter(c => !used.has(c.id) && (all || (teamId() && c.team === teamId())) && visible(c))
      .sort((a, b) => String(a.name).localeCompare(String(b.name), 'ko'));
  }
  async function newSeat(data) {
    const id = 'd4' + N().uid();
    await N().put('pc', id, Object.assign({ name: '', image: '', player: '', sub: '', order: N().list('pc').length, log: [] }, data), 'pub');
    return id;
  }
  async function seatFrom(chId) {
    const id = await newSeat({ name: (M.chars[chId] || {}).name || '' });
    await fillSeat(id, chId);
    return id;
  }

  /* ----- 팀 ----- */
  async function newTeam(name) {
    const id = 'team_' + Date.now().toString(36);
    await N().DBS().makerPut('dnd4e_cfg', id, { name, at: Date.now() });
    M.teams[id] = name;
    return id;
  }
  const setTeam = id => N().campPatch({ d4team: id });

  /* ----- 이야기 칸: 제작기 시트의 bio 에 바로 쓴다. 쓰기 직전에 다시 읽어 그 사이 고친 빌드를 덮지 않는다 ----- */
  async function saveBio(chId, bio) {
    const full = await N().DBS().makerGet('dnd4e_char', chId);
    if (!full) throw new Error('이 시트가 제작기에 없어요.');
    const d = Object.assign({}, full.data, { bio: Object.assign({}, full.data.bio, bio), at: Date.now() });
    await N().DBS().makerPut('dnd4e_char', chId, d);
    if (M.chars[chId]) Object.assign(M.chars[chId], { bio: d.bio });
  }

  /* 제작기 주소 뒤에 붙는 글(js/d4_frame.js 로 연다) */
  const sheetQ = (chId, more) => `?sheet=${encodeURIComponent(chId)}${more || ''}`;
  const newQ = name =>
    `?newch=1&team=${encodeURIComponent(teamId())}&set=${encodeURIComponent(campData().d4set || '')}&name=${encodeURIComponent(name || '')}`;
  window.NT_D4 = {
    URL4,
    M,
    on,
    ensure,
    load,
    teamId,
    setTeam,
    newTeam,
    loadPresets,
    row,
    chOf,
    mine,
    ko,
    subOf,
    free,
    newSeat,
    seatFrom,
    fillSeat,
    syncSeats,
    saveBio,
    sheetQ,
    newQ,
    campSet: () => campData().d4set || ''
  };
})();
