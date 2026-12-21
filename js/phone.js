/* ---------- PC 시트 휴대폰 (10-29 망령: 「휴대폰의 파티, 문자 기능을 대학 PC 시트에서 연동」) ----------
   이어 둔 웹툴 방(캠페인 설정 「세 도구 잇기」의 웹툴 방)의 휴대폰과 같은 것을 노트에서 연다. 따로 저장하지 않고 웹툴 방의 칸을 그대로 쓴다:
   · 파티 = 방 코드 pub[트레이너].phone.room (같은 코드끼리 파티원) · share=false 면 남의 목록에 안 뜬다
   · 문자 = om_log 의 chat 줄 data.sms = 방 id (party:코드 · dm:a|b · 단체방 · GM 방 rp.sms.rooms). 웹툴 휴대폰과 같은 줄이라 양쪽에 같이 뜬다
   · 연락처 = pub[트레이너].phone.book [{cid,n(등록 이름)}] — 10-30 웹툴 휴대폰과 같이: 연락처 카드(data.card)를 건네받아 「저장」, 등록 이름 ✎, 지우기 ✕. 단톡방 파티 초대(data.inv) 「참가」
   · 읽음 표시 · 연 1:1 방은 웹툴과 같은 열쇠(om_sms_seen · om_sms_open) — 같은 브라우저면 한쪽에서 읽으면 다른 쪽도 읽음
   신분: 같은 주소(mangryoung.github.io)의 웹툴이 이 브라우저에 남긴 계정 · GM 비밀값 · 좌석 비밀값을 om_whoami 에 물어 GM 또는 그 트레이너 좌석이면 보낼 수 있다.
   알림: PL 은 제 시트 트레이너, GM 은 마지막으로 연 휴대폰의 주인에게 온 문자를 노트 어느 탭에서든 띠링 + 오른쪽 아래 카드로 알린다 */
'use strict';
window.NT_PHONE = (() => {
  const N = () => window.NT;
  const { $, $$, esc, cssu } = window.NT;
  const DB = () => N().DBS();
  const SEEN_KEY = 'om_sms_seen',
    OPEN_KEY = 'om_sms_open';
  const PH = {
    room: '',
    id: null,
    st: null,
    log: [],
    at: 0,
    sub: null,
    loading: null,
    md: null,
    sid: '',
    scr: 'home',
    chat: '',
    draft: {},
    err: '',
    edit: '',
    as: ''
  };
  const LSg = (k, d) => {
    try {
      const v = localStorage.getItem(k);
      return v == null ? d : JSON.parse(v);
    } catch (e) {
      return d;
    }
  };
  const LSs = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  };
  const omRoom = () =>
    window.NT_LINK && NT_LINK.cur
      ? NT_LINK.cur()
      : (((N().ST.campInfo || {}).data || {}).om || {}).room || ''; /* 11-03 여러 방 — 이 브라우저에서 쓰는 방 */
  /* 11-02 망령 「PC 들 휴대폰으로도 게시판 · 캠페인이 이어진 웹툴의 게시판을 노트에서도」: 웹툴의 js/bbs_ui.js · css/bbs.css 를 웹툴 주소에서 불러와
    이어 둔 웹툴 방의 학교 게시판을 휴대폰 화면 안에 그린다. 글쓴이 = 휴대폰 주인, 신분 = 이 브라우저의 웹툴 신분(who) */
  const omBase = () =>
    String((window.NT_CONFIG || {}).oremasUrl || 'https://mangryoung.github.io/oremas/')
      .replace(/[#?].*$/, '')
      .replace(/index\.html$/, '')
      .replace(/\/?$/, '/');
  let BBSL = null;
  /* 11-03 감우: 웹툴 bbs_ui 의 판 번호(OM_BBS_UI.V)를 노트가 손으로 따라 적지 않는다 — 한 시간 단위 주소(?v=)로 불러오면 웹툴이 새 판을 올려도 한 시간 안에 따라온다.
    불러온 뒤 window.OM_BBS_UI.V 를 읽어 콘솔에 남긴다(어느 판을 쓰는지). 이미 페이지에 있으면 그것을 쓴다 */
  const bbsStamp = () => String(Math.floor(Date.now() / 3600000).toString(36));
  function bbsLoad() {
    if (window.OM_BBS_UI) return Promise.resolve(true);
    if (BBSL) return BBSL;
    const base = omBase();
    const v = bbsStamp();
    BBSL = new Promise(res => {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = base + 'css/bbs.css?v=' + v;
      document.head.appendChild(l);
      const s = document.createElement('script');
      s.src = base + 'js/bbs_ui.js?v=' + v;
      s.onload = () => {
        if (window.OM_BBS_UI) console.info('[노트] 웹툴 bbs_ui V' + (window.OM_BBS_UI.V || '?'));
        res(!!window.OM_BBS_UI);
      };
      s.onerror = () => {
        BBSL = null;
        res(false);
      };
      document.head.appendChild(s);
    });
    return BBSL;
  }
  /* 글쓴이 고르기 (노트 왼쪽 아래 「✎ 게시판」 창): GM 은 GM · 명단 트레이너 · 관계도 NPC, 좌석은 자기 트레이너 */
  function bbsAuthors() {
    const id = PH.id || {};
    const out = [];
    if (id.role === 'gm') {
      out.push({ cid: 'gm', n: 'GM', img: '', sub: '운영 · 공지', grp: '' });
      for (const t of Object.values(T()))
        if (t && t.name)
          out.push({ cid: t.id, n: t.name, img: t.image || '', sub: t.kind === 'npc' ? 'NPC 트레이너' : 'PC', grp: t.kind === 'npc' ? 'NPC' : 'PC' });
      const have = new Set(out.map(x => x.n));
      for (const [nid, n] of Object.entries(nodes())) {
        if (!n || !n.name || have.has(n.name) || n.kind === 'org') continue;
        have.add(n.name);
        out.push({
          cid: 'n:' + nid,
          n: n.name,
          img: n.img || cidImg('n:' + nid) || '',
          sub: '관계도 ' + (n.kind === 'pc' ? 'PC' : 'NPC'),
          grp: 'NPC'
        });
      }
      return out;
    }
    if (id.role === 'seat') {
      const t = T()[id.seat];
      if (t) out.push({ cid: t.id, n: t.name || '?', img: t.image || '', sub: '내 트레이너', grp: '내 캐릭터' });
    }
    return out;
  }
  function bbsEnv(canW) {
    const B = window.OM_BBS_UI;
    return {
      key: 'nt',
      room: () => PH.room,
      secret: () => (PH.id && PH.id.secret) || '',
      role: () => (canW() ? (PH.id && PH.id.role) || 'view' : 'view'),
      seat: () => (PH.id && PH.id.seat) || '',
      api: () => (PH.bbsApi = PH.bbsApi || B.apiFromRpc((fn, a) => DB().omRpc(fn, a))),
      upload: f => N().upload(f, 'photo', 'bbs'),
      toast: x => N().toast(x),
      notify: () => {
        try {
          if (DB().omBroadcast) DB().omBroadcast(PH.room, { t: 'bbs', room: PH.room, at: Date.now() });
        } catch (e) {}
      } /* 11-03: 웹툴 omEnv 처럼 같은 방 채널로 「게시판 새 글」 신호 — 웹툴 · 다른 노트가 바로 다시 읽는다 */,
      authors: bbsAuthors,
      roomName: () => (N().ST.campInfo || {}).name || '',
      calendar: () => (PH.st && PH.st.cal) || {},
      phone: bbsPhone()
    };
  }
  /* 11-02 망령 「노트 게시판도 왼쪽은 휴대폰처럼」: 게시판 창 왼쪽 칸의 앱 · 연락처를 이 노트의 휴대폰(open)으로 잇는다. 웹툴 트레이너만 휴대폰이 있다(관계도 인물 · GM 은 없음) */
  function bbsPhone() {
    return {
      tidOf: au => {
        const id = PH.id || {};
        if (id.role === 'seat') return T()[id.seat] ? id.seat : '';
        const c = (au && au.cid) || '';
        return T()[c] ? c : '';
      },
      apps: tid => [
        ['book', '📞', '연락처', tid ? cardsIn(tid).length : 0],
        ['sms', '💬', '문자', tid ? unreadAll(tid) : 0],
        ['party', '👥', '파티'],
        ['home', '📱', '휴대폰']
      ],
      book: tid =>
        bookOf(tid).map(e => {
          const real = cidName(e.cid);
          return {
            cid: e.cid,
            n: e.n || real,
            img: cidImg(e.cid),
            sub: [e.n && e.n !== real ? real : '', cidSub(e.cid)].filter(Boolean).join(' · ')
          };
        }),
      open: (tid, scr, cid) => {
        if (cid) {
          const id = dmId(tid, cid);
          const o = LSg(OPEN_KEY, []);
          if (!o.includes(id)) {
            o.push(id);
            LSs(OPEN_KEY, o.slice(-50));
          }
          return open(tid, 'chat', id);
        }
        return open(tid, scr === 'home' ? 'home' : scr);
      }
    };
  }
  function bbsMount(el) {
    const box = $('#ntphBbs', el);
    if (!box) return;
    const t = trOf(PH.sid);
    bbsLoad().then(ok => {
      if (!ok) {
        box.innerHTML = '<div class="ntph-empty sm">웹툴 게시판을 불러오지 못했어요.</div>';
        return;
      }
      if (!box.isConnected) return;
      try {
        window.OM_BBS_UI.mount(box, {
          who: t ? { cid: t.id, n: t.name || '?', img: t.image || '', sub: '휴대폰 주인' } : null,
          env: bbsEnv(() => canWrite(t))
        });
      } catch (e) {
        box.innerHTML = `<div class="ntph-empty sm">게시판을 그리지 못했어요<br><small>${esc(e.message || String(e))}</small></div>`;
      }
    });
  }
  /* 11-02 18:58 망령 「디스코드 설정은 세션 노트 오른쪽 위 웹툴 옆 버튼으로」: 웹툴 bbs_ui 의 dcMount 를 이어 둔 웹툴 방 · 이 브라우저의 웹툴 신분으로 */
  async function openDc() {
    const room = omRoom();
    if (!room) return N().toast('이 캠페인에 웹툴 방이 이어져 있지 않아요 — 설정 탭 「세 도구 잇기 → 웹툴 방」');
    const md = N().openModal(
      '<div class="mhead"><h2>🔗 디스코드 연동</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div id="ntDcBox"><div class="ntph-empty sm">불러오는 중…</div></div>',
      'ntdc-modal'
    );
    await load();
    const ok = await bbsLoad();
    const box = $('#ntDcBox', md);
    if (!box || !box.isConnected) return;
    if (!ok || !window.OM_BBS_UI.dcMount) {
      box.innerHTML = '<div class="ntph-empty sm">웹툴 게시판을 불러오지 못했어요.</div>';
      return;
    }
    window.OM_BBS_UI.dcMount(box, { env: bbsEnv(() => !!(PH.id && PH.id.secret && PH.id.role)) });
  }
  /* 11-02 망령 「세션 노트에도 만들어야지 — 거기서도 쉽게 적을 수 있어야」: 노트 어느 탭에서든 왼쪽 아래 「✎ 게시판」 → 이어 둔 웹툴 방의 학교 게시판 창 */
  async function openBoard() {
    const room = omRoom();
    if (!room) return N().toast('이 캠페인에 웹툴 방이 이어져 있지 않아요 — 설정 탭 「세 도구 잇기 → 웹툴 방」');
    const md = N().openModal(
      '<div class="mhead"><h2>학교 게시판</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div id="ntBbsBox" class="ntbbs-box"><div class="ntph-empty sm">불러오는 중…</div></div>',
      'ntbbs-modal'
    );
    await load();
    const ok = await bbsLoad();
    const box = $('#ntBbsBox', md);
    if (!box || !box.isConnected) return;
    if (!ok) {
      box.innerHTML = '<div class="ntph-empty sm">웹툴 게시판을 불러오지 못했어요.</div>';
      return;
    }
    try {
      window.OM_BBS_UI.mount(box, { who: null, compact: false, split: true, env: bbsEnv(() => !!(PH.id && PH.id.secret && PH.id.role)) });
    } catch (e) {
      box.innerHTML = `<div class="ntph-empty sm">게시판을 그리지 못했어요<br><small>${esc(e.message || String(e))}</small></div>`;
      return;
    }
    if (!(PH.id && PH.id.role)) N().toast('이 브라우저는 이어 둔 웹툴 방에 들어간 적이 없어 읽기만 해요 — 웹툴에서 한 번 들어오면 여기서도 써요');
  }
  function bbsFab() {
    let e = document.getElementById('ntbbsfab');
    const on = !!(N() && N().ST && N().ST.camp && omRoom());
    if (!on) {
      if (e) e.hidden = true;
      return;
    }
    if (!e) {
      e = document.createElement('button');
      e.type = 'button';
      e.id = 'ntbbsfab';
      e.className = 'ntbbsfab';
      e.title = '학교 게시판 (이어 둔 웹툴 방)';
      e.setAttribute('aria-label', '학교 게시판 열기');
      e.onclick = ev => {
        if (e._moved) {
          e._moved = false;
          return;
        }
        openBoard(ev);
      };
      document.body.appendChild(e);
      fabDrag(e);
    }
    const n = window.OM_BBS_UI ? window.OM_BBS_UI.unread() : 0;
    e.hidden = false;
    e.innerHTML = `<span aria-hidden="true">✎</span><span class="ntbbsfab-t">게시판</span>${n ? `<b>${n > 99 ? '99+' : n}</b>` : ''}`;
  }
  /* 11-07 망령 「게시판 위치 드래그해서 조정해 둘 수 있게」: 「✎ 게시판」 단추를 끌어 옮기면 이 브라우저에 남긴다(nt_bbsfab_pos · 화면 크기 비율). 오른쪽 클릭(길게 누르기) = 제자리로 */
  const FPK = 'nt_bbsfab_pos';
  function fabPlace(e) {
    let p = null;
    try {
      p = JSON.parse(localStorage.getItem(FPK) || 'null');
    } catch (x) {}
    if (!p) {
      e.style.left = '';
      e.style.top = '';
      e.style.bottom = '';
      e.style.right = '';
      return;
    }
    const w = e.offsetWidth || 110,
      h = e.offsetHeight || 38;
    const x = Math.round(Math.max(4, Math.min(innerWidth - w - 4, p.x * (innerWidth - w)))),
      y = Math.round(Math.max(4, Math.min(innerHeight - h - 4, p.y * (innerHeight - h))));
    e.style.left = x + 'px';
    e.style.top = y + 'px';
    e.style.bottom = 'auto';
    e.style.right = 'auto';
  }
  function fabDrag(e) {
    e.style.touchAction = 'none';
    e.title = '학교 게시판 (이어 둔 웹툴 방) — 끌어서 옮기기 · 오른쪽 클릭으로 제자리';
    let d = null;
    e.addEventListener('pointerdown', ev => {
      if (ev.button !== 0) return;
      const r = e.getBoundingClientRect();
      d = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, ox: ev.clientX - r.left, oy: ev.clientY - r.top, mv: false };
      addEventListener('pointermove', mvH);
      addEventListener('pointerup', end);
      addEventListener('pointercancel', end);
    });
    const mvH = ev => {
      if (!d || d.id !== ev.pointerId) return;
      if (!d.mv) {
        if (Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < 6) return;
        d.mv = true;
        try {
          e.setPointerCapture(ev.pointerId);
        } catch (x) {}
        e.classList.add('drag');
      }
      const w = e.offsetWidth,
        h = e.offsetHeight;
      const x = Math.max(4, Math.min(innerWidth - w - 4, ev.clientX - d.ox)),
        y = Math.max(4, Math.min(innerHeight - h - 4, ev.clientY - d.oy));
      e.style.left = x + 'px';
      e.style.top = y + 'px';
      e.style.bottom = 'auto';
      e.style.right = 'auto';
      ev.preventDefault();
    };
    const end = ev => {
      if (!d || d.id !== ev.pointerId) return;
      removeEventListener('pointermove', mvH);
      removeEventListener('pointerup', end);
      removeEventListener('pointercancel', end);
      if (d.mv) {
        e._moved = true;
        setTimeout(() => {
          e._moved = false;
        }, 400);
        e.classList.remove('drag');
        const w = e.offsetWidth,
          h = e.offsetHeight;
        const r = e.getBoundingClientRect();
        try {
          localStorage.setItem(
            FPK,
            JSON.stringify({
              x: Math.max(0, Math.min(1, r.left / Math.max(1, innerWidth - w))),
              y: Math.max(0, Math.min(1, r.top / Math.max(1, innerHeight - h)))
            })
          );
        } catch (x) {}
      }
      d = null;
    };
    e.addEventListener('contextmenu', ev => {
      if (e._moved || (d && d.mv)) {
        ev.preventDefault();
        return;
      }
      let had = false;
      try {
        had = !!localStorage.getItem(FPK);
        localStorage.removeItem(FPK);
      } catch (x) {}
      if (!had) return;
      ev.preventDefault();
      fabPlace(e);
      N().toast('게시판 단추를 제자리로 돌렸어요');
    });
    addEventListener('resize', () => fabPlace(e));
    setTimeout(() => fabPlace(e), 0);
  }
  setInterval(() => {
    try {
      bbsFab();
    } catch (e) {}
  }, 2000);
  const acctTok = () => {
    try {
      const a = JSON.parse(localStorage.getItem('om_acct') || sessionStorage.getItem('om_acct') || 'null');
      return (a && a.token) || '';
    } catch (e) {
      return '';
    }
  };
  /* 이 브라우저의 웹툴 신분 (계정 → GM 비밀값 → 좌석 비밀값 순) */
  async function who(room) {
    if (PH.id && PH.id.room === room) return PH.id;
    const C = [];
    const t = acctTok();
    if (t) C.push('u:' + t);
    const r = (LSg('om_rooms', []) || []).find(x => x && x.id === room);
    if (r && r.gm) C.push(r.gm);
    const si = LSg('om_seat_' + room, null);
    if (si && si.secret) C.push(si.secret);
    let best = null;
    for (const s of C) {
      try {
        const w = await DB().omWho(room, s);
        if (w === 'gm') {
          best = { room, secret: s, role: 'gm', seat: '' };
          break;
        }
        if (w && !best) best = { room, secret: s, role: 'seat', seat: String(w) };
      } catch (e) {}
    }
    PH.id = best || { room, secret: '', role: null, seat: '' };
    return PH.id;
  }
  /* 방 상태(명단 · 방 코드 · 관계도 이름 · GM 방) + 문자 줄. 두 번째부터는 마지막 줄 뒤에 온 것만 */
  async function load(force) {
    const room = omRoom();
    if (!room || !DB().omPhoneState) return null;
    if (PH.room !== room) {
      stopSub();
      Object.assign(PH, { room, id: null, st: null, log: [], at: 0 });
    }
    if (!force && PH.st && Date.now() - PH.at < 20000) return PH.st;
    if (PH.loading) return PH.loading;
    PH.loading = (async () => {
      try {
        await who(room);
        const last = PH.log.length ? PH.log[PH.log.length - 1].id : 0;
        const [st, rows] = await Promise.all([DB().omPhoneState(room), DB().omSms(room, last || null)]);
        PH.st = st || {};
        for (const r of rows || []) if (!PH.log.some(x => x.id === r.id)) PH.log.push(r);
        PH.log.sort((a, b) => a.id - b.id);
        PH.at = Date.now();
        PH.err = '';
        startSub();
      } catch (e) {
        PH.err = e.message || String(e);
        console.warn('phone', e);
      } finally {
        PH.loading = null;
      }
      badges();
      return PH.st;
    })();
    return PH.loading;
  }
  function startSub() {
    if (PH.sub || !DB().omSub) return;
    PH.sub = DB().omSub(PH.room, onLog, onEv);
  }
  /* 웹툴 방 채널의 신호: 게시판 새 글(t 'bbs') → 불러온 bbs_ui 에 넘긴다 */
  function onEv(p) {
    try {
      if (p && p.t === 'bbs' && window.OM_BBS_UI && OM_BBS_UI.onEvent) OM_BBS_UI.onEvent(p);
    } catch (e) {}
  }
  function stopSub() {
    if (PH.sub) {
      try {
        PH.sub();
      } catch (e) {}
      PH.sub = null;
    }
  }
  const T = () => (PH.st && PH.st.tr) || {};
  const nodes = () => (PH.st && PH.st.nodes) || {};
  /* 노트 시트(제작기 트레이너 id) → 웹툴 명단 트레이너 (같은 id 또는 mkId) */
  const trOf = sid => (sid ? Object.values(T()).find(t => t && (t.id === sid || t.mkId === sid)) || null : null);
  const phoneData = tid => (((PH.st && PH.st.pub) || {})[tid] || {}).phone || {};
  const codeOf = tid => String(phoneData(tid).room || '').trim();
  const shared = tid => phoneData(tid).share !== false && !(T()[tid] || {}).priv;
  const smsRows = () => PH.log.filter(r => r.kind === 'chat' && r.data && r.data.sms && r.data.sms !== 'sns');
  const logsOf = room => smsRows().filter(r => !r.data.room && r.data.sms === room);
  const ro = w => {
    const c =
      String(w || '')
        .trim()
        .slice(-1)
        .charCodeAt(0) - 0xac00;
    if (!(c >= 0 && c < 11172)) return '(으)로';
    const j = c % 28;
    return j === 0 || j === 8 ? '로' : '으로';
  }; /* 10-30 감우로 · 반디로 · 시온으로 */
  const dmId = (a, b) => 'dm:' + [a, b].sort().join('|');
  const dmMembers = id => (String(id).startsWith('dm:') ? id.slice(3).split('|') : null);
  function cidName(cid) {
    if (!cid) return '';
    if (cid === 'gm') return 'GM';
    if (cid.startsWith('n:')) {
      const n = nodes()[cid.slice(2)];
      return n ? n.name : '(사라진 사람)';
    }
    const t = T()[cid];
    if (t) return t.name || '';
    const s = ((PH.st && PH.st.seats) || {})[cid];
    return s && s.name ? s.name : '(사라진 사람)';
  }
  function cidImg(cid) {
    if (!cid || cid === 'gm') return '';
    if (cid.startsWith('n:')) {
      const n = nodes()[cid.slice(2)];
      if (!n) return '';
      if (n.img) return n.img;
      const t = Object.values(T()).find(x => x.name === n.name);
      return t ? t.image || '' : '';
    }
    const t = T()[cid];
    return t ? t.image || '' : '';
  }
  const cidKey = cid => {
    if (cid.startsWith('n:')) {
      const n = nodes()[cid.slice(2)];
      return n ? 'npc:' + n.name : '';
    }
    return cid;
  };
  /* 10-30 연락처 (웹툴 phone_ui.js 의 bookOf · nm 과 같은 규칙) */
  function bookOf(tid) {
    const pd = phoneData(tid);
    if (Array.isArray(pd.book)) return pd.book.filter(x => x && x.cid);
    return (pd.contacts || [])
      .map(id => nodes()[id])
      .filter(Boolean)
      .map(n => {
        const t = Object.values(T()).find(x => x.name === n.name);
        return { cid: t ? t.id : 'n:' + n.id, n: '' };
      });
  }
  const inBook = (me, cid) => bookOf(me).some(x => x.cid === cid);
  const nmOf = (me, cid) => {
    const e = bookOf(me).find(x => x.cid === cid);
    return (e && e.n) || cidName(cid);
  };
  /* 12-21 슬라임 「연락처 넣기에 멤버가 일부만 나온다」: 관계도 노드 종류 객원(guest) · PVP(pvp)도 PL 쪽 사람(웹툴 graph_ui PL_KINDS) — 예전엔 'pc' 만 쳐서 빠졌다 */
  const KIND_LAB = { pc: 'PC', guest: '객원', pvp: 'PVP', npc: 'NPC', org: '조직' };
  const PL_KINDS = ['pc', 'guest', 'pvp'];
  const nodeByName = name => Object.values(nodes()).find(n => n && n.name === name) || null;
  /* 사람의 종류: 관계도 노드에 적힌 것(객원 · PVP 까지) → 없으면 명단 트레이너의 PC/NPC */
  const cidKind = cid => {
    if (cid.startsWith('n:')) {
      const n = nodes()[cid.slice(2)];
      return n ? (KIND_LAB[n.kind] ? n.kind : 'npc') : '';
    }
    const t = T()[cid];
    if (!t) return '';
    const n = nodeByName(t.name);
    if (t.kind === 'npc') return 'npc';
    return n && PL_KINDS.includes(n.kind) ? n.kind : 'pc';
  };
  const cidSub = cid => KIND_LAB[cidKind(cid)] || '';
  const preview = d =>
    d.card ? '📇 ' + (d.card.name || '') + ' 연락처' : d.inv ? '👥 파티 초대 · ' + (d.inv.code || '') : d.t ? String(d.t) : d.img ? '(그림)' : '';
  function people(me) {
    const out = new Map();
    const put = cid => {
      if (cid && cid !== me && !out.has(cid)) out.set(cid, { cid, name: cidName(cid), sub: cidSub(cid), kind: cidKind(cid) });
    };
    /* 10-30 망령 「NPC 나 숨김이어도 문자는 되게, 다만 연락처 건네기를 받기 전엔 추가 목록에 안 떠야」 (웹툴 phone_ui.js people 과 같은 규칙):
     숨김(share=false · 비공개 시트) · NPC 트레이너 · 관계도의 NPC/조직 노드는 GM 이 아니면 이미 내 연락처에 있을 때만 */
    const okT = x => N().gm() || inBook(me, x.id) || (shared(x.id) && x.kind !== 'npc');
    for (const x of Object.values(T())) if (x && okT(x)) put(x.id);
    for (const n of Object.values(nodes())) {
      const t = Object.values(T()).find(x => x.name === n.name);
      if (t ? okT(t) : N().gm() || PL_KINDS.includes(n.kind) || inBook(me, 'n:' + n.id)) put(t ? t.id : 'n:' + n.id);
    }
    return [...out.values()].sort((a, b) => String(a.name).localeCompare(String(b.name), 'ko'));
  }
  const memberOf = (r, me) => !!r && (r.kind === 'party' ? r.id === 'party:' + codeOf(me) : r.kind === 'gm' ? true : (r.members || []).includes(me));
  function cardsIn(me) {
    const no = new Set(phoneData(me).cardx || []);
    const rs = rooms(me);
    const out = new Map();
    for (const r of smsRows()) {
      const c = r.data.card;
      if (!c || !c.cid || c.cid === me || r.data.cid === me || no.has(r.id) || inBook(me, c.cid)) continue;
      if (
        !memberOf(
          rs.find(x => x.id === r.data.sms),
          me
        )
      )
        continue;
      out.set(c.cid, { row: r, cid: c.cid, name: c.name || cidName(c.cid) });
    }
    return [...out.values()];
  }
  function invitesIn(me) {
    const my = codeOf(me);
    const rs = rooms(me);
    const out = new Map();
    for (const r of smsRows()) {
      const v = r.data.inv;
      if (!v || !v.code || v.code === my || r.data.cid === me) continue;
      const room = rs.find(x => x.id === r.data.sms);
      if (!memberOf(room, me)) continue;
      out.set(v.code, { row: r, code: v.code, rname: room.name || '' });
    }
    return [...out.values()];
  }
  /* 웹툴 휴대폰 rooms() 와 같은 규칙 (주인 cid 기준) */
  function rooms(me) {
    const out = new Map();
    const put = r => {
      if (r && r.id && !out.has(r.id)) out.set(r.id, r);
    };
    const code = codeOf(me);
    if (code) put({ id: 'party:' + code, name: '파티 · ' + code, members: [], kind: 'party' });
    for (const r of ((PH.st && PH.st.sms) || {}).rooms || []) if (r && r.id) put(Object.assign({ kind: 'gm', members: [] }, r));
    for (const row of smsRows()) {
      const d = row.data;
      if (d.room && d.room.name) {
        const o = out.get(d.sms);
        if (!o || o.kind === 'group') out.set(d.sms, { id: d.sms, name: d.room.name, members: d.room.members || [], kind: 'group' });
      }
    } /* 나중 정의가 이긴다 (초대 · 나가기) */
    for (const row of smsRows()) {
      const m = dmMembers(row.data.sms);
      if (m) put({ id: row.data.sms, members: m, kind: 'dm' });
    }
    for (const id of LSg(OPEN_KEY, [])) {
      const m = dmMembers(id);
      if (m) put({ id, members: m, kind: 'dm' });
    }
    const L = [...out.values()].filter(r => r.kind === 'party' || r.kind === 'gm' || (r.members || []).includes(me));
    for (const r of L)
      if (r.kind === 'dm') {
        r.other = (r.members || []).find(x => x !== me) || (r.members || [])[0];
        r.name = nmOf(me, r.other);
      }
    const last = id => {
      const x = logsOf(id);
      return x.length ? x[x.length - 1].id : 0;
    };
    L.sort((a, b) => last(b.id) - last(a.id));
    return L;
  }
  const seen = () => LSg(SEEN_KEY, {}) || {};
  function markSeen(room) {
    const l = logsOf(room);
    if (!l.length) return;
    const s = seen();
    if ((+s[room] || 0) >= l[l.length - 1].id) return;
    s[room] = l[l.length - 1].id;
    LSs(SEEN_KEY, s);
    badges();
  }
  const unread = (room, me) => {
    const last = +seen()[room] || 0;
    return logsOf(room).filter(r => r.id > last && r.data.cid !== me).length;
  };
  const unreadAll = me => rooms(me).reduce((a, r) => a + unread(r.id, me), 0);
  const canWrite = t => !!(PH.id && PH.id.secret && t && (PH.id.role === 'gm' || PH.id.seat === t.id));
  const hm = at => {
    const d = new Date(at);
    return isNaN(d) ? '' : `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  const av = (cid, cls) => {
    const u = cidImg(cid);
    const n = cidName(cid);
    return `<i class="ntph-av ${cls || ''} ${u ? '' : 'noimg'}" style="${u ? `background-image:url('${cssu(u)}')` : ''}">${u ? '' : esc([...(n || '?')][0] || '?')}</i>`;
  };
  const roomIcon = r =>
    r.kind === 'party'
      ? '<i class="ntph-av room">👥</i>'
      : r.kind === 'dm'
        ? av(r.other)
        : r.kind === 'gm'
          ? '<i class="ntph-av room">📣</i>'
          : '<i class="ntph-av room">💬</i>';

  /* ===== 휴대폰 창 ===== */
  function open(sid, scr, chat) {
    if (PH.sid !== sid) PH.as = '';
    PH.sid = sid;
    PH.scr = scr || 'home';
    PH.chat = chat || '';
    if (N().gm()) {
      try {
        localStorage.setItem('nt_ph_watch_' + N().ST.camp, sid);
      } catch (e) {}
    }
    const md = N().openModal(
      `<div class="ntph"><div class="ntph-bar"><span id="ntphClock"></span><span class="sp"></span><span>📶 🔋</span><button type="button" class="ntph-x" data-x title="닫기">✕</button></div><div class="ntph-scr" id="ntphS"><div class="ntph-empty">불러오는 중…</div></div><div class="ntph-home"><button type="button" data-ph="home" aria-label="홈"></button></div></div>`,
      'ntphm'
    );
    PH.md = md;
    const ck = () => {
      const c = $('#ntphClock', md);
      if (!c || !md.isConnected) return clearInterval(tk);
      c.textContent = hm(Date.now());
    };
    const tk = setInterval(ck, 20000);
    ck();
    md.addEventListener('click', onClick);
    md.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.isComposing && e.target.id === 'ntphIn') {
        e.preventDefault();
        send();
      }
    });
    md.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.isComposing || e.target.id !== 'ntphName') return;
      e.preventDefault();
      const ok = $('[data-ph="cnameok"]', md);
      if (ok) ok.click();
    });
    md.addEventListener('input', e => {
      if (e.target.id === 'ntphIn') PH.draft[PH.chat] = e.target.value;
      if (e.target.matches('[data-phq]')) bookFilter(e.target.value);
    });
    draw();
    load(true).then(draw);
  }
  function bookFilter(v) {
    const q = v.trim().toLowerCase();
    $$('.ntph-scr [data-q]', PH.md).forEach(r => (r.hidden = !!q && !r.dataset.q.includes(q)));
  }
  function draw() {
    const md = PH.md;
    if (!md || !md.isConnected) return;
    const el = $('#ntphS', md);
    if (!el) return;
    const keepIn = document.activeElement && document.activeElement.id === 'ntphIn';
    const caret = keepIn ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
    el.innerHTML = screen();
    if (PH.scr === 'bbs') bbsMount(el);
    if (PH.scr === 'chat') {
      const box = $('.ntph-msgs', el);
      if (box) box.scrollTop = box.scrollHeight;
      markSeen(PH.chat);
      if (keepIn) {
        const i = $('#ntphIn', el);
        if (i) {
          i.focus();
          i.setSelectionRange(Math.min(caret[0], i.value.length), Math.min(caret[1], i.value.length));
        }
      }
    }
    const f = $('#ntphFile', el);
    if (f)
      f.onchange = () => {
        const x = f.files && f.files[0];
        f.value = '';
        if (x) sendImg(x);
      };
  }
  function screen() {
    const room = omRoom();
    if (!room)
      return `<div class="ntph-empty">이 캠페인에 웹툴 방이 이어져 있지 않아요.<br><small>설정 탭 「세 도구 잇기 → 웹툴 방」에서 이으면 웹툴 휴대폰의 파티 · 문자를 여기서 써요.</small></div>`;
    if (!PH.st) return `<div class="ntph-empty">${PH.err ? '웹툴 방을 읽지 못했어요<br><small>' + esc(PH.err) + '</small>' : '불러오는 중…'}</div>`;
    const t = trOf(PH.sid);
    const p = N().data('pc', PH.sid) || N().data('npc', PH.sid) || {};
    const MKt = window.NT_MAKER && NT_MAKER.trainer(PH.sid);
    const nm = (MKt && MKt.name) || p.name || '';
    if (!t)
      return `<div class="ntph-empty">웹툴 방 명단에 「${esc(nm || PH.sid)}」이(가) 아직 없어요.<br><small>${N().gm() ? '시트의 「⚔ 웹툴로」로 명단에 넣거나, ' : ''}웹툴 시트 탭에서 「내 파티 불러오기」를 하면 휴대폰이 생겨요.</small></div>`;
    const me = t.id,
      W = canWrite(t);
    if (PH.scr === 'bbs')
      return `<div class="ntph-head"><button type="button" class="ntph-back" data-ph="home">‹</button><div><b>학교 게시판</b><small>${esc(t.name || nm)}${W ? '(으)로 써요' : ' · 보기만'} · 웹툴 방과 같은 게시판</small></div></div><div id="ntphBbs" class="ntph-bbs"><div class="ntph-empty sm">불러오는 중…</div></div>`;
    if (PH.scr === 'party') return party(t, me, W);
    if (PH.scr === 'book') return book(t, me, W);
    if (PH.scr === 'sms') return smsList(t, me, W);
    if (PH.scr === 'chat') return chat(t, me, W);
    const un = unreadAll(me);
    const code = codeOf(me);
    const rs = rooms(me)
      .map(r => ({ r, L: logsOf(r.id) }))
      .filter(x => x.L.length)
      .slice(0, 2);
    return `<div class="ntph-me">${av(me, 'big')}<div><b>${esc(t.name || nm)}</b><small>${code ? '파티 코드 ' + esc(code) : '파티 코드 없음'}${W ? '' : ' · 보기 전용'}</small></div></div>
   <div class="ntph-apps"><button type="button" data-ph="book"><i>📞${cardsIn(me).length ? `<em>${cardsIn(me).length}</em>` : ''}</i><span>연락처</span></button><button type="button" data-ph="party"><i>👥</i><span>파티</span></button><button type="button" data-ph="sms"><i>💬${un ? `<em>${un}</em>` : ''}</i><span>문자</span></button><button type="button" data-ph="bbs"><i>📋${window.OM_BBS_UI && window.OM_BBS_UI.unread() ? `<em>${window.OM_BBS_UI.unread()}</em>` : ''}</i><span>게시판</span></button><a href="${esc(window.NT_LINK ? NT_LINK.omUrl(room) : '#')}" target="oremas" rel="noopener"><i>🎲</i><span>웹툴</span></a></div>
   ${
     rs.length
       ? `<div class="ntph-sec">최근 문자</div>${rs
           .map(({ r, L }) => {
             const l = L[L.length - 1];
             const u = unread(r.id, me);
             return `<button type="button" class="ntph-row" data-ph="chat" data-room="${esc(r.id)}">${roomIcon(r)}<span class="ntph-rt"><b>${esc(r.name || '')}${u ? `<em>${u}</em>` : ''}</b><small>${esc(l.data.as || l.who || '')}: ${esc(preview(l.data))}</small></span><small class="ntph-tm">${hm(l.at)}</small></button>`;
           })
           .join('')}`
       : ''
   }
   ${W ? '' : `<div class="ntph-note">${PH.id && PH.id.role ? '이 브라우저는 웹툴 방에 다른 좌석으로 들어가 있어요 — 보기만 해요.' : '이 브라우저에서 웹툴 방에 들어간 적이 없어 보기만 해요. 웹툴에서 이 트레이너 좌석(또는 GM)으로 한 번 들어오면 여기서도 보낼 수 있어요.'}</div>`}`;
  }
  function party(t, me, W) {
    const code = codeOf(me);
    const mem = Object.values(T()).filter(x => x && (x.id === me || (code && codeOf(x.id) === code && shared(x.id))));
    return `<div class="ntph-head"><button type="button" class="ntph-back" data-ph="home">‹</button><div><b>파티</b><small>${code ? '방 ' + esc(code) : '방 코드 없음'}</small></div></div>
   <div class="ntph-code"><input type="text" id="ntphCode" data-nodirty value="${esc(code)}" placeholder="파티 코드 (예: velvet-01)" ${W ? '' : 'readonly'}>${W ? `<button type="button" class="btn sm pri" data-ph="codego">맺기</button>${code ? '<button type="button" class="btn sm ghost" data-ph="codeout">나가기</button>' : ''}` : ''}</div>
   ${W ? `<label class="ntph-share"><input type="checkbox" id="ntphShare" data-nodirty ${shared(me) ? 'checked' : ''}> 「${esc(t.name || '')}」를 방에 공유 (끄면 남의 파티 목록에 안 떠요)</label>` : ''}
   <div class="ntph-small">같은 코드를 넣은 사람끼리 파티가 돼요. 단톡방에서 「👥 파티」를 누르면 방 사람들에게 초대가 가요.</div>
   ${(() => {
     const IV = invitesIn(me);
     return IV.length
       ? `<div class="ntph-sec">받은 초대 <small>${IV.length}</small></div>${IV.map(x => `<div class="ntph-row"><i class="ntph-av room">👥</i><span class="ntph-rt"><b>${esc(x.code)}</b><small>${esc(x.row.data.as || '')} · ${esc(x.rname)}</small></span>${W ? `<button type="button" class="btn xs pri" data-ph="invjoin" data-code="${esc(x.code)}">참가</button>` : ''}</div>`).join('')}`
       : '';
   })()}
   <div class="ntph-sec">파티원 <small>${mem.length}</small>${W && mem.length > 2 ? '<button type="button" class="btn xs ghost" data-ph="grp">＋ 단체방</button>' : ''}</div>
   ${mem.map(x => `<div class="ntph-row">${av(x.id)}<span class="ntph-rt"><b>${esc(x.name || '')}${x.id === me ? ' <u>나</u>' : ''}${x.kind === 'npc' ? ' <u>NPC</u>' : ''}</b><small>${shared(x.id) ? '' : '비공개 · '}${esc(codeOf(x.id) || '')}</small></span>${x.id === me ? '' : `<button type="button" class="btn xs" data-ph="dm" data-cid="${esc(x.id)}">💬</button>`}</div>`).join('')}
   ${code && mem.length < 2 ? '<div class="ntph-small">아직 같은 코드를 넣은 사람이 없어요.</div>' : ''}`;
  }
  /* 연락처 한 줄. 이름 고치기(PH.edit)가 켜진 줄은 그 자리에서 입력칸 */
  function bookRow(e, me, W) {
    const real = cidName(e.cid);
    const sub = [e.n && e.n !== real ? real : '', cidSub(e.cid)].filter(Boolean).join(' · ');
    if (W && PH.edit === e.cid)
      return `<div class="ntph-row ntph-edit">${av(e.cid)}<input type="text" id="ntphName" data-nodirty maxlength="30" value="${esc(e.n || '')}" placeholder="${esc(real)} (비우면 본명)"><button type="button" class="btn xs pri" data-ph="cnameok" data-cid="${esc(e.cid)}">확인</button><button type="button" class="btn xs ghost" data-ph="cnameno">취소</button></div>`;
    const tools = W
      ? `<button type="button" class="btn xs" data-ph="dm" data-cid="${esc(e.cid)}" title="1:1 문자">💬 문자</button><button type="button" class="btn xs ghost" data-ph="cname" data-cid="${esc(e.cid)}" title="등록 이름 바꾸기">✎</button><button type="button" class="btn xs ghost" data-ph="cdel" data-cid="${esc(e.cid)}" title="연락처에서 지우기">✕</button>`
      : '';
    return `<div class="ntph-row" data-q="${esc((e.n + ' ' + real).toLowerCase())}">${av(e.cid)}<span class="ntph-rt"><b>${esc(e.n || real)}</b><small>${esc(sub)}</small></span>${tools}</div>`;
  }
  function book(t, me, W) {
    const B = bookOf(me);
    const P = cardsIn(me);
    const rest = people(me).filter(x => !inBook(me, x.cid)).length;
    const empty = `<div class="ntph-empty sm">아직 아무도 없어요.<br><small>「＋ 넣기」로 이 방의 사람을 넣거나, 「📇 건네기」로 내 연락처를 주고받아요.</small>${W && rest ? `<br><button type="button" class="btn sm pri" data-ph="add" style="margin-top:10px">＋ 사람 넣기 (${rest}명)</button>` : ''}</div>`;
    return `<div class="ntph-head"><button type="button" class="ntph-back" data-ph="home">‹</button><div><b>연락처</b><small>${esc(t.name || '')} · ${B.length}명</small></div>${W ? '<button type="button" class="btn xs" data-ph="give" title="내 연락처 카드를 건네요">📇 건네기</button><button type="button" class="btn xs pri" data-ph="add" title="이 방의 사람을 내 연락처에 넣어요">＋ 넣기</button>' : ''}</div>
   ${P.length ? `<div class="ntph-sec">받은 연락처 <small>${P.length}</small></div>${P.map(c => `<div class="ntph-row ntph-cardin">${av(c.cid)}<span class="ntph-rt"><b>📇 ${esc(c.name)}</b><small>${esc(c.row.data.as || '')} 이(가) 건넨 연락처</small></span>${W ? `<button type="button" class="btn xs pri" data-ph="csave" data-cid="${esc(c.cid)}">저장</button><button type="button" class="btn xs ghost" data-ph="cx" data-id="${c.row.id}">✕</button>` : ''}</div>`).join('')}` : ''}
   <div class="ntph-sec">내 연락처 <small>${B.length}</small></div>
   ${B.length > 6 ? '<input type="search" class="ntph-q" data-nodirty data-phq placeholder="🔍 이름으로 찾기">' : ''}
   ${B.map(e => bookRow(e, me, W)).join('') || empty}`;
  }
  function smsList(t, me, W) {
    const rs = rooms(me);
    return `<div class="ntph-head green"><button type="button" class="ntph-back" data-ph="home">‹</button><div><b>문자</b><small>${esc(t.name || '')} · 웹툴 휴대폰과 같은 방</small></div>${W ? '<button type="button" class="btn xs" data-ph="grp">＋ 단톡방</button>' : ''}</div>
   ${
     rs.length
       ? rs
           .map(r => {
             const L = logsOf(r.id);
             const l = L[L.length - 1];
             const u = unread(r.id, me);
             return `<button type="button" class="ntph-row" data-ph="chat" data-room="${esc(r.id)}">${roomIcon(r)}<span class="ntph-rt"><b>${esc(r.name || '')}${u ? `<em>${u}</em>` : ''}</b><small>${l ? esc((l.data.as || l.who || '') + ': ' + preview(l.data)) : '아직 메시지가 없어요'}</small></span>${l ? `<small class="ntph-tm">${hm(l.at)}</small>` : ''}</button>`;
           })
           .join('')
       : `<div class="ntph-empty sm">문자 방이 없어요.<br><small>연락처에서 💬 로 1:1, 「＋ 단톡방」으로 여럿과 얘기해요. 파티 코드를 맺으면 파티 방도 생겨요.</small></div>`
   }`;
  }
  function chat(t, me, W) {
    const r = rooms(me).find(x => x.id === PH.chat);
    if (!r) {
      PH.scr = 'sms';
      return smsList(t, me, W);
    }
    const S = spkOf(t);
    const L = logsOf(r.id);
    let day = '',
      pk = '',
      pt = 0;
    const rows = L.map(x => {
      const d = x.data;
      const at = new Date(x.at);
      const dd = isNaN(at) ? '' : `${at.getMonth() + 1}/${at.getDate()}`;
      let head = '';
      if (dd && dd !== day) {
        day = dd;
        head = `<div class="ntph-day">${dd}</div>`;
      }
      const mine = d.cid ? d.cid === me : d.k === me;
      const k = d.cid || d.k || d.as;
      const cont = !head && k === pk && +at - pt < 180000;
      pk = k;
      pt = +at || 0;
      const txt = esc(d.t || '').replace(/@([^\s@]+)/g, '<span class="ntph-at">@$1</span>');
      return (
        head +
        `<div class="ntph-msg ${mine ? 'me' : ''} ${cont ? 'cont' : ''}">${mine ? '' : av(d.cid || '', 'sm')}<div class="ntph-mb">${cont || mine ? '' : `<small class="ntph-mn">${esc((d.cid && inBook(me, d.cid) ? nmOf(me, d.cid) : '') || d.as || x.who || '')}</small>`}${d.img ? `<a class="ntph-pic" href="${esc(d.img)}" target="_blank" rel="noopener"><img src="${esc(d.img)}" alt="" loading="lazy"></a>` : ''}${d.t ? `<div class="ntph-bub">${txt}</div>` : ''}${d.card ? `<div class="ntph-bub ntph-cardb">${av(d.card.cid, 'sm')}<span><small>📇 연락처</small><b>${esc(d.card.name || cidName(d.card.cid))}</b></span>${!mine && W ? (d.card.cid === me || inBook(me, d.card.cid) ? '<em>저장됨</em>' : `<button type="button" class="btn xs pri" data-ph="csave" data-cid="${esc(d.card.cid)}">저장</button>`) : ''}</div>` : ''}${d.inv ? `<div class="ntph-bub ntph-cardb"><i class="ntph-av sm room">👥</i><span><small>파티 초대</small><b>${esc(d.inv.code)}</b></span>${W ? (codeOf(me) === d.inv.code ? '<em>참가 중</em>' : mine ? '' : `<button type="button" class="btn xs pri" data-ph="invjoin" data-code="${esc(d.inv.code)}">참가</button>`) : ''}</div>` : ''}<small class="ntph-mt">${hm(x.at)}</small></div></div>`
      );
    }).join('');
    const mem = r.kind === 'group' ? (r.members || []).map(c => nmOf(me, c)).join(' · ') : r.kind === 'dm' ? '1:1' : '모두';
    const tools =
      W && memberOf(r, me)
        ? `${r.kind !== 'party' ? '<button type="button" class="btn xs ghost" data-ph="csend" title="이 방에 내 연락처 카드">📇</button>' : ''}${r.kind === 'group' ? '<button type="button" class="btn xs ghost" data-ph="pinv" title="이 단톡방 사람들과 파티">👥 파티</button><button type="button" class="btn xs ghost" data-ph="gmem" title="방 사람 보기 · 초대 · 나가기">⋯</button>' : ''}`
        : '';
    return `<div class="ntph-head green"><button type="button" class="ntph-back" data-ph="sms">‹</button><div><b>${esc(r.name || '')}</b><small>${esc(mem)} · ${L.length}개</small></div>${tools}</div>
   <div class="ntph-msgs">${rows || '<div class="ntph-empty sm">첫 메시지를 보내 봐요</div>'}</div>
   ${W ? `<div class="ntph-in">${isGmId() ? `<button type="button" class="ntph-spkbtn" data-ph="spk" title="말하는 사람 바꾸기 — 지금 ${esc(S.name)}">${av(S.cid, 'sm')}<i>▴</i></button>` : ''}<label class="ntph-clip" title="그림 보내기">📎<input type="file" accept="image/*" id="ntphFile" hidden></label><input type="text" id="ntphIn" data-nodirty placeholder="${esc(S.name)}${ro(S.name)} 보내기" value="${esc(PH.draft[r.id] || '')}"><button type="button" class="btn pri sm" data-ph="send">➤</button></div>` : '<div class="ntph-note">보기 전용이에요</div>'}`;
  }
  function onClick(e) {
    const b = e.target.closest('[data-ph]');
    if (!b) return;
    const a = b.dataset.ph;
    const t = trOf(PH.sid);
    if (a === 'bbs') {
      PH.scr = 'bbs';
      draw();
      return;
    }
    if (a === 'home' || a === 'party' || a === 'sms' || a === 'book') {
      PH.scr = a;
      draw();
      if (a !== 'home') load().then(draw);
      return;
    }
    if (a === 'chat') {
      PH.scr = 'chat';
      PH.chat = b.dataset.room;
      draw();
      return;
    }
    if (a === 'send') return send();
    if (!t || !canWrite(t)) return;
    if (a === 'dm') {
      const id = dmId(t.id, b.dataset.cid);
      rememberOpen(id);
      PH.scr = 'chat';
      PH.chat = id;
      draw();
      return;
    }
    if (a === 'codego' || a === 'codeout') {
      const v = a === 'codeout' ? '' : ($('#ntphCode', PH.md).value || '').trim();
      const sh = $('#ntphShare', PH.md);
      return setCode(t.id, v, sh ? sh.checked : undefined)
        .then(() => {
          N().toast(v ? `방 코드 「${v}」로 파티를 맺었어요` : '방 코드를 비웠어요');
          draw();
        })
        .catch(x => N().toast('바꾸지 못했어요: ' + x.message));
    }
    if (a === 'grp') return newGroup(t);
    if (a === 'csave') {
      const c = b.dataset.cid;
      if (inBook(t.id, c)) return;
      return setBook(t.id, [...bookOf(t.id), { cid: c, n: '', at: Date.now() }])
        .then(() => {
          N().toast(`「${cidName(c)}」을(를) 연락처에 넣었어요`);
          draw();
        })
        .catch(x => N().toast('넣지 못했어요: ' + x.message));
    }
    if (a === 'cx')
      return setPhone(t.id, 'cardx', [...(phoneData(t.id).cardx || []), +b.dataset.id].slice(-100))
        .then(draw)
        .catch(x => N().toast(x.message));
    if (a === 'cdel') {
      const c = b.dataset.cid;
      if (!confirm(`「${nmOf(t.id, c)}」을(를) 연락처에서 지울까요? (주고받은 문자는 남아요)`)) return;
      return setBook(
        t.id,
        bookOf(t.id).filter(x => x.cid !== c)
      )
        .then(draw)
        .catch(x => N().toast(x.message));
    }
    if (a === 'cname' || a === 'cnameno') {
      PH.edit = a === 'cname' ? b.dataset.cid : '';
      draw();
      const i = $('#ntphName', PH.md);
      if (i) i.focus();
      return;
    }
    if (a === 'cnameok') return saveName(t, b.dataset.cid);
    if (a === 'gmem') return groupSheet(t);
    if (a === 'spk') return spkSheet(t);
    if (a === 'ginv') return groupInvite(t);
    if (a === 'gout') return groupLeave(t);
    if (a === 'invjoin') {
      const code = b.dataset.code;
      return setCode(t.id, code)
        .then(() => {
          N().toast(`파티 「${code}」에 들어갔어요`);
          draw();
        })
        .catch(x => N().toast(x.message));
    }
    if (a === 'csend')
      return sendCard(t, PH.chat)
        .then(() => {
          N().toast('연락처 카드를 보냈어요');
          setTimeout(() => load(true).then(draw), 1200);
        })
        .catch(x => N().toast(x.message));
    if (a === 'pinv') {
      const r = rooms(t.id).find(x => x.id === PH.chat);
      if (!r) return;
      let code = codeOf(t.id);
      if (!code)
        code =
          (String(r.name)
            .replace(/[^\w가-힣]+/g, '-')
            .replace(/^-|-$/g, '')
            .slice(0, 14) || 'party') +
          '-' +
          Math.random().toString(36).slice(2, 5);
      if (!confirm(`이 단톡방 사람들에게 파티 「${code}」 초대를 보낼까요?${codeOf(t.id) ? '' : '\n(나도 이 코드로 들어가요)'}`)) return;
      return (async () => {
        if (!codeOf(t.id)) await setCode(t.id, code);
        await DB().omLogAdd(PH.room, PH.id.secret, 'chat', t.name || '', {
          t: '',
          sms: r.id,
          as: t.name || '',
          k: cidKey(t.id),
          cid: t.id,
          inv: { code }
        });
        setTimeout(() => load(true).then(draw), 1200);
      })().catch(x => N().toast(x.message));
    }
    if (a === 'give' || a === 'add') return pickPeople(t, a);
  }
  /* 내 휴대폰의 한 칸 쓰기 (휴대폰이 아직 없으면 통째로) */
  async function setPhone(tid, key, val) {
    const S = PH.id,
      room = PH.room;
    const pub = (PH.st.pub = PH.st.pub || {});
    const has = pub[tid] && pub[tid].phone;
    if (!has) {
      if (S.role === 'gm' && !pub[tid]) await DB().omPut(room, S.secret, ['pub', tid], {});
      const ph = { log: {}, memo: '', contacts: [], notes: [], [key]: val };
      await DB().omPut(room, S.secret, ['pub', tid, 'phone'], ph);
      pub[tid] = Object.assign({}, pub[tid] || {}, { phone: ph });
      return;
    }
    await DB().omPut(room, S.secret, ['pub', tid, 'phone', key], val);
    pub[tid].phone = Object.assign({}, pub[tid].phone, { [key]: val });
  }
  const setBook = (tid, list) => {
    const u = new Set();
    return setPhone(
      tid,
      'book',
      list.filter(x => x && x.cid && !u.has(x.cid) && u.add(x.cid))
    );
  };
  const sendCard = (t, room) =>
    DB().omLogAdd(PH.room, PH.id.secret, 'chat', t.name || '', {
      t: '',
      sms: room,
      as: t.name || '',
      k: cidKey(t.id),
      cid: t.id,
      card: { cid: t.id, name: t.name || '' }
    });
  /* ----- 휴대폰 안의 아래 판 (12-21 슬라임 「이거 ui 도 조작도 개선 좀 필요하겠다 휴대폰 쪽」): 고르기 · 방 사람 보기는 노트의 큰 창 대신 휴대폰 화면 안에서 올라온다 (웹툴 phone_ui sheet 와 같은 꼴) ----- */
  function sheet(title, body) {
    closeSheet();
    const w = document.createElement('div');
    w.className = 'ntph-sheetwrap';
    w.innerHTML = `<div class="ntph-sheetbg" data-shx></div><div class="ntph-sheet"><div class="ntph-sheeth"><b>${title}</b><button type="button" class="ntph-x" data-shx title="닫기">✕</button></div><div class="ntph-sheetb">${body}</div></div>`;
    $('.ntph', PH.md).appendChild(w);
    $$('[data-shx]', w).forEach(x => (x.onclick = closeSheet));
    return w;
  }
  function closeSheet() {
    const w = PH.md && $('.ntph-sheetwrap', PH.md);
    if (w) w.remove();
  }
  const pickRow = (x, me) =>
    `<label class="ntph-row ntph-pk" data-q="${esc(String(x.name).toLowerCase())}" data-k="${esc(x.kind || '')}"><input type="checkbox" value="${esc(x.cid)}" data-pk>${av(x.cid)}<span class="ntph-rt"><b>${esc(x.name)}</b><small>${esc([x.sub, inBook(me, x.cid) ? '내 연락처' : ''].filter(Boolean).join(' · '))}</small></span><i class="ntph-ck">✓</i></label>`;
  /* 고르기 판: L = [{cid, name, sub, kind}], o = {hint, ok(단추 글), extra(아래 칸 html), one(한 명만)}. cb(cids, 판 요소) */
  function pickSheet(t, title, L, o, cb) {
    const kinds = Object.keys(KIND_LAB).filter(k => L.some(x => x.kind === k));
    const chips =
      kinds.length > 1
        ? `<div class="ntph-chips"><button type="button" class="on" data-pkk="">전체 ${L.length}</button>${kinds.map(k => `<button type="button" data-pkk="${k}">${KIND_LAB[k]} ${L.filter(x => x.kind === k).length}</button>`).join('')}</div>`
        : '';
    const w = sheet(
      title,
      `<div class="ntph-small">${o.hint || ''}</div>${o.top || ''}<input type="search" class="ntph-q" data-nodirty data-pkq placeholder="🔍 이름으로 찾기">${chips}
   <div class="ntph-pkl">${L.map(x => pickRow(x, t.id)).join('')}<div class="ntph-empty sm" data-pknone hidden>찾는 사람이 없어요</div></div>
   ${o.extra || ''}<div class="ntph-pkf"><button type="button" class="btn sm ghost" data-pkall>보이는 사람 모두</button><span class="sp"></span><button type="button" class="btn pri" data-pkok>${o.ok}</button></div>`
    );
    let kind = '';
    const rows = $$('.ntph-pk', w);
    const count = () => {
      const n = $$('[data-pk]:checked', w).length;
      $('[data-pkok]', w).textContent = n ? `${o.ok} (${n}명)` : o.ok;
    };
    const filter = () => {
      const v = $('[data-pkq]', w).value.trim().toLowerCase();
      let shown = 0;
      rows.forEach(r => {
        const on = (!v || r.dataset.q.includes(v)) && (!kind || r.dataset.k === kind);
        r.hidden = !on;
        if (on) shown++;
      });
      $('[data-pknone]', w).hidden = shown > 0;
    };
    $('[data-pkq]', w).oninput = filter;
    $$('[data-pkk]', w).forEach(
      c =>
        (c.onclick = () => {
          kind = c.dataset.pkk;
          $$('[data-pkk]', w).forEach(x => x.classList.toggle('on', x === c));
          filter();
        })
    );
    w.addEventListener('change', count);
    $('[data-pkall]', w).onclick = () => {
      const vis = rows.filter(r => !r.hidden).map(r => $('[data-pk]', r));
      const all = vis.every(x => x.checked);
      vis.forEach(x => (x.checked = !all));
      count();
    };
    $('[data-pkok]', w).onclick = async () => {
      const ids = $$('[data-pk]:checked', w).map(x => x.value);
      if (!ids.length) return N().toast('사람을 골라요');
      try {
        if ((await cb(ids, w)) === false) return;
        closeSheet();
        setTimeout(() => load(true).then(draw), 1200);
      } catch (e) {
        N().toast('하지 못했어요: ' + e.message);
      }
    };
    return w;
  }
  const rememberOpen = id => {
    const o = LSg(OPEN_KEY, []);
    if (o.includes(id)) return;
    o.push(id);
    LSs(OPEN_KEY, o.slice(-50));
  };
  const addToBook = (t, ids) => {
    const B = bookOf(t.id);
    return setBook(t.id, [...B, ...ids.filter(c => !B.some(x => x.cid === c)).map(c => ({ cid: c, n: '', at: Date.now() }))]);
  };
  /* 건네기 · 추가: 이 방의 사람 고르기 */
  function pickPeople(t, mode) {
    const L = people(t.id).filter(x => mode === 'give' || !inBook(t.id, x.cid));
    if (!L.length) return N().toast(mode === 'give' ? '건넬 사람이 없어요' : '더 넣을 사람이 없어요');
    if (mode === 'add')
      return pickSheet(
        t,
        '연락처에 넣기',
        L,
        { hint: '이 웹툴 방의 사람 중에서 골라요. NPC 는 연락처 카드를 건네받아야 나와요.', ok: '넣기' },
        async ids => {
          await addToBook(t, ids);
          N().toast(`${ids.length}명을 넣었어요`);
          draw();
        }
      );
    const extra = '<label class="ntph-share"><input type="checkbox" data-pkback checked> 받는 사람도 내 연락처에 넣기 (서로 주고받기)</label>';
    return pickSheet(
      t,
      '📇 내 연락처 건네기',
      L,
      { hint: `「${esc(t.name || '')}」의 연락처 카드를 1:1 문자로 보내요. 받은 사람이 「저장」하면 그쪽 연락처에 들어가요.`, ok: '건네기', extra },
      async (ids, w) => {
        for (const c of ids) {
          rememberOpen(dmId(t.id, c));
          await sendCard(t, dmId(t.id, c));
        }
        if ($('[data-pkback]', w).checked) await addToBook(t, ids);
        N().toast(`연락처를 ${ids.length}명에게 건넸어요`);
        draw();
      }
    );
  }
  async function saveName(t, cid) {
    const real = cidName(cid);
    const n = (($('#ntphName', PH.md) || {}).value || '').trim().slice(0, 30);
    PH.edit = '';
    try {
      await setBook(
        t.id,
        bookOf(t.id).map(x => (x.cid === cid ? Object.assign({}, x, { n: n === real ? '' : n }) : x))
      );
    } catch (e) {
      N().toast(e.message);
    }
    draw();
  }
  document.addEventListener('change', e => {
    if (e.target && e.target.id === 'ntphShare') {
      const t = trOf(PH.sid);
      if (t && canWrite(t))
        setCode(t.id, codeOf(t.id), e.target.checked)
          .then(draw)
          .catch(x => N().toast('바꾸지 못했어요: ' + x.message));
    }
  });
  async function setCode(tid, code, share) {
    const S = PH.id,
      room = PH.room;
    const pub = (PH.st.pub = PH.st.pub || {});
    const has = pub[tid] && pub[tid].phone;
    if (!has) {
      if (S.role === 'gm' && !pub[tid]) await DB().omPut(room, S.secret, ['pub', tid], {});
      const ph = Object.assign({ log: {}, memo: '', contacts: [], notes: [], room: code }, share === false ? { share: false } : {});
      await DB().omPut(room, S.secret, ['pub', tid, 'phone'], ph);
      pub[tid] = Object.assign({}, pub[tid] || {}, { phone: ph });
      return;
    }
    if (code !== codeOf(tid)) await DB().omPut(room, S.secret, ['pub', tid, 'phone', 'room'], code);
    if (share != null && share !== (phoneData(tid).share !== false)) await DB().omPut(room, S.secret, ['pub', tid, 'phone', 'share'], share);
    pub[tid].phone = Object.assign({}, pub[tid].phone, { room: code }, share != null ? { share } : {});
  }
  /* 12-21 망령 「GM의 경우 폰에서 말할 수 있는 화자 변경하는 기능」 · 「GM으로써도 휴대폰에서 말할 수 있게」 (웹툴 phone_ui spk 와 같은 규칙):
     웹툴 GM 신분이면 대화방 입력칸에서 화자를 따로 고른다(PH.as — 'gm' 이면 GM 본인). 고르지 않았으면 휴대폰 주인 */
  const isGmId = () => !!(PH.id && PH.id.secret && PH.id.role === 'gm');
  function spkOf(t) {
    const cid = (isGmId() && PH.as) || t.id;
    return { cid, name: cidName(cid) || t.name || '', k: cidKey(cid) };
  }
  /* 이 방에서 말할 만한 사람(주인 · GM · 방 사람)을 앞에, 나머지 모두를 뒤에 */
  function spkCands(t, r) {
    const inRoom =
      r.kind === 'party'
        ? Object.values(T())
            .filter(x => 'party:' + codeOf(x.id) === r.id)
            .map(x => x.id)
        : r.kind === 'dm'
          ? r.id.slice(3).split('|')
          : r.members || [];
    const here = [...new Set([t.id, 'gm', ...inRoom])].filter(Boolean);
    const rest = people(t.id)
      .map(x => x.cid)
      .filter(cid => !here.includes(cid));
    return { here, rest };
  }
  function spkSheet(t) {
    const r = rooms(t.id).find(x => x.id === PH.chat);
    if (!r) return;
    const now = spkOf(t).cid;
    const C = spkCands(t, r);
    const row = cid =>
      `<button type="button" class="ntph-row ntph-spk ${cid === now ? 'on' : ''}" data-spk="${esc(cid)}" data-q="${esc(cidName(cid).toLowerCase())}">${av(cid)}<span class="ntph-rt"><b>${esc(cidName(cid))}</b><small>${esc(cid === 'gm' ? '운영 · 공지' : cidSub(cid))}</small></span></button>`;
    const w = sheet(
      '말하는 사람',
      `<div class="ntph-small">이 방에서 누구로 말할지 골라요. 고른 사람은 다른 휴대폰을 열 때까지 그대로예요.</div><input type="search" class="ntph-q" data-nodirty data-spkq placeholder="🔍 이름으로 찾기">
   <div class="ntph-pkl"><div class="ntph-sec">이 방</div>${C.here.map(row).join('')}${C.rest.length ? '<div class="ntph-sec">그 밖의 사람</div>' + C.rest.map(row).join('') : ''}</div>`
    );
    $('[data-spkq]', w).oninput = e => {
      const v = e.target.value.trim().toLowerCase();
      $$('.ntph-spk', w).forEach(x => (x.hidden = !!v && !x.dataset.q.includes(v)));
    };
    $$('[data-spk]', w).forEach(
      x =>
        (x.onclick = () => {
          PH.as = x.dataset.spk === t.id ? '' : x.dataset.spk;
          closeSheet();
          draw();
        })
    );
  }
  async function send() {
    const t = trOf(PH.sid);
    const i = PH.md && $('#ntphIn', PH.md);
    if (!t || !i || !canWrite(t)) return;
    const v = i.value.trim();
    if (!v) return;
    i.value = '';
    PH.draft[PH.chat] = '';
    const S = spkOf(t);
    const d = { t: v, sms: PH.chat, as: S.name, k: S.k, cid: S.cid };
    try {
      await DB().omLogAdd(PH.room, PH.id.secret, 'chat', S.name, d);
      setTimeout(() => load(true).then(draw), 1500);
    } catch (e) {
      i.value = v;
      N().toast('보내지 못했어요: ' + e.message);
    }
  }
  async function sendImg(f) {
    const t = trOf(PH.sid);
    if (!t || !canWrite(t) || !/^image\//.test(f.type || '')) return;
    try {
      const u = await N().upload(f, 'photo', 'sms');
      const S = spkOf(t);
      await DB().omLogAdd(PH.room, PH.id.secret, 'chat', S.name, { t: '', img: u, sms: PH.chat, as: S.name, k: S.k, cid: S.cid });
    } catch (e) {
      N().toast('그림을 보내지 못했어요: ' + e.message);
    }
  }
  /* 단체방: 웹툴과 같이 정의 한 줄(data.room={name,members})을 남긴다 */
  /* 단톡방에 부를 수 있는 사람: 내 연락처 + 같은 파티 코드 (GM 은 방의 모든 사람) */
  function groupCands(t) {
    const code = codeOf(t.id);
    const one = cid => ({ cid, name: nmOf(t.id, cid), sub: cidSub(cid), kind: cidKind(cid) });
    const mates = Object.values(T()).filter(x => x && x.id !== t.id && code && codeOf(x.id) === code && shared(x.id));
    const L = [...bookOf(t.id).map(e => one(e.cid)), ...mates.map(x => one(x.id)), ...(N().gm() ? people(t.id) : [])];
    return [...new Map(L.map(x => [x.cid, x])).values()];
  }
  const roomRow = (t, id, room) =>
    DB().omLogAdd(PH.room, PH.id.secret, 'chat', t.name || '', { t: '', sms: id, as: t.name || '', k: cidKey(t.id), cid: t.id, room });
  function newGroup(t) {
    const L = groupCands(t);
    if (!L.length) {
      N().toast('연락처에 먼저 사람을 넣어요');
      return pickPeople(t, 'add');
    }
    const top = `<label class="ntph-fld">방 이름<input type="text" data-nodirty data-grpname maxlength="30" value="${esc((t.name || '') + '의 방')}"></label>`;
    pickSheet(t, '단톡방 만들기', L, { hint: '내 연락처와 파티원 중에서 골라요.', ok: '만들기', top }, async (ids, w) => {
      const name = $('[data-grpname]', w).value.trim();
      if (!name) {
        N().toast('방 이름을 적어요');
        return false;
      }
      const id = 'g:' + Date.now().toString(36);
      await roomRow(t, id, { name, members: [...new Set([t.id, ...ids])] });
      await load(true);
      PH.scr = 'chat';
      PH.chat = id;
      draw();
    });
  }
  /* 단톡방 사람 보기 · 초대 · 나가기 (웹툴 휴대폰과 같은 줄: 방 정의 줄은 나중 것이 이긴다) */
  function groupSheet(t) {
    const r = rooms(t.id).find(x => x.id === PH.chat);
    if (!r || r.kind !== 'group') return;
    const mem = r.members || [];
    const w = sheet(
      esc(r.name || '단톡방'),
      `<div class="ntph-sec">방 사람 <small>${mem.length}</small></div><div class="ntph-pkl">${mem.map(c => `<div class="ntph-row">${av(c)}<span class="ntph-rt"><b>${esc(nmOf(t.id, c))}${c === t.id ? ' <u>나</u>' : ''}</b><small>${esc(cidSub(c))}</small></span></div>`).join('')}</div>
   <div class="ntph-pkf"><button type="button" class="btn sm ghost" data-ph="gout">방 나가기</button><span class="sp"></span><button type="button" class="btn sm pri" data-ph="ginv">＋ 초대</button></div>`
    );
    w.addEventListener('click', onClick);
  }
  function groupInvite(t) {
    const r = rooms(t.id).find(x => x.id === PH.chat);
    if (!r) return;
    const L = groupCands(t).filter(x => !(r.members || []).includes(x.cid));
    if (!L.length) return N().toast('더 부를 사람이 없어요 — 연락처에 먼저 넣어요');
    pickSheet(t, `「${esc(r.name || '')}」에 초대`, L, { hint: '내 연락처와 파티원 중에서 골라요.', ok: '초대' }, async ids => {
      await roomRow(t, r.id, { name: r.name, members: [...new Set([...(r.members || []), ...ids])] });
      N().toast(`${ids.length}명을 초대했어요`);
    });
  }
  async function groupLeave(t) {
    const r = rooms(t.id).find(x => x.id === PH.chat);
    if (!r || !confirm(`「${r.name || ''}」 방에서 나갈까요?`)) return;
    try {
      await roomRow(t, r.id, { name: r.name, members: (r.members || []).filter(x => x !== t.id) });
      closeSheet();
      await load(true);
      PH.scr = 'sms';
      draw();
    } catch (e) {
      N().toast('나가지 못했어요: ' + e.message);
    }
  }

  /* ===== 알림 ===== */
  function watchSid() {
    const me = N().me && N().me();
    if (me) return me;
    if (!N().gm()) return '';
    try {
      return localStorage.getItem('nt_ph_watch_' + N().ST.camp) || '';
    } catch (e) {
      return '';
    }
  }
  function onLog(row) {
    const d = row.data || {};
    if (row.kind !== 'chat' || !d.sms || d.sms === 'sns') return;
    if (PH.log.some(x => x.id === row.id)) return;
    PH.log.push(row);
    const sid = watchSid();
    const t = trOf(sid);
    const openChat = PH.md && PH.md.isConnected && PH.scr === 'chat' && PH.chat === d.sms;
    if (t && d.cid !== t.id && (d.t || d.img) && rooms(t.id).some(r => r.id === d.sms)) {
      if (openChat && PH.sid === sid) {
        markSeen(d.sms);
      } else {
        pop(row, t);
        beep();
      }
    }
    if (PH.md && PH.md.isConnected) draw();
    badges();
  }
  const POP = [];
  function pop(row, t) {
    const d = row.data;
    const r = rooms(t.id).find(x => x.id === d.sms) || { name: '문자' };
    POP.unshift({ row, r, sid: watchSid() });
    POP.length = Math.min(POP.length, 3);
    let el = document.getElementById('ntphPop');
    if (!el) {
      el = document.createElement('div');
      el.id = 'ntphPop';
      el.className = 'ntphpop';
      document.body.appendChild(el);
      el.addEventListener('click', e => {
        const c = e.target.closest('[data-pp]');
        if (e.target.closest('[data-ppx]')) {
          el.classList.remove('on');
          POP.length = 0;
          return;
        }
        if (!c) return;
        const x = POP[+c.dataset.pp];
        el.classList.remove('on');
        POP.length = 0;
        if (x) open(x.sid, 'chat', x.row.data.sms);
      });
    }
    el.innerHTML =
      `<button type="button" class="ntphpop-x" data-ppx aria-label="닫기">✕</button>` +
      POP.map(
        (x, i) =>
          `<button type="button" class="ntphpop-c" data-pp="${i}">${av(x.row.data.cid || '')}<span><small>📱 ${esc(x.r.name || '문자')}</small><b>${esc(x.row.data.as || x.row.who || '')}</b><em>${esc(x.row.data.t || (x.row.data.img ? '(그림)' : ''))}</em></span></button>`
      ).join('');
    el.classList.remove('on');
    void el.offsetWidth;
    el.classList.add('on');
    clearTimeout(pop.tm);
    pop.tm = setTimeout(() => el.classList.remove('on'), 9000);
  }
  let AC = null;
  function beep() {
    try {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = AC.currentTime;
      [
        [1320, 0],
        [1760, 0.13]
      ].forEach(([f, dt]) => {
        const o = AC.createOscillator(),
          g = AC.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t0 + dt);
        g.gain.linearRampToValueAtTime(0.12, t0 + dt + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.22);
        o.connect(g).connect(AC.destination);
        o.start(t0 + dt);
        o.stop(t0 + dt + 0.25);
      });
    } catch (e) {}
  }
  /* 시트의 📱 단추에 안 읽은 수 */
  function badges() {
    panels();
    $$('.ntph-btn[data-phone]').forEach(b => {
      const t = trOf(b.dataset.phone);
      const n = t && PH.st ? unreadAll(t.id) : 0;
      let em = b.querySelector('em');
      if (!n) {
        if (em) em.remove();
        return;
      }
      if (!em) {
        em = document.createElement('em');
        b.appendChild(em);
      }
      em.textContent = n;
    });
  }
  /* 10-29 망령: 대학 시트 아래 휴대폰 칸 — 방 코드 · 파티원 · 최근 문자. 누르면 휴대폰 창의 그 화면으로 */
  function panelIn(sid) {
    const room = omRoom();
    const head = (n, x) =>
      `<h4 class="ux-h"><span>휴대폰</span>${x || ''}<span class="sp"></span>${room ? `<button type="button" class="btn xs" data-phone="${esc(sid)}">📱 열기${n ? `<em>${n}</em>` : ''}</button>` : ''}</h4>`;
    if (!room)
      return (
        head() +
        `<div class="ntph-pe">이 캠페인에 웹툴 방이 이어져 있지 않아요.<br><small>${N().gm() ? '설정 탭 「세 도구 잇기 → 웹툴 방」에서 이으면 파티 · 문자를 여기서 봐요.' : 'GM 이 웹툴 방을 이으면 파티 · 문자가 여기 떠요.'}</small></div>`
      );
    if (!PH.st)
      return head() + `<div class="ntph-pe">${PH.err ? '웹툴 방을 읽지 못했어요<br><small>' + esc(PH.err) + '</small>' : '불러오는 중…'}</div>`;
    const t = trOf(sid);
    if (!t)
      return (
        head() +
        `<div class="ntph-pe">웹툴 방 명단에 이 트레이너가 아직 없어요.<br><small>${N().gm() ? '시트의 「⚔ 웹툴로」로 명단에 넣으면 휴대폰이 생겨요.' : '웹툴 시트 탭에서 「내 파티 불러오기」를 하면 휴대폰이 생겨요.'}</small></div>`
      );
    const me = t.id,
      code = codeOf(me),
      un = unreadAll(me);
    const mem = code ? Object.values(T()).filter(x => x && x.id !== me && codeOf(x.id) === code && shared(x.id)) : [];
    const rs = rooms(me)
      .map(r => ({ r, L: logsOf(r.id) }))
      .filter(x => x.L.length)
      .slice(0, 3);
    return (
      head(un, `<small>${code ? '방 ' + esc(code) : '방 코드 없음'}${canWrite(t) ? '' : ' · 보기 전용'}</small>`) +
      `
   <div class="ntph-papps"><button type="button" class="ntph-pa" data-phone="${esc(sid)}" data-phscr="party"><i>👥</i><span><b>파티</b><small>${code ? mem.length + 1 + '명' : '코드를 맺어요'}</small></span><span class="ntph-pm">${mem
     .slice(0, 5)
     .map(x => av(x.id, 'sm'))
     .join(
       ''
     )}</span></button><button type="button" class="ntph-pa" data-phone="${esc(sid)}" data-phscr="sms"><i>💬</i><span><b>문자${un ? `<em>${un}</em>` : ''}</b><small>${rooms(me).length}개 방</small></span></button><button type="button" class="ntph-pa" data-phone="${esc(sid)}" data-phscr="bbs"><i>📋</i><span><b>게시판</b><small>학교 게시판</small></span></button></div>
   ${
     rs.length
       ? rs
           .map(({ r, L }) => {
             const l = L[L.length - 1];
             const u = unread(r.id, me);
             return `<button type="button" class="ntph-row" data-phone="${esc(sid)}" data-phscr="chat" data-room="${esc(r.id)}">${roomIcon(r)}<span class="ntph-rt"><b>${esc(r.name || '')}${u ? `<em>${u}</em>` : ''}</b><small>${esc(l.data.as || l.who || '')}: ${esc(preview(l.data))}</small></span><small class="ntph-tm">${hm(l.at)}</small></button>`;
           })
           .join('')
       : '<div class="ntph-pe">아직 주고받은 문자가 없어요.</div>'
   }`
    );
  }
  function panel(sid) {
    if (!(N().gm() || N().me() === sid)) return '';
    if (omRoom() && !PH.st && !PH.loading && !PH.err) setTimeout(() => load(), 0);
    return `<section class="ux-sec ux-ph" data-phpanel="${esc(sid)}">${panelIn(sid)}</section>`;
  }
  function panels() {
    $$('[data-phpanel]').forEach(el => {
      el.innerHTML = panelIn(el.dataset.phpanel);
    });
  }
  /* 시트 단추 — 이어 둔 웹툴 방이 있고, GM 이거나 제 시트일 때 */
  function btn(sid) {
    if (!omRoom()) return '';
    if (!(N().gm() || N().me() === sid)) return '';
    const t = trOf(sid);
    const n = t && PH.st ? unreadAll(t.id) : 0;
    return `<button type="button" class="btn xs ntph-btn" data-phone="${esc(sid)}" title="웹툴 방의 이 트레이너 휴대폰 (파티 · 문자)">📱 휴대폰${n ? `<em>${n}</em>` : ''}</button>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-phone]');
    if (!b) return;
    e.preventDefault();
    open(b.dataset.phone, b.dataset.phscr, b.dataset.room);
  });
  /* 알림 켜 두기: 캠페인에 웹툴 방이 있고 지켜볼 트레이너가 있으면 한 번 읽고 실시간으로 받는다. 탭이 다시 보이면 놓친 것만 */
  function boot() {
    try {
      if (!N() || !N().ST || !N().ST.camp) return;
      const room = omRoom();
      if (!room) {
        if (PH.room) stopSub();
        return;
      }
      if (watchSid() && (PH.room !== room || (!PH.sub && !PH.loading))) load();
    } catch (e) {}
  }
  setInterval(boot, 15000);
  setTimeout(boot, 2500);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && PH.sub && Date.now() - PH.at > 60000) load(true);
  });
  /* 11-03 감우 「시나리오 단계를 웹툴로」: 낭독문 → 나레이션 줄(*…* · GM), 장소 그림 → 배경(rp.bg), 등장 인물 스탠딩 → 무대(rp.stage, 셋까지), 같은 묶음을 씬 프리셋(rp.scenes.<id>)으로도.
    경로는 휴대폰과 같은 길(이 브라우저의 웹툴 신분 → om_put · om_log_add). 웹툴 GM 신분이 있어야 한다.
    스탠딩 키: 항목이 제작기 트레이너와 이어져 있고(mk) 그 트레이너가 방 명단에 있으면 그 id, 아니면 방 관계도 · 명단에 같은 이름이 있으면 'npc:이름' / 그 id. 없으면 못 세운다(알려 준다) */
  async function sendScene(sc) {
    const room = omRoom();
    if (!room) return N().toast('이 캠페인에 웹툴 방이 이어져 있지 않아요 — 설정 탭 「세 도구 잇기 → 웹툴 방」');
    await load(true);
    const id = PH.id || {};
    if (!(id.secret && id.role === 'gm')) return N().toast('이 브라우저의 웹툴 신분이 그 방의 GM 이 아니에요 — 웹툴을 GM 으로 한 번 열어 주세요');
    const sec = id.secret;
    const names = new Map(
      Object.values(T())
        .filter(t => t && t.name)
        .map(t => [t.name, t.id])
    );
    const nodeNames = new Set(
      Object.values(nodes())
        .map(n => n && n.name)
        .filter(Boolean)
    );
    const keyOf = e => {
      if (e.mk && trOf(e.mk)) return trOf(e.mk).id;
      if (names.has(e.title)) return names.get(e.title);
      if (nodeNames.has(e.title)) return 'npc:' + e.title;
      return '';
    };
    const cast = (sc.ents || []).map(e => ({ e, key: keyOf(e) }));
    const have = cast.filter(x => x.key).slice(0, 3);
    const miss = cast.filter(x => !x.key).map(x => x.e.title);
    const stage = have.length
      ? have.length === 1
        ? { center: { key: have[0].key } }
        : have.length === 2
          ? { left: { key: have[0].key }, right: { key: have[1].key } }
          : { left: { key: have[0].key }, center: { key: have[1].key }, right: { key: have[2].key } }
      : null;
    const bg = sc.bg ? { src: sc.bg, name: sc.bgName || sc.title || '', at: Date.now() } : null;
    const done = [];
    try {
      if (bg) {
        await DB().omPut(room, sec, ['rp', 'bg'], bg);
        done.push('배경');
      }
      if (stage) {
        await DB().omPut(room, sec, ['rp', 'stage'], stage);
        done.push('스탠딩 ' + have.length);
      }
      if (sc.read) {
        await DB().omLogAdd(room, sec, 'chat', 'GM', { t: '*' + String(sc.read).trim() + '*', nf: 1 });
        done.push('나레이션');
      }
      try {
        const pid = 'nt_' + String(sc.id || Date.now()).replace(/[^a-z0-9_]/gi, '_');
        await DB().omPut(room, sec, ['rp', 'scenes', pid], {
          id: pid,
          name: sc.title || '장면',
          bg: bg ? { src: bg.src, name: bg.name } : null,
          bgm: null,
          stage,
          sub: sc.read || '',
          from: 'notes',
          at: Date.now()
        });
        done.push('프리셋');
      } catch (e) {
        console.warn('scenes preset', e);
      }
    } catch (e) {
      return N().toast('보내지 못했어요: ' + (e.message || e));
    }
    N().toast(
      (done.length ? '웹툴로 보냈어요: ' + done.join(' · ') : '보낼 것이 없었어요') + (miss.length ? ' / 스탠딩 없음: ' + miss.join(', ') : '')
    );
  }
  /* 11-10 망령 「(도안의) 단서 기능도 웹툴이랑 연계」: 도안 단서 {id,t,d,img} ↔ 웹툴 단서 카드(rp.clue 지금 띄운 것 · rp.clueLog 공개 기록 · rp.clueLib 보관 목록). 웹툴 쪽 id 는 'nt_'+단서 id.
    clueShow = 지금 모두에게 공개(웹툴 showClueRp 와 같은 꼴) · clueLib = 보관 목록에 넣기/고치기(웹툴 GM 이 연출 탭에서 꺼내 쓴다) · clueShown = 웹툴에서 공개된 도안 단서 id 들 (읽기만) */
  async function clueCtx() {
    const room = omRoom();
    if (!room) {
      N().toast('이 캠페인에 웹툴 방이 이어져 있지 않아요 — 설정 탭 「세 도구 잇기 → 웹툴 방」');
      return null;
    }
    await load(true);
    const id = PH.id || {};
    if (!(id.secret && id.role === 'gm')) {
      N().toast('이 브라우저의 웹툴 신분이 그 방의 GM 이 아니에요 — 웹툴을 GM 으로 한 번 열어 주세요');
      return null;
    }
    return { room, sec: id.secret };
  }
  const clueV = c => ({ t: String(c.t || '').slice(0, 60), d: String(c.d || '').slice(0, 1200), img: String(c.img || '').slice(0, 600) });
  async function clueShow(c) {
    const x = await clueCtx();
    if (!x) return false;
    try {
      const st = await DB().omClues(x.room);
      const v = Object.assign(clueV(c), {
        at: Date.now(),
        k: 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
        scene: '',
        id: 'nt_' + c.id
      });
      const L = [v, ...(Array.isArray(st.log) ? st.log : [])].slice(0, 60);
      await DB().omPut(x.room, x.sec, ['rp', 'clue'], v);
      await DB().omPut(x.room, x.sec, ['rp', 'clueLog'], L);
      await DB().omLogAdd(x.room, x.sec, 'sys', 'GM', { t: `🔍 단서 — ${v.t || '단서'}${v.d ? '\n' + v.d : ''}` });
      return true;
    } catch (e) {
      N().toast('웹툴에 보내지 못했어요: ' + (e.message || e));
      return false;
    }
  }
  async function clueLib(list, group) {
    const x = await clueCtx();
    if (!x) return -1;
    try {
      const st = await DB().omClues(x.room);
      const L = (Array.isArray(st.lib) ? st.lib : []).slice();
      let n = 0;
      for (const c of list || []) {
        if (!c || !(c.t || c.d || c.img)) continue;
        const it = Object.assign({ id: 'nt_' + c.id, g: String(group || '').slice(0, 30) }, clueV(c));
        const j = L.findIndex(y => y && y.id === it.id);
        if (j >= 0) L[j] = Object.assign({}, L[j], it);
        else L.unshift(it);
        n++;
      }
      await DB().omPut(x.room, x.sec, ['rp', 'clueLib'], L.slice(0, 120));
      return n;
    } catch (e) {
      N().toast('웹툴에 보내지 못했어요: ' + (e.message || e));
      return -1;
    }
  }
  async function clueShown() {
    const room = omRoom();
    if (!room || !DB().omClues) return null;
    try {
      const st = await DB().omClues(room);
      return new Set(
        (Array.isArray(st.log) ? st.log : [])
          .map(v => v && String(v.id || ''))
          .filter(k => k.startsWith('nt_'))
          .map(k => k.slice(3))
      );
    } catch (e) {
      return null;
    }
  }
  return { open, btn, panel, boot, load, PH, openBoard, openDc, sendScene, omRoom, clueShow, clueLib, clueShown };
})();
