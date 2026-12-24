/* ---------- 로그 저장소 탭 (세션 로그 보관소 — 12-06 일정 묶음에서 꺼내 자료 앞 탭으로) ----------
   로그는 로그 정리기가 올린 Supabase docs 표(kind 'mtlog' · 폴더는 'mtlogmeta/tree:<캠페인>')를 그대로 읽는다. 본문은 여기 두지 않는다.
   12-06 망령 「제작기에 로그 정리기를 지우고 대신에 세션 노트에 로그 보관소를 만들어서 거기다가 도입」 → 「캠페인마다 따로」:
    · 정리기(logtool/ — 제작기 저장소에서 옮겨 옴)를 이 탭 위에 띄운다(openTool) — 주소 ?camp=<캠페인 id> 로 그 캠페인 로그만.
    · 이 캠페인 로그 = data.camp 가 이 캠페인인 것. camp 가 빈 옛 로그는 logFolders 로 고른 폴더 것만.
   캠페인 설정(camp.data): logFolders[] 이 캠페인의 폴더 id · logHide[] 목록에서 숨길 로그 id · logPin{로그 id: 세션 id} 세션에 잇기
   누구나 읽을 수 있는 표라 PL 도 목록을 본다(정리기의 「보관소에 올리지 않음」 로그는 애초에 없다).
   10-26 망령: 여기서도 기록을 더하고 · 고치고 · 지운다.
    · 직접 쓴 기록 = nt_docs kind 'logs' (id lg_…) {title,ep,date,players,tags[],summary,body,url,folder,sess} — 처음엔 GM만, 공개 칩으로 바꾼다.
    · 보관소 로그 고치기 = 같은 kind 의 덮어쓰기 문서 (id mt_<로그 id>) — 제목 · 회차 · 날짜 · 참가자 · 태그 · 요약만. 원본(보관소)은 그대로.
    · 보관소 로그 지우기 = 이 캠페인 목록에서만 뺀다 (camp.data.logDel). 원본을 정말 지우는 건 로그 정리기에서. */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, $$, esc } = window.NT;
  const C = { rows: [], folders: [], at: 0, loading: null, err: '' };
  const U = { q: '', seq: [] };
  const camp = () => (N().ST.campInfo || {}).data || {};
  /* 12-07 망령 「받은편지함에 기다리는 로그가 있으면 로그 탭에 알림」: 웹툴에서 이 캠페인(또는 캠페인 모름)으로 보낸 로그 중
    정리기에서 아직 안 불러온 것(정리기가 같은 주소의 localStorage 'mtl-inbox-done' 에 남김) · 보관소에 같은 제목이 없는 것 */
  async function inboxRows() {
    const me = N().ST.camp;
    let done = [];
    try {
      done = JSON.parse(localStorage.getItem('mtl-inbox-done') || '[]');
    } catch (e) {}
    const titles = new Set((C.rows || []).filter(r => r.camp === me).map(r => r.title));
    const rows = await N()
      .DBS()
      .mtlogInbox()
      .catch(() => []);
    return rows.filter(x => (!x.camp || x.camp === me) && !done.includes(x.id) && !titles.has(x.title || ''));
  }
  function inboxBar() {
    const n = (C.inbox || []).length;
    if (!n || !N().gm()) return '';
    const who = [...new Set(C.inbox.map(x => x.by).filter(Boolean))].slice(0, 3).join(' · ');
    return `<div class="lg-inbox"><span>📨 웹툴에서 온 로그 <b>${n}개</b>가 기다려요${who ? ` <small>(${esc(who)})</small>` : ''} </span><span class="sp"></span><button class="btn sm pri" data-lg="inbox" title="누르면 바로 보관소에 올리고 이 목록에 띄워요 (정리기를 보이지 않게 열어 받는다)">📨 받기</button></div>`;
  }
  /* 12-08 망령 「받으러 가기가 아니라 누르면 걍 받아졌으면」: 정리기를 안 보이는 창으로 열어 자동 받기(?inbox=&auto=1 — discord-addon inboxAuto).
    웹툴이 보낼 때 쓰는 inboxAutoImport 와 같은 길 */
  function inboxImportOne(id) {
    return new Promise(res => {
      const f = document.createElement('iframe');
      f.title = '웹툴 로그 받는 중';
      f.style.cssText = 'position:fixed;left:-9999px;top:0;width:10px;height:10px;border:0;opacity:0;pointer-events:none';
      f.src = `${toolUrl('')}&inbox=${encodeURIComponent(id)}&auto=1`;
      let timer = 0;
      const done = r => {
        clearTimeout(timer);
        window.removeEventListener('message', onMsg);
        f.remove();
        res(r);
      };
      const onMsg = ev => {
        const d = ev.data || {};
        if (ev.origin === location.origin && d.mtlInbox === id) done({ ok: !!d.ok, msg: d.msg || '' });
      };
      timer = setTimeout(() => done({ ok: false, msg: '시간 초과' }), 60000);
      window.addEventListener('message', onMsg);
      document.body.appendChild(f);
    });
  }
  async function inboxImport(b) {
    const L = (C.inbox || []).slice();
    if (!L.length) return;
    b.disabled = true;
    let ok = 0;
    const bad = [];
    for (const [i, x] of L.entries()) {
      b.textContent = `받는 중 ${i + 1}/${L.length}`;
      const r = await inboxImportOne(x.id);
      if (r.ok) ok++;
      else bad.push(r.msg);
    }
    N().toast(bad.length ? `${ok}개 받았어요 · ${bad.length}개는 못 받았어요 (${bad[0]})` : `웹툴 로그 ${ok}개를 받았어요`);
    await load(true);
    N().render();
  }
  async function load(force) {
    if (C.loading) return C.loading;
    if (!force && C.at && Date.now() - C.at < 300000) return C;
    C.loading = (async () => {
      try {
        const [rows, meta] = await Promise.all([
          N().DBS().mtlogIndex(),
          N()
            .DBS()
            .mtlogMeta()
            .catch(() => [])
        ]);
        const tree = (meta || []).find(x => x.id === 'tree:' + N().ST.camp) || (meta || []).find(x => x.id === 'tree');
        C.folders = (tree && tree.data && tree.data.folders) || [];
        const order = new Map(((tree && tree.data && tree.data.order) || []).map(([id, fd], i) => [id, [i, fd]]));
        C.rows = (rows || [])
          .map(r => {
            const p = order.get(r.id);
            return {
              id: r.id,
              title: r.title || '로그',
              camp: r.camp || '',
              folder: (p && p[1]) || (r.folder && r.folder !== 'null' ? r.folder : null),
              count: +r.count || 0,
              created: +r.created || 0,
              updated: +r.updated || 0,
              meta: r.meta || null,
              ord: p ? p[0] : 1e9
            };
          })
          .sort((a, b) => a.ord - b.ord);
        C.inbox = N().gm() ? await inboxRows() : [];
        C.at = Date.now();
        C.err = '';
      } catch (e) {
        C.err = e.message;
      } finally {
        C.loading = null;
      }
      return C;
    })();
    return C.loading;
  }
  const fname = id => {
    if (id === OWNF) return '✍ 직접 쓴 기록';
    const f = C.folders.find(x => x.id === id);
    return f ? f.name : id ? '(지워진 폴더)' : '폴더 없음';
  };
  const ymd = t => {
    if (!t) return '';
    const d = new Date(+t);
    return isNaN(d) ? '' : `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  };
  /* 12-13 망령 (카드 날짜가 12.13 · 21:09–01:36): 날짜 칸이 없으면 올린 날을 썼는데, 자정을 넘긴 세션을 새벽에 올리면 다음 날로 찍혔다.
    시간대가 자정을 넘고(끝 < 시작) 올린 때가 끝과 시작 사이(그날 새벽)면 하루 앞 = 세션을 연 날 */
  function dateOf(r) {
    if (r.meta && r.meta.date) return r.meta.date;
    const c = spkMap()[r.id];
    const t = c && c.u === r.updated && c.t;
    const at = new Date(+r.created);
    if (t && t[1] < t[0] && !isNaN(at)) {
      const hm = String(at.getHours()).padStart(2, '0') + ':' + String(at.getMinutes()).padStart(2, '0');
      if (hm >= t[1] && hm < t[0]) return ymd(+r.created - 86400000);
    }
    return ymd(r.created);
  }
  /* 정리기 주소: 이 저장소의 logtool/ — 이 캠페인 범위(?camp=) · 캠페인 이름(cn) · 열 로그(view) */
  const LOGV = '20261225a'; /* 로그 정리기 판 (logtool/ 을 고치면 올린다 — 캐시 깨기) */
  const toolUrl = id => {
    const q = new URLSearchParams({ camp: N().ST.camp || '', cn: (N().ST.campInfo || {}).name || '', v: LOGV });
    if (id) q.set('view', id);
    return 'logtool/index.html?' + q;
  };
  const OWNF = '__own';
  const ovOf = id => N().data('logs', 'mt_' + id);
  function ownRows() {
    return N()
      .list('logs')
      .filter(x => !String(x.id).startsWith('mt_'))
      .map(x => ({
        id: x.id,
        own: 1,
        title: x.title || '기록',
        folder: OWNF,
        ofold: x.folder || '',
        count: String(x.body || '')
          .split('\n')
          .filter(Boolean).length,
        created: +x.created || 0,
        updated: x._at ? Date.parse(x._at) : 0,
        meta: { ep: x.ep, date: x.date, players: x.players, tags: x.tags || [], summary: x.summary },
        body: x.body || '',
        url: x.url || '',
        sess: x.sess || '',
        vis: x._vis
      }))
      .sort(
        (a, b) =>
          String(a.meta.date || '').localeCompare(String(b.meta.date || '')) ||
          String(a.meta.ep || '').localeCompare(String(b.meta.ep || ''), 'ko', { numeric: true }) ||
          a.created - b.created
      );
  }
  /* 12-09 타임라인에 이어 둔 로그면 카드에 캠페인 안 날짜 칩 (js/tline_ui.js) */
  function tlChip(id) {
    const M = N().MOD.tline;
    const x = M && M.ofLog(id);
    return x ? `<span class="lgc-chip" title="타임라인: ${esc(x.title || '')}">🗓 ${esc(x.date || '날짜 미정')}</span>` : '';
  }
  function mine() {
    const d = camp();
    const fs = d.logFolders || [];
    const hide = new Set(d.logHide || []);
    const del = new Set(d.logDel || []);
    const G = N().gm();
    const me = N().ST.camp;
    const mt = C.rows
      .filter(r => (r.camp ? r.camp === me : fs.length && fs.includes(r.folder || '')) && !del.has(r.id) && (G || !hide.has(r.id)))
      .map(r => {
        const o = ovOf(r.id);
        if (!o) return r;
        return Object.assign({}, r, {
          title: o.title || r.title,
          meta: Object.assign({}, r.meta || {}, { ep: o.ep, date: o.date, players: o.players, tags: o.tags || [], summary: o.summary })
        });
      });
    return mt.concat(ownRows());
  }
  /* 12-06 21:2x 망령 「저장소에서 받은 로그를 본인 화면에 맞게 꾸미거나 설정하고 올라온 것들을 구경 · 클릭하면 자연스럽게 창 열려야지 · ui 좀 꾸며 ·
    드래그해서 정리, 폴더 분류 아무튼 이런 편의성은 다」: 로그 탭 = 카드 판. 카드를 누르면 보는 창(openLook — 정리기 구경 모드)이 뜬다.
    정리(순서 · 폴더)는 사람마다 이 브라우저에 (LAY) — 처음엔 GM 이 정리기에서 정한 폴더 · 순서를 그대로 따른다. */
  const LAY_K = () => 'nt_loglay_' + N().ST.camp;
  const SORT_K = 'nt_logsort';
  const SORTS = [
    ['mine', '내 순서'],
    ['new', '최신'],
    ['old', '오래된'],
    ['name', '이름']
  ];
  function layRead() {
    try {
      const L = JSON.parse(localStorage.getItem(LAY_K()) || 'null');
      if (L && Array.isArray(L.folders)) return L;
    } catch (e) {}
    return null;
  }
  /* 12-13 망령 「PL들은 내 폴더 분류를 못 따라가는데?」: GM 이 로그 탭에서 정리한 폴더 · 순서를 캠페인 설정(logLay)에 올려 모두의 처음 정리로.
    PL 이 직접 바꾼 정리는 그 브라우저에 따로 남고 「GM 정리 따르기」로 되돌린다. 접힘(closed)은 사람마다.
    logLay.at 은 [로그 id, 폴더 id] 줄 — campPatch 가 객체 칸을 안쪽까지 합쳐서, 객체로 두면 뺀 분류가 지워지지 않는다 */
  function sharedLay() {
    const S = camp().logLay;
    if (!S || !Array.isArray(S.folders)) return null;
    return {
      folders: S.folders.map(f => ({ id: f.id, name: f.name })),
      at: Object.fromEntries(S.at || []),
      order: (S.order || []).slice(),
      un: (S.un || []).slice()
    };
  }
  let PUB = 0;
  function layPublish(L, now) {
    if (!N().gm()) return;
    clearTimeout(PUB);
    const S = { folders: L.folders.map(f => ({ id: f.id, name: f.name })), at: Object.entries(L.at || {}), order: L.order || [], un: L.un || [] };
    const cur = camp().logLay || {};
    if (['folders', 'at', 'order', 'un'].every(k => JSON.stringify(S[k]) === JSON.stringify(cur[k] || []))) return;
    if (now) return saveCamp({ logLay: S });
    PUB = setTimeout(() => saveCamp({ logLay: S }), 1200);
  }
  /* GM 은 어느 기기에서나 올린 정리(logLay)를 쓴다(접힘만 이 브라우저). 아직 안 올렸으면 이 브라우저 정리를 그대로 올린다 */
  function gmLay() {
    const local = layRead();
    const S = sharedLay();
    if (!S) {
      if (local) layPublish(local);
      return local;
    }
    return S;
  }
  /* 처음 = GM 이 올린 정리(logLay), 없으면 GM 정리기의 폴더 · 순서 (저장은 사용자가 처음 바꿀 때) */
  /* 12-06 검토: 내 정리를 만든 뒤 새로 올라온 로그는 GM 이 정리기에서 넣은 폴더가 내 폴더에도 있으면 거기로 (내가 「분류 안 함」으로 뺀 것 = L.un 은 그대로) */
  function lay() {
    const L = N().gm() ? gmLay() : layRead() || sharedLay();
    if (L) L.closed = closedRead(L);
    if (L) {
      const mineF = new Set(L.folders.map(f => f.id));
      const un = new Set(L.un || []);
      for (const r of C.rows) if (r.folder && !(r.id in L.at) && !un.has(r.id) && mineF.has(r.folder)) L.at[r.id] = r.folder;
      return L;
    }
    const at = {};
    for (const r of C.rows) if (r.folder) at[r.id] = r.folder;
    return { folders: C.folders.map(f => ({ id: f.id, name: f.name })), at, order: C.rows.map(r => r.id), closed: closedRead(null) };
  }
  function laySave(L, now) {
    try {
      localStorage.setItem(LAY_K(), JSON.stringify(L));
    } catch (e) {}
    return layPublish(L, now);
  }
  const sortGet = () => {
    try {
      const v = localStorage.getItem(SORT_K);
      return SORTS.some(s => s[0] === v) ? v : 'mine';
    } catch (e) {
      return 'mine';
    }
  };
  function sortRows(rows, L) {
    const k = sortGet();
    const t = r => r.created || r.updated || 0;
    if (k === 'new') return rows.slice().sort((a, b) => t(b) - t(a));
    if (k === 'old') return rows.slice().sort((a, b) => t(a) - t(b));
    if (k === 'name') return rows.slice().sort((a, b) => String(a.title).localeCompare(String(b.title), 'ko', { numeric: true }));
    const pos = new Map(L.order.map((id, i) => [id, i]));
    return rows.slice().sort((a, b) => (pos.has(a.id) ? pos.get(a.id) : -1) - (pos.has(b.id) ? pos.get(b.id) : -1) || t(b) - t(a));
  }
  /* 카드의 등장인물: 로그 줄을 한 번 받아 말한 사람 차례(많이 말한 순)를 이 브라우저에 남긴다 — 고친 날이 바뀌면 다시 */
  /* 12-06 검토: 요약이 없는 카드가 비어 보여서 — 첫 줄 · 시간대도 같이 남긴다 (판 2) */
  const SPK_K = 'nt_logspk2';
  const PEEK_SKIP = ['sys', 'ooc', 'whisper', 'dice', 'bgm', 'img'];
  const txtOf = m => (m.tokens || []).map(t => (t && t.t === 'text' ? t.v : '')).join('');
  const SPK = { map: null, busy: new Set() };
  function spkMap() {
    if (SPK.map) return SPK.map;
    try {
      SPK.map = JSON.parse(localStorage.getItem(SPK_K) || '{}') || {};
    } catch (e) {
      SPK.map = {};
    }
    return SPK.map;
  }
  function spkOf(r) {
    if (r.own) {
      return String((r.meta && r.meta.players) || '')
        .split(/[,·]/)
        .map(x => x.trim())
        .filter(Boolean);
    }
    const c = spkInfo(r);
    return c ? c.n : null;
  }
  function spkInfo(r) {
    if (r.own) return null;
    const c = spkMap()[r.id];
    if (c && c.u === r.updated) return c;
    spkFetch(r);
    return null;
  }
  function spkFetch(r) {
    if (SPK.busy.has(r.id) || SPK.busy.size > 3 || !N().DBS().mtlogMsgs) return;
    SPK.busy.add(r.id);
    N()
      .DBS()
      .mtlogMsgs(r.id)
      .then(ms => {
        const cnt = {};
        for (const m of ms || []) if (m && m.name && m.type !== 'sys' && m.type !== 'ooc') cnt[m.name] = (cnt[m.name] || 0) + 1;
        const first = (ms || []).find(m => m && m.name && !PEEK_SKIP.includes(m.type) && txtOf(m).trim());
        const ts = (ms || []).map(m => m && m.ts).filter(Boolean);
        spkMap()[r.id] = {
          u: r.updated,
          f: first ? (first.name + ' — ' + txtOf(first).trim()).slice(0, 140) : '',
          t: ts.length ? [ts[0], ts[ts.length - 1]] : null,
          n: Object.entries(cnt)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(x => x[0])
        };
        try {
          localStorage.setItem(SPK_K, JSON.stringify(SPK.map));
        } catch (e) {}
      })
      .catch(() => {})
      .finally(() => {
        SPK.busy.delete(r.id);
        if (N().ST.view === 'logs') N().render();
      });
  }
  function faceMap() {
    const M = new Map();
    try {
      for (const c of window.MKM_CHARS ? window.MKM_CHARS() : []) if (!M.has(c.name)) M.set(c.name, c.image);
    } catch (e) {}
    return M;
  }
  function whoHtml(r, faces) {
    const L = spkOf(r);
    if (!L) return '<div class="lgc-who dim">등장인물 읽는 중…</div>';
    if (!L.length) return '';
    const av = L.slice(0, 5)
      .map(n => {
        const f = faces.get(n);
        return f
          ? `<img class="lgc-av" src="${esc(f)}" alt="" title="${esc(n)}" loading="lazy">`
          : `<span class="lgc-av ini" title="${esc(n)}">${esc(String(n).slice(0, 1))}</span>`;
      })
      .join('');
    return `<div class="lgc-who"><span class="lgc-avs">${av}</span><span class="lgc-nm">${esc(L.slice(0, 4).join(' · '))}${L.length > 4 ? ` 외 ${L.length - 4}` : ''}</span></div>`;
  }
  /* 12-07 망령 「손질은 PL 들도 할 수 있게 해 둬. 관리만 GM 용으로 두고」: 보관소 로그는 누구나 「✏️ 손질」(제목 · 요약 · 회차 · 태그),
    직접 쓴 기록은 GM 만. PL 카드에는 휴대폰 정리용 ⋯ 도 그대로 둔다 */
  const canTouch = (r, G) => G || !r.own;
  function edBtnHtml(r, G) {
    const ed = canTouch(r, G)
      ? `<button type="button" class="lgc-ed" data-lgedit="${esc(r.id)}" title="손질 — 제목 · 요약 · 회차 · 태그${G ? ' · 세션 잇기 · 숨기기' : ''}" draggable="false">✏️<span> 손질</span></button>`
      : '';
    const mn = G ? '' : `<button type="button" class="lgc-mn" data-lgmenu="${esc(r.id)}" title="옮기기 · 더 보기" draggable="false">⋯</button>`;
    const del = G
      ? `<button type="button" class="lgc-del" data-lg="del" data-id="${esc(r.id)}" title="지우기 — 목록에서 빼기 / 보관소에서 완전히" draggable="false">🗑</button>`
      : '';
    return ed + del + mn;
  }
  function cardHtml(r, k) {
    const m = r.meta || {};
    const sid = r.own ? r.sess : k.pin[r.id];
    const s = sid && k.sess.find(x => x.id === sid);
    const hid = k.hide.has(r.id);
    const sp = spkInfo(r);
    const fresh = SEEN.prev && (r.created || 0) > SEEN.prev;
    const tr = sp && sp.t ? (sp.t[0] === sp.t[1] ? sp.t[0] : sp.t[0] + '–' + sp.t[1]) : '';
    const peek = m.summary ? `<p class="lgc-sum">${esc(m.summary)}</p>` : sp && sp.f ? `<p class="lgc-sum peek">${esc(sp.f)}</p>` : '';
    /* 12-07 망령 「고침 버튼 왜 두개나 있는데 앞에 고침은 필요 없잖아」: 「✏ 고침」 표시 칩을 걷음 — 손질 단추(edBtnHtml) 하나만 */
    const chips = [
      fresh ? '<span class="lgc-chip new">새로 올라옴</span>' : '',
      s ? `<span class="lgc-chip">📅 ${esc(s.label || '세션')}</span>` : '',
      tlChip(r.id),
      r.own ? `<span class="lgc-chip">✍ 직접 쓴 기록</span>${N().visBadge(r.vis || 'gm', 'logs', r.id)}` : '',
      hid ? '<span class="lgc-chip gm">🔒 PL 에겐 숨김</span>' : '',
      ...(m.tags || []).map(t => `<span class="lgc-chip tag">#${esc(t)}</span>`)
    ].join('');
    return `<article class="lgc ${hid ? 'hid' : ''} ${fresh ? 'fresh' : ''}" draggable="true" data-lgc="${esc(r.id)}" tabindex="0" title="눌러서 보기 · 끌어서 정리">
   <div class="lgc-hd">${m.ep ? `<b class="lgc-ep">${esc(m.ep)}</b>` : ''}<span class="lgc-dt">${esc(dateOf(r))}${tr ? ` · <span class="lgc-tr">${esc(tr)}</span>` : ''}</span><span class="sp"></span><span class="lgc-n">${r.own && !r.body ? '본문 없음' : r.count + '줄'}</span></div>
   <h3 class="lgc-t">${esc(r.title)}</h3>${whoHtml(r, k.faces)}${peek}
   <div class="lgc-ft">${chips}<span class="sp"></span>${window.NT_FAV ? NT_FAV.btn('logs', r.id, r.title) : ''}${edBtnHtml(r, k.G)}</div></article>`;
  }
  /* 12-06 21:34 망령 「폴더는 탭을 저런 식으로 해두면 만들면 어떻게 옮기고 폈다 접었다도 안 되잖음」: 폴더 = 접고 펴는 묶음(lgs).
    카드를 묶음 머리 · 묶음 안에 놓으면 그 폴더로, 카드 위에 놓으면 그 앞으로. 묶음 머리를 끌면 폴더 순서가 바뀐다. 접힘은 L.closed */
  const NONE = '__none';
  /* 12-06 검토: 지난번에 이 탭을 본 뒤 올라온 로그에 「새로 올라옴」 — 이번에 처음 그릴 때 지난 시각을 꺼내 두고 지금 시각을 적는다 */
  const SEEN = { camp: '', prev: 0 };
  function seenTick() {
    const c = N().ST.camp;
    if (SEEN.camp === c) return;
    SEEN.camp = c;
    try {
      SEEN.prev = +localStorage.getItem('nt_logseen_' + c) || 0;
      localStorage.setItem('nt_logseen_' + c, String(Date.now()));
    } catch (e) {
      SEEN.prev = 0;
    }
  }
  const VIEW_K = 'nt_logview';
  const BOARD = [
    ['l', '큰 카드'],
    ['s', '작은 카드'],
    ['row', '줄 목록']
  ];
  function viewGet() {
    try {
      return Object.assign({ size: 'l', sum: 1, who: 1 }, JSON.parse(localStorage.getItem(VIEW_K) || '{}'));
    } catch (e) {
      return { size: 'l', sum: 1, who: 1 };
    }
  }
  function viewSet(v) {
    try {
      localStorage.setItem(VIEW_K, JSON.stringify(v));
    } catch (e) {}
  }
  /* 12-07 망령 「로그 보기 설정을 여기에다가도 넣어둬야지」: 로그 창(정리기 구경 모드) 꾸미기를 이 ⚙ 창에서도.
    정리기와 같은 출처라 같은 자리에 쓴다 — 스타일 = IndexedDB 'mtlog'/kv 'style', 보일 것 = localStorage 'mtl-<칸>'.
    표(테마 · 글꼴 · 칸 이름 · 기본값)는 logtool/src/original.html 의 PRESETS · FONTS · DEF_STYLE · OPTS 와 같게 둔다 */
  const LOOK_PRESETS = [
    ['auto', '화면 테마 따라'],
    ['paper', '흰 종이'],
    ['night', '밤'],
    ['vellum', '양피지'],
    ['ink', '먹'],
    ['deep', '심해'],
    ['rose', '벚꽃']
  ];
  const LOOK_PRESET_COLORS = {
    paper: { bg: '#fbfbf8', fg: '#22252b', gm: '#eff0ea' },
    night: { bg: '#14161d', fg: '#e3e5ec', gm: '#1f2331' },
    vellum: { bg: '#efe3c8', fg: '#3a2a17', gm: '#e2d1aa' },
    ink: { bg: '#1b1a18', fg: '#e8e2d6', gm: '#292621' },
    deep: { bg: '#0f1c24', fg: '#d6e6ee', gm: '#173341' },
    rose: { bg: '#fbf1f2', fg: '#3b2329', gm: '#f3dfe2' }
  };
  const LOOK_COLORS = [
    ['bg', '배경'],
    ['fg', '글자'],
    ['gm', 'GM 상자']
  ];
  const LOOK_FONTS = [
    'IBM Plex Sans KR',
    'Noto Sans KR',
    'Nanum Gothic',
    'Gowun Dodum',
    'Gowun Batang',
    'Nanum Myeongjo',
    'Noto Serif KR',
    'Hahmlet',
    'Song Myung',
    'Nanum Pen Script',
    'Gaegu',
    'Jua'
  ];
  const LOOK_DEF = { preset: 'auto', colors: null, fBody: 'IBM Plex Sans KR', fGm: 'Gowun Batang', fs: 15, av: 44, lh: 1.7, lw: 860 };
  const LOOK_RANGES = [
    ['fs', '글자 크기', 12, 22, 1, v => v + 'px'],
    ['av', '초상화 크기', 24, 120, 4, v => v + 'px'],
    ['lh', '줄 간격', 1.3, 2.3, 0.1, v => (+v).toFixed(1)],
    ['lw', '로그 폭', 560, 1200, 20, v => v + 'px']
  ];
  const LOOK_OPTS = [
    ['optOoc', '잡담(OOC)', 1],
    ['optWhisper', '귓속말', 1],
    ['optExpr', '주사위 식', 1],
    ['optTs', '시간 표시', 1],
    ['optGroup', '연속 발언 묶기', 1],
    ['optSys', '시스템 메시지', 1],
    ['optBgm', 'BGM', 1],
    ['optCast', '등장인물 목록 펼치기', 0],
    ['optBcMini', '배틀 카드 간단히', 0]
  ];
  const LOOK_MERGE = [
    ['', '끔'],
    ['name', '이름 한 번 (줄은 나눠서)'],
    ['join', '한 문단으로 이어 붙이기']
  ];
  function lookKv(mode, fn) {
    return new Promise(res => {
      try {
        const r = indexedDB.open('mtlog', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onerror = () => res(null);
        r.onsuccess = () => {
          const t = r.result.transaction('kv', mode);
          const q = fn(t.objectStore('kv'));
          t.oncomplete = () => res(q && q.result);
          t.onerror = () => res(null);
        };
      } catch (e) {
        res(null);
      }
    });
  }
  async function lookStyleGet() {
    return Object.assign({}, LOOK_DEF, (await lookKv('readonly', s => s.get('style'))) || {});
  }
  function lookStyleSet(st) {
    return lookKv('readwrite', s => s.put(st, 'style'));
  }
  function lookOptGet(id, def) {
    try {
      const v = JSON.parse(localStorage.getItem('mtl-' + id));
      return v == null ? !!def : !!v;
    } catch (e) {
      return !!def;
    }
  }
  function lookOptSet(id, v) {
    try {
      localStorage.setItem('mtl-' + id, JSON.stringify(v));
    } catch (e) {}
  }
  function lookMergeGet() {
    try {
      return JSON.parse(localStorage.getItem('mtl-merge')) || '';
    } catch (e) {
      return '';
    }
  }
  function lookFontSel(k, cur) {
    return `<select data-lf="${k}">${LOOK_FONTS.map(f => `<option ${f === cur ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select>`;
  }
  function lookSetHtml(st) {
    const sw = LOOK_PRESETS.map(([k, l]) => {
      const pc = LOOK_PRESET_COLORS[k];
      const css = pc ? ` style="background:${pc.bg};color:${pc.fg};border-color:${pc.gm}"` : '';
      return `<button type="button" class="lgl-sw ${st.preset === k ? 'on' : ''}" data-lp="${k}"${css}>${esc(l)}</button>`;
    }).join('');
    const rg = LOOK_RANGES.map(
      ([k, l, mn, mx, sp, f]) =>
        `<label class="lgl-rg"><span>${l}</span><input type="range" data-lr="${k}" min="${mn}" max="${mx}" step="${sp}" value="${st[k]}"><output>${f(st[k])}</output></label>`
    ).join('');
    const op = LOOK_OPTS.map(
      ([k, l, d]) => `<label class="chk"><input type="checkbox" data-lo="${k}" ${lookOptGet(k, d) ? 'checked' : ''}> ${l}</label>`
    ).join('');
    const c = st.colors || { bg: '#ffffff', fg: '#1c2130', gm: '#eef0f6' };
    const cl = LOOK_COLORS.map(([k, l]) => `<label><span>${l}</span><input type="color" data-lc="${k}" value="${c[k]}"></label>`).join('');
    return `<div class="lgmn-sec"><b>로그 창 — 배경</b><div class="lgl-sws">${sw}</div><div class="lgl-colors">${cl}</div></div>
   <div class="lgmn-sec"><b>로그 창 — 글꼴 · 크기</b><div class="lgl-fonts"><label><span>본문</span>${lookFontSel('fBody', st.fBody)}</label><label><span>서술</span>${lookFontSel('fGm', st.fGm)}</label></div>${rg}</div>
   <div class="lgmn-sec"><b>로그 창 — 보일 것</b><div class="lgl-ops">${op}</div>
   <label class="lgl-merge"><span>연속 줄 붙이기</span><select data-lm>${LOOK_MERGE.map(([v, l]) => `<option value="${v}" ${lookMergeGet() === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
   <div class="row" style="gap:6px;align-items:center"><button type="button" class="btn sm ghost" data-lreset>스타일 기본값</button><span class="small dim">로그를 연 창 「⚙ 보기 설정」과 같은 설정이에요 — 다음에 여는 로그부터 바뀌어요.</span></div>`;
  }
  /* 로그 창 칸을 바꾸면 바로 저장 (정리기가 다음에 열 때 읽는다) */
  function bindLookSet(md, st) {
    const save = () => lookStyleSet(st);
    md.addEventListener('input', e => {
      if (e.target.closest('[data-lc]')) {
        st.preset = 'custom';
        st.colors = {};
        md.querySelectorAll('[data-lc]').forEach(x => (st.colors[x.dataset.lc] = x.value));
        md.querySelectorAll('[data-lp]').forEach(x => x.classList.remove('on'));
        return save();
      }
      const r = e.target.closest('[data-lr]');
      if (!r) return;
      const R = LOOK_RANGES.find(x => x[0] === r.dataset.lr);
      st[R[0]] = +r.value;
      r.nextElementSibling.textContent = R[5](r.value);
      save();
    });
    md.addEventListener('change', e => {
      const f = e.target.closest('[data-lf]');
      const o = e.target.closest('[data-lo]');
      if (f) {
        st[f.dataset.lf] = f.value;
        save();
      }
      if (o) lookOptSet(o.dataset.lo, !!o.checked);
      if (e.target.closest('[data-lm]')) lookOptSet('merge', e.target.value);
    });
    md.addEventListener('click', e => {
      const p = e.target.closest('[data-lp]');
      if (p) {
        st.preset = p.dataset.lp;
        st.colors = LOOK_PRESET_COLORS[st.preset] ? { ...LOOK_PRESET_COLORS[st.preset] } : null;
        md.querySelector('#lglBox').innerHTML = lookSetHtml(st);
        save();
      }
      if (e.target.closest('[data-lreset]')) {
        Object.assign(st, LOOK_DEF);
        save();
        md.querySelector('#lglBox').innerHTML = lookSetHtml(st);
      }
    });
  }
  function secHtml(f, rows, k, q) {
    const L = k.L;
    const none = f.id === NONE;
    const shut = !q && !!(L.closed || {})[f.id];
    const head = none
      ? L.folders.length
        ? `<header class="lgs-h none" data-lgsh="${NONE}"><span class="lgs-ic">🗂</span><b>분류 안 함</b><small>${rows.length}</small></header>`
        : ''
      : `<header class="lgs-h" data-lgsh="${esc(f.id)}" draggable="true" title="눌러서 접고 펴기 · 끌어서 폴더 순서 바꾸기"><button type="button" class="lgs-tog" data-lgtog="${esc(f.id)}" aria-expanded="${!shut}">${shut ? '▸' : '▾'}</button><span class="lgs-ic">📁</span><b>${esc(f.name)}</b><small>${rows.length}</small><span class="sp"></span><button type="button" class="lgs-b mob" data-lgfx="up" data-f="${esc(f.id)}" title="위로">▲</button><button type="button" class="lgs-b mob" data-lgfx="down" data-f="${esc(f.id)}" title="아래로">▼</button><button type="button" class="lgs-b" data-lgfx="ren" data-f="${esc(f.id)}" title="이름 바꾸기">✎</button><button type="button" class="lgs-b" data-lgfx="del" data-f="${esc(f.id)}" title="폴더 지우기 (안의 로그는 「분류 안 함」으로)">🗑</button></header>`;
    if (none && !rows.length && L.folders.length) return '';
    const body = shut
      ? ''
      : rows.length
        ? `<div class="lggrid" data-lgs="${esc(f.id)}">${rows.map(r => cardHtml(r, k)).join('')}</div>`
        : `<div class="lgs-drop" data-lgs="${esc(f.id)}">비어 있어요 — 카드를 여기로 끌어 넣어요 (휴대폰은 카드의 ⋯ → 폴더로)</div>`;
    return `<section class="lgs ${shut ? 'shut' : ''}" data-lgsec="${esc(f.id)}">${head}${body}</section>`;
  }
  function render(el) {
    const G = N().gm();
    const d = camp();
    if (!C.at) {
      if (!C.loading) load().then(() => N().render());
      el.innerHTML = `<div class="toolbar"><h2>로그</h2></div><div class="lg-empty"><span class="lg-spin"></span>보관소 목록을 읽는 중…</div>`;
      return;
    }
    seenTick();
    const L = lay();
    const V = viewGet();
    const all = mine();
    const q = U.q.trim().toLowerCase();
    const hit = r => {
      if (!q) return true;
      const m = r.meta || {};
      return [r.title, m.ep, m.players, m.summary, (m.tags || []).join(' '), (spkOf(r) || []).join(' ')].join(' ').toLowerCase().includes(q);
    };
    const shown = sortRows(all.filter(hit), L);
    U.seq = shown.filter(r => !r.own).map(r => r.id);
    const k = {
      G,
      L,
      V,
      pin: d.logPin || {},
      hide: new Set(d.logHide || []),
      sess: N()
        .list('plan')
        .filter(x => x.t === 'sess'),
      faces: faceMap()
    };
    const known = new Set(L.folders.map(f => f.id));
    const secs = [...L.folders, { id: NONE }]
      .map(f => {
        const rows = shown.filter(r => (f.id === NONE ? !known.has(L.at[r.id]) : L.at[r.id] === f.id));
        return q && !rows.length ? '' : secHtml(f, rows, k, q);
      })
      .join('');
    const loose = C.rows.some(r => !r.camp);
    const gmBtns = G
      ? `<button class="btn sm" data-lg="new" title="보관소와 상관없이 여기서 직접 기록을 쓴다">＋ 기록</button>${(d.logDel || []).length ? `<button class="btn sm ghost" data-lg="undel" title="목록에서 뺀 보관소 로그 되살리기">🗑 뺀 것 ${(d.logDel || []).length}</button>` : ''}${loose ? `<button class="btn sm ghost" data-lg="folders" title="캠페인이 정해지지 않은 옛 로그 중 이 캠페인 폴더 고르기">📁 옛 폴더</button>` : ''}${N().MOD.logsAuto.button()}${N().MOD.logsRoom.button()}<button class="btn sm pri" data-lg="tool" title="로그 넣기 · 정리 · 보관소 올리기 (정리기 전체 화면)">📝 로그 정리기</button>`
      : '';
    el.innerHTML = `<div class="toolbar lg-tb"><h2>로그</h2><span class="note">${all.length}개${C.err ? ` · <span style="color:var(--red2)">${esc(C.err)}</span>` : ''}</span>
   <input type="search" id="lgQ" placeholder="제목 · 등장인물 · 태그 찾기" value="${esc(U.q)}"><select id="lgSort" title="늘어놓는 차례">${SORTS.map(([v, l]) => `<option value="${v}" ${sortGet() === v ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn sm ghost" data-lgfx="new" title="새 폴더 — 카드를 끌어다 놓아 넣어요">＋ 폴더</button><button class="btn sm ghost" data-lgfx="view" title="카드 크기 · 요약 · 등장인물 얼굴 · 로그 창 꾸미기">⚙ 보기 설정</button>${!G && layRead() && camp().logLay ? '<button class="btn sm ghost" data-lgfx="follow" title="이 브라우저에서 바꾼 정리를 버리고 GM 의 폴더 · 순서로 돌아간다">↺ GM 정리 따르기</button>' : ''}<span class="sp"></span>${gmBtns}<button class="btn xs ghost" data-lg="reload" title="보관소 다시 읽기">↻</button></div>
   ${inboxBar()}
   ${
     !all.length
       ? `<div class="lg-empty">아직 올라온 로그가 없어요.${G ? '<br>「📝 로그 정리기」에서 로그를 넣고 「이 브라우저에서 보관소에 올리기」를 켜면 여기에 카드로 나와요.' : ''}</div>`
       : !shown.length
         ? '<div class="lg-empty">찾는 로그가 없어요.</div>'
         : `<div class="lgboard sz-${esc(V.size)} ${V.sum ? '' : 'no-sum'} ${V.who ? '' : 'no-who'}" data-keep>${secs}</div>`
   }
   ${hintOff() ? '' : `<p class="lg-hint">카드를 누르면 열려요 · 끌어서 순서를 바꾸고 폴더 머리나 폴더 안에 놓아 정리해요 · 폴더 머리를 누르면 접고 펴요 ${G ? '' : '(휴대폰은 카드의 ⋯)'} · 「✏️ 손질」로 제목 · 요약을 고쳐요 · ${G ? '여기서 한 폴더 · 순서 정리는 PL 들의 처음 정리가 돼요(PL 이 직접 바꾼 정리는 그 사람 브라우저에 따로)' : '내가 바꾼 정리는 이 브라우저에만 남아요 — 바꾸기 전까지는 GM 의 정리를 따라가요'} <button type="button" class="btn xs ghost" data-lgfx="hint" title="이 안내 닫기">✕</button></p>`}`;
    bindList(el);
  }
  function bindList(el) {
    const qi = $('#lgQ', el);
    if (qi) {
      qi.oncompositionend = () => qi.oninput({ isComposing: false });
      qi.oninput = e => {
        if (e.isComposing) return;
        U.q = qi.value;
        const v = qi.value;
        N().render();
        const q2 = $('#lgQ');
        if (q2) {
          q2.focus();
          q2.setSelectionRange(v.length, v.length);
        }
      };
    }
    const so = $('#lgSort', el);
    if (so)
      so.onchange = () => {
        try {
          localStorage.setItem(SORT_K, so.value);
        } catch (e) {}
        N().render();
      };
    if (el._lgBound) return;
    el._lgBound = 1;
    el.addEventListener('click', e => {
      if (N().ST.view !== 'logs') return;
      const b = e.target.closest('[data-lg]');
      if (b) {
        if (b.tagName === 'A' && !e.ctrlKey && !e.metaKey && !e.shiftKey) e.preventDefault();
        return act(b.dataset.lg, b);
      }
      const fx = e.target.closest('[data-lgfx]');
      if (fx) return folderAct(fx.dataset.lgfx, fx.dataset.f);
      const ed = e.target.closest('[data-lgedit]');
      if (ed) return edit(ed.dataset.lgedit);
      const mn = e.target.closest('[data-lgmenu]');
      if (mn) return cardMenu(mn.dataset.lgmenu);
      const sh = e.target.closest('[data-lgsh]');
      if (sh && sh.dataset.lgsh !== NONE && !e.target.closest('.lgs-b')) return toggleSec(sh.dataset.lgsh);
      if (e.target.closest('a,button,input,select,.visb')) return;
      const c = e.target.closest('[data-lgc]');
      if (c) openRow(c.dataset.lgc);
    });
    el.addEventListener('keydown', e => {
      const c = e.target.closest && e.target.closest('[data-lgc]');
      if (c && e.key === 'Enter') openRow(c.dataset.lgc);
    });
    bindDrag(el);
  }
  /* 12-13: 접힘은 정리와 따로 둔다 — 폴더를 접고 펴기만 해도 PL 의 정리가 「내 정리」로 굳어 GM 정리를 못 따라가지 않게 */
  const CLOSED_K = () => LAY_K() + '_closed';
  function closedRead(L) {
    try {
      const c = JSON.parse(localStorage.getItem(CLOSED_K()) || 'null');
      if (c && typeof c === 'object') return c;
    } catch (e) {}
    return (L && L.closed) || {};
  }
  function toggleSec(fid) {
    const closed = closedRead(layRead());
    if (closed[fid]) delete closed[fid];
    else closed[fid] = 1;
    try {
      localStorage.setItem(CLOSED_K(), JSON.stringify(closed));
    } catch (e) {}
    N().render();
  }
  function openRow(id) {
    const r = mine().find(x => x.id === id);
    if (!r) return;
    if (r.own) return read(id);
    openLook(r);
  }
  /* 끌어서 정리: 카드 → 카드 위(그 앞, 그 카드의 폴더로) · 폴더 머리/폴더 안(그 폴더 맨 뒤로). 폴더 머리 → 다른 폴더 머리 위(그 앞으로) */
  function bindDrag(el) {
    let drag = null;
    const clear = () => el.querySelectorAll('.lg-over,.lg-drag').forEach(x => x.classList.remove('lg-over', 'lg-drag'));
    const tgtOf = e => {
      if (!drag) return null;
      if (drag.k === 'sec') return e.target.closest('[data-lgsh]');
      return e.target.closest('[data-lgc],[data-lgsh],[data-lgs]');
    };
    el.addEventListener('dragstart', e => {
      const c = e.target.closest && e.target.closest('[data-lgc],[data-lgsh]');
      if (!c) return;
      drag = c.dataset.lgc ? { k: 'card', id: c.dataset.lgc } : { k: 'sec', id: c.dataset.lgsh };
      (c.closest('.lgs') && drag.k === 'sec' ? c.closest('.lgs') : c).classList.add('lg-drag');
      e.dataTransfer.effectAllowed = 'move';
      try {
        e.dataTransfer.setData('text/plain', drag.id);
      } catch (x) {}
    });
    el.addEventListener('dragend', () => {
      drag = null;
      clear();
    });
    el.addEventListener('dragover', e => {
      const t = tgtOf(e);
      if (!t || t.dataset.lgc === drag.id || (drag.k === 'sec' && t.dataset.lgsh === drag.id)) return;
      e.preventDefault();
      if (!t.classList.contains('lg-over')) {
        el.querySelectorAll('.lg-over').forEach(x => x.classList.remove('lg-over'));
        t.classList.add('lg-over');
      }
    });
    el.addEventListener('drop', e => {
      const t = tgtOf(e);
      const dg = drag;
      drag = null;
      clear();
      if (!t) return;
      e.preventDefault();
      if (dg.k === 'sec') return moveFolder(dg.id, t.dataset.lgsh);
      if (t.dataset.lgc) return moveBefore(dg.id, t.dataset.lgc);
      moveTo(dg.id, t.dataset.lgsh || t.dataset.lgs);
    });
  }
  /* 카드 하나를 폴더 맨 뒤에 넣은 정리를 돌려준다 (저장은 부르는 쪽) */
  function placed(id, f) {
    const L = lay();
    L.un = (L.un || []).filter(x => x !== id);
    if (f === NONE) {
      delete L.at[id];
      L.un.push(id);
    } else L.at[id] = f;
    const o = sortRows(mine(), L)
      .map(r => r.id)
      .filter(x => x !== id);
    o.push(id);
    L.order = o;
    return L;
  }
  function moveTo(id, f) {
    const L = placed(id, f);
    if (L.closed && L.closed[f]) toggleSec(f);
    laySave(L);
    N().render();
    N().toast(f === NONE ? '분류를 뺐어요' : `「${(L.folders.find(x => x.id === f) || {}).name || ''}」 폴더로 옮겼어요`);
  }
  function moveBefore(id, before) {
    const L = lay();
    const o = sortRows(mine(), L)
      .map(r => r.id)
      .filter(x => x !== id);
    const i = o.indexOf(before);
    o.splice(i < 0 ? o.length : i, 0, id);
    L.order = o;
    if (L.at[before]) L.at[id] = L.at[before];
    else delete L.at[id];
    laySave(L);
    try {
      localStorage.setItem(SORT_K, 'mine');
    } catch (e) {}
    N().render();
  }
  function moveFolder(fid, before) {
    const L = lay();
    const f = L.folders.find(x => x.id === fid);
    if (!f || fid === before) return;
    const rest = L.folders.filter(x => x !== f);
    const i = before === NONE ? rest.length : rest.findIndex(x => x.id === before);
    rest.splice(i < 0 ? rest.length : i, 0, f);
    L.folders = rest;
    laySave(L);
    N().render();
  }
  function hintOff() {
    try {
      return !!localStorage.getItem('nt_loghint');
    } catch (e) {
      return false;
    }
  }
  /* 12-13: PL 이 직접 바꾼 정리를 버리고 GM 이 올린 정리(logLay)로 — 접힘은 남긴다 */
  async function followGm() {
    if (!(await N().confirmBox('이 브라우저에서 바꾼 로그 폴더 · 순서를 버리고 GM 의 정리를 따를까요?'))) return '';
    try {
      localStorage.removeItem(LAY_K());
    } catch (e) {}
    N().render();
    return '';
  }
  async function folderAct(k, fid) {
    if (k === 'view') return boardOpts();
    if (k === 'follow') return followGm();
    if (k === 'hint') {
      try {
        localStorage.setItem('nt_loghint', '1');
      } catch (e) {}
      return N().render();
    }
    const L = lay();
    if (k === 'new') {
      const nm = await N().promptBox('새 폴더 이름', '', '예: 1장 · 갠플 · 배틀');
      if (!nm || !nm.trim()) return '';
      const id = 'lf_' + Date.now().toString(36);
      L.folders.push({ id, name: nm.trim().slice(0, 30) });
      laySave(L);
      N().render();
      return id;
    }
    const f = L.folders.find(x => x.id === fid);
    if (!f) return '';
    if (k === 'up' || k === 'down') {
      const i = L.folders.indexOf(f);
      const j = k === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= L.folders.length) return '';
      L.folders.splice(i, 1);
      L.folders.splice(j, 0, f);
    } else if (k === 'ren') {
      const nm = await N().promptBox('폴더 이름', f.name, '');
      if (!nm || !nm.trim()) return '';
      f.name = nm.trim().slice(0, 30);
    } else if (k === 'del') {
      if (!(await N().confirmBox(`「${f.name}」 폴더를 지울까요? 안의 로그는 「분류 안 함」으로 돌아가요.`))) return '';
      L.folders = L.folders.filter(x => x !== f);
      for (const id of Object.keys(L.at)) if (L.at[id] === f.id) delete L.at[id];
    }
    laySave(L);
    N().render();
    return '';
  }
  /* ⚙ 보기 설정 — 카드 판(크기 · 요약 · 얼굴)은 여기서, 로그 창의 글꼴 · 배경 · 보일 것은 로그를 연 창의 「⚙ 보기 설정」에서 (이 브라우저에 남는다) */
  function boardOpts() {
    const V = viewGet();
    const md = N().openModal(
      `<div class="mhead"><h2>⚙ 보기 설정</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <div class="lgmn"><div class="lgmn-sec"><b>카드 판</b><div class="row" style="flex-wrap:wrap;gap:6px">${BOARD.map(([v, l]) => `<button class="btn sm ${V.size === v ? 'pri' : ''}" data-vs="${v}">${l}</button>`).join('')}</div>
   <label class="chk"><input type="checkbox" data-vk="sum" ${V.sum ? 'checked' : ''}> 요약 보이기</label><label class="chk"><input type="checkbox" data-vk="who" ${V.who ? 'checked' : ''}> 등장인물 얼굴 보이기</label></div>
   <div id="lglBox" class="lgl-box"><p class="small dim">로그 창 설정을 읽는 중…</p></div></div>`
    );
    lookStyleGet().then(st => {
      const box = md.querySelector('#lglBox');
      if (!box) return;
      box.innerHTML = lookSetHtml(st);
      bindLookSet(md, st);
    });
    md.onclick = e => {
      const b = e.target.closest('[data-vs]');
      if (!b) return;
      V.size = b.dataset.vs;
      viewSet(V);
      md.querySelectorAll('[data-vs]').forEach(x => x.classList.toggle('pri', x === b));
      N().render();
    };
    md.onchange = e => {
      const i = e.target.closest('[data-vk]');
      if (!i) return;
      V[i.dataset.vk] = i.checked ? 1 : 0;
      viewSet(V);
      N().render();
    };
  }
  /* 12-07 망령 「편집 버튼은 … 말고 더 눈에 잘 보이면」: 손질은 카드의 「✏️ 손질」 단추(edBtnHtml).
    카드 ⋯ (PL) — 휴대폰에서도 정리할 수 있게 (폴더로 · 맨 앞 · 맨 뒤).
    12-07 망령 「폴더 순서 이런 건 드래그로 다 할 수 있는 거잖아. 로그 손질 부분을 바로 뜨게 해」: GM 은 ⋯ 를 누르면 바로 손질 창(세션 잇기 · 숨기기 · 빼기는 그 아래 줄) */
  function cardMenu(id) {
    const r = mine().find(x => x.id === id);
    if (!r) return;
    const L = lay();
    const md = N().openModal(
      `<div class="mhead"><h2>${esc(r.title)}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <div class="lgmn"><button class="btn pri" data-mn="open">${r.own ? '읽기' : '열어 보기'}</button>
   <div class="lgmn-sec"><b>폴더로</b><div class="row" style="flex-wrap:wrap;gap:6px">${L.folders.map(f => `<button class="btn sm ${L.at[id] === f.id ? 'pri' : ''}" data-mf="${esc(f.id)}">📁 ${esc(f.name)}</button>`).join('')}<button class="btn sm ghost" data-mf="${NONE}">분류 안 함</button><button class="btn sm ghost" data-mn="newf">＋ 새 폴더에</button></div></div>
   <div class="lgmn-sec"><b>순서</b><div class="row" style="gap:6px"><button class="btn sm" data-mn="first">맨 앞으로</button><button class="btn sm" data-mn="last">맨 뒤로</button></div></div></div>`
    );
    md.onclick = async e => {
      const b = e.target.closest('[data-mn],[data-mf]');
      if (!b) return;
      N().closeModal();
      if (b.dataset.mf) return moveTo(id, b.dataset.mf);
      const k = b.dataset.mn;
      if (k === 'open') return openRow(id);
      if (k === 'first' || k === 'last') {
        const ids = sortRows(mine(), L)
          .map(x => x.id)
          .filter(x => x !== id);
        L.order = k === 'first' ? [id, ...ids] : [...ids, id];
        laySave(L);
        try {
          localStorage.setItem(SORT_K, 'mine');
        } catch (x) {}
        return N().render();
      }
      if (k === 'newf') {
        const nf = await folderAct('new');
        if (nf) moveTo(id, nf);
      }
    };
  }
  /* 보는 창: 정리기를 구경 모드(?look=1 — 넣기 · 고치기 · 올리기 도구 없이 목록 · 스타일 · 표시 옵션 · 찾기 · 인쇄)로 띄운다 */
  const lookUrl = id => {
    const hid = N().gm() ? [] : camp().logHide || [];
    return toolUrl(id) + '&look=1' + (N().gm() ? '&ed=1' : '') + (hid.length ? '&hide=' + encodeURIComponent(hid.join(',')) : '');
  };
  /* 12-10 망령 「걍 여기서도 편집할 수 있게 해줘」: 보는 창의 ✏️ 편집 = 안의 정리기(ui-addon MTL_LOOK_EDIT)를 편집 모드로. 닫거나 넘기기 전에 끝내서 저장한다 */
  async function lookEdit(ov, on) {
    const fr = ov && ov.querySelector('iframe');
    const w = fr && fr.contentWindow;
    if (!w || !w.MTL_LOOK_EDIT) return false;
    const v = await w.MTL_LOOK_EDIT(on);
    ov.classList.toggle('editing', v);
    const b = ov.querySelector('[data-lgv="ed"]');
    if (b) b.innerHTML = v ? '✓<span class="lgv-tx"> 편집 끝내기</span>' : '✏️<span class="lgv-tx"> 편집</span>';
    return v;
  }
  /* 12-13 망령 「삽화 버튼 눌렀을 때 로그 정리기로 가버리면 편의성이 넘 별론디」: 보는 창 안의 정리기(ui-addon MTL_LOOK_ILL)에서 삽화 창을 바로 띄운다 */
  async function lookIll(ov) {
    const fr = ov && ov.querySelector('iframe');
    const w = fr && fr.contentWindow;
    if (ov.classList.contains('editing')) await lookEdit(ov, false);
    if (!w || !w.MTL_LOOK_ILL || !(await w.MTL_LOOK_ILL())) N().toast('로그를 다 편 뒤에 다시 눌러 주세요');
  }
  async function lookLeave(fn) {
    const ov = document.getElementById('lgView');
    if (ov && ov.classList.contains('editing')) await lookEdit(ov, false);
    const w = ov && ov.querySelector('iframe') && ov.querySelector('iframe').contentWindow;
    if (w && w.MTL_LOOK_ILL) await w.MTL_LOOK_ILL(false);
    fn();
  }
  /* 12-06 검토: 보는 창에서 앞 · 뒤 로그로 (카드 판에 보이는 차례 그대로 — U.seq) */
  function lookStep(r, d) {
    const nav = U.seq.filter(id => mine().some(x => x.id === id));
    const i = nav.indexOf(r.id);
    const nx = i < 0 ? null : mine().find(x => x.id === nav[(i + d + nav.length) % nav.length]);
    if (nx && nx.id !== r.id) openLook(nx, true);
  }
  function openLook(r, quick) {
    closeLook();
    const m = r.meta || {};
    const nav = U.seq.includes(r.id) ? U.seq : [];
    const ov = document.createElement('div');
    ov.id = 'lgView';
    ov.innerHTML = `<div class="lgv-box" role="dialog" aria-label="${esc(r.title)}"><div class="lgv-bar"><button type="button" class="lgv-x" data-lgv="x" title="닫기 (Esc)">✕</button><div class="lgv-ttl"><b>${esc((m.ep ? m.ep + ' ' : '') + r.title)}</b><small>${esc(dateOf(r))} · ${r.count}줄 · 「⚙ 보기 설정」으로 내 화면에 맞게 꾸며요</small></div><span class="sp"></span>${nav.length > 1 ? `<span class="lgv-nav"><button type="button" class="btn sm ghost" data-lgv="prev" title="앞 로그 (Alt+←)">‹</button><small>${nav.indexOf(r.id) + 1} / ${nav.length}</small><button type="button" class="btn sm ghost" data-lgv="next" title="다음 로그 (Alt+→)">›</button></span>` : ''}<button type="button" class="btn sm" data-lgv="set" title="배경 · 글꼴 · 글자 크기 · 줄 간격 · 등장인물 그림 · 보일 것">⚙<span class="lgv-tx"> 보기 설정</span></button>${N().gm() ? `<button type="button" class="btn sm" data-lgv="ed" title="여기서 바로 고치기 — 글자를 눌러 고치고, 줄에 올리면 줄 추가 · 속성 · 삭제. 끝내면 보관소에 저장">✏️<span class="lgv-tx"> 편집</span></button><button type="button" class="btn sm ghost" data-lgv="ill" title="이 로그에 삽화 그리기 — 이 창에서 바로 AI 도구(삽화 탭)를 열어요">🎨<span class="lgv-tx"> 삽화</span></button><button type="button" class="btn sm ghost" data-lgv="edit" title="이 로그를 정리기 전체 화면으로">📝<span class="lgv-tx"> 정리기로</span></button><button type="button" class="btn sm ghost" data-lgv="del" title="이 로그 지우기">🗑</button>` : ''}<a class="btn sm ghost" href="${esc(lookUrl(r.id))}" target="_blank" rel="noopener" title="새 창으로">↗<span class="lgv-tx"> 새 창</span></a></div>
   <div class="lgv-body"><div class="lgv-load"><span class="lg-spin"></span>로그를 펴는 중…</div><iframe title="로그 보기" src="${esc(lookUrl(r.id))}"></iframe></div></div>`;
    if (quick) ov.classList.add('on', 'quick');
    document.body.appendChild(ov);
    document.documentElement.classList.add('lgtool-on');
    requestAnimationFrame(() => ov.classList.add('on'));
    ov._row = r;
    const fr = ov.querySelector('iframe');
    fr.onload = () => setTimeout(() => ov.classList.add('ready'), 250);
    ov.onclick = e => {
      if (e.target === ov) return lookLeave(closeLook);
      const b = e.target.closest('[data-lgv]');
      if (!b) return;
      if (b.dataset.lgv === 'x') lookLeave(closeLook);
      else if (b.dataset.lgv === 'prev' || b.dataset.lgv === 'next') lookLeave(() => lookStep(r, b.dataset.lgv === 'prev' ? -1 : 1));
      else if (b.dataset.lgv === 'ed') lookEdit(ov);
      else if (b.dataset.lgv === 'edit') lookLeave(() => openTool(r.id));
      else if (b.dataset.lgv === 'ill') lookIll(ov);
      else if (b.dataset.lgv === 'del') {
        closeLook();
        act('del', { dataset: { id: r.id } });
      } else if (b.dataset.lgv === 'set') {
        const w = fr.contentWindow;
        const on = w && w.MTL_LOOK_SET ? w.MTL_LOOK_SET() : false;
        b.classList.toggle('pri', !!on);
      }
    };
  }
  function closeLook() {
    const ov = document.getElementById('lgView');
    if (!ov) return;
    ov.remove();
    if (!document.getElementById('lgTool')) document.documentElement.classList.remove('lgtool-on');
  }
  document.addEventListener('keydown', e => {
    const ov = document.getElementById('lgView');
    if (!ov || document.querySelector('.modal')) return;
    if (e.key === 'Escape') lookLeave(closeLook);
    else if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && ov._row)
      lookLeave(() => lookStep(ov._row, e.key === 'ArrowLeft' ? -1 : 1));
  });
  /* 12-06 로그 정리기를 이 탭 위에 띄운다: 화면 전체를 덮는 판(본문 다시 그리기와 따로 — 노트가 다시 그려도 정리기가 새로 불러와지지 않게).
    정리기의 「노트 그림 잇기」는 MKM_CHARS(이 캠페인 인물 · 이어 둔 제작기 트레이너 · 포켓몬 그림)를 읽는다 */
  window.MKM_LABEL = '세션 노트';
  window.MKM_CHARS = () => {
    const out = [];
    const add = (name, image, kind) => {
      if (name && image) out.push({ name: String(name), image: String(image), kind });
    };
    N()
      .list('ents')
      .forEach(e => add(e.title, e.face || e.photo, 'trainer'));
    const MK = window.NT_MAKER;
    if (MK && MK.linkedTrainers) {
      try {
        for (const t of MK.linkedTrainers()) {
          add(t.name, MK.img(t), 'trainer');
          for (const m of MK.mons(t.id) || []) add(m.name, MK.img(m), 'poke');
        }
      } catch (e) {}
    }
    return out;
  };
  /* 12-10 망령 「옛 로그도 세워줘」: 정리기 무대 판(stage-addon)이 스탠딩 기록이 없는 줄에 세울 이름 → 기본 스탠딩.
    이미 받아 둔 것만 쓴다(추가 조회 없음): 이어 둔 제작기 트레이너 · 포켓몬 → 노트 PC · NPC 시트 → 인물 항목의 스탠딩 그림 */
  window.MKM_STANDS = () => {
    const out = [];
    const add = (name, x) => {
      const L = (x && x.stands) || [];
      const a = L[+x.standActive || 0] || L[0];
      if (name && a && a.src) out.push({ name: String(name), src: String(a.src) });
    };
    const MK = window.NT_MAKER;
    if (MK && MK.linkedTrainers) {
      try {
        for (const t of MK.linkedTrainers()) {
          add(t.name, t);
          for (const m of MK.mons(t.id) || []) add(m.name, m);
        }
      } catch (e) {}
    }
    for (const k of ['pc', 'npc'])
      N()
        .list(k)
        .forEach(x => add(x.name || x.title, x));
    N()
      .list('ents')
      .forEach(e => {
        if (e.title && e.photo) out.push({ name: String(e.title), src: String(e.photo) });
      });
    return out;
  };
  function openTool(id) {
    closeTool();
    const nm = (N().ST.campInfo || {}).name || '';
    const ov = document.createElement('div');
    ov.id = 'lgTool';
    ov.innerHTML = `<div class="lgtbar"><button class="btn sm" data-lgt="x">← 로그로</button><b>📝 로그 정리기</b><span class="dim small">${esc(nm)}</span><span class="sp"></span><a class="btn sm ghost" href="${esc(toolUrl(id))}" target="_blank" rel="noopener" title="정리기만 새 창으로">새 창 ↗</a></div><iframe title="로그 정리기" src="${esc(toolUrl(id))}"></iframe>`;
    document.body.appendChild(ov);
    document.documentElement.classList.add('lgtool-on');
    ov.querySelector('[data-lgt="x"]').onclick = () => {
      closeTool();
      load(true).then(() => N().render());
    };
  }
  function closeTool() {
    const ov = document.getElementById('lgTool');
    if (ov) ov.remove();
    if (!document.getElementById('lgView')) document.documentElement.classList.remove('lgtool-on');
  }
  /* 11-03: 바꾼 칸만(campPatch). logPin 처럼 객체 칸은 안쪽까지 합쳐지므로, 빼는 키는 null 로 보낸다 */
  async function saveCamp(patch) {
    try {
      await N().campPatch(patch);
      N().render();
    } catch (e) {
      N().toast('저장 실패: ' + e.message);
    }
  }
  async function act(k, b) {
    const id = b.dataset.id;
    const d = camp();
    if (k === 'reload') {
      await load(true);
      N().render();
      return;
    }
    if (k === 'read') return read(id);
    if (k === 'open') return openRow(id);
    if (k === 'tool') return openTool('');
    if (!N().gm()) return;
    if (k === 'inbox') return inboxImport(b);
    if (k === 'tidy') return N().MOD.logsAuto.open();
    if (k === 'room') return N().MOD.logsRoom.open();
    if (k === 'new' || k === 'edit') return edit(k === 'new' ? '' : id);
    if (k === 'del') {
      const own = !!N().doc('logs', id) && !String(id).startsWith('mt_');
      if (own) {
        const x = N().data('logs', id) || {};
        if (
          !(await N().confirmBox(
            `「${x.title || '기록'}」 을(를) 지울까요? 바로 지워져요 (설정 탭 「🗑 최근 지운 것」에서 30일 안에 되살릴 수 있어요).`
          ))
        )
          return;
        await N().del('logs', id);
        N().toastUndo('지웠어요');
        return;
      }
      return delAsk(id);
    }
    if (k === 'undel') {
      const L = d.logDel || [];
      const md = N().openModal(
        `<div class="mhead"><h2>목록에서 뺀 보관소 로그</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div class="col" style="gap:6px">${L.map(
          x => {
            const r = C.rows.find(y => y.id === x);
            return `<div class="row" style="gap:8px"><span style="flex:1">${esc((r && r.title) || x)}</span><button class="btn xs" data-ud="${esc(x)}">되살리기</button></div>`;
          }
        ).join('')}</div>`
      );
      md.querySelectorAll('[data-ud]').forEach(
        b2 =>
          (b2.onclick = async () => {
            N().closeModal();
            await saveCamp({ logDel: (camp().logDel || []).filter(y => y !== b2.dataset.ud) });
          })
      );
      return;
    }
    if (k === 'folders') {
      const cur = new Set(d.logFolders || []);
      /* 12-06: 이제 옛 로그(camp 없음)에만 쓴다 */
      const all = [...new Set(C.rows.filter(r => !r.camp).map(r => r.folder || ''))];
      const md = N().openModal(
        `<div class="mhead"><h2>이 캠페인의 로그 폴더</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><p class="small dim">캠페인이 정해지지 않은 옛 로그 중, 고른 폴더 것을 이 캠페인 목록에 보여요. 정리기의 「캠페인 없는 로그 가져오기」로 옮기면 이 칸은 필요 없어요.</p><div class="row" style="flex-wrap:wrap;gap:6px">${all.map(f => `<label class="chk chip ${cur.has(f) ? 'on' : ''}"><input type="checkbox" value="${esc(f)}" ${cur.has(f) ? 'checked' : ''} hidden>${esc(fname(f))} <small class="dim">${C.rows.filter(r => (r.folder || '') === f).length}</small></label>`).join('')}</div><div class="mfoot"><span class="sp"></span><button class="btn pri" id="lfOk">저장</button></div>`
      );
      $$('.chk input', md).forEach(i => (i.onchange = () => i.parentElement.classList.toggle('on', i.checked)));
      $('#lfOk', md).onclick = async () => {
        const v = $$('.chk input:checked', md).map(i => i.value);
        N().closeModal();
        await saveCamp({ logFolders: v });
      };
      return;
    }
    if (k === 'hide') {
      const h = new Set(d.logHide || []);
      h.has(id) ? h.delete(id) : h.add(id);
      await saveCamp({ logHide: [...h] });
      return;
    }
    if (k === 'pin') {
      const sess = N()
        .list('plan')
        .filter(x => x.t === 'sess')
        .sort((a, b) => (a.order || 0) - (b.order || 0));
      const pin = Object.assign({}, d.logPin || {});
      if (N().doc('logs', id) && !String(id).startsWith('mt_')) pin[id] = (N().data('logs', id) || {}).sess || '';
      const md = N().openModal(
        `<div class="mhead"><h2>세션에 잇기</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><label class="lbl">세션<select id="lpS"><option value="">— 없음 —</option>${sess.map(s => `<option value="${esc(s.id)}" ${pin[id] === s.id ? 'selected' : ''}>${esc(s.label || '')} ${esc(s.date || '')} ${esc(s.what || '')}</option>`).join('')}</select></label><div class="mfoot"><span class="sp"></span><button class="btn pri" id="lpOk">저장</button></div>`
      );
      $('#lpOk', md).onclick = async () => {
        const v = $('#lpS', md).value;
        N().closeModal();
        if (N().doc('logs', id) && !String(id).startsWith('mt_'))
          return N().patch('logs', id, x => {
            x.sess = v;
          });
        await saveCamp({ logPin: { [id]: v || null } });
      };
    }
  }
  /* 직접 쓴 기록 읽기 */
  function read(id) {
    const x = N().data('logs', id);
    if (!x) return;
    const G = N().gm();
    const s = x.sess && N().data('plan', x.sess);
    const md = N().openModal(
      `<div class="mhead"><h2>${esc(x.ep ? x.ep + ' ' : '')}${esc(x.title || '기록')}</h2><span class="sp"></span>${G ? `<button class="btn sm" data-lr="edit">고치기</button>` : ''}<button class="btn ghost" data-x>닫기</button></div>
   <div class="small dim" style="margin-bottom:8px">${esc(x.date || '')}${x.players ? ' · ' + esc(x.players) : ''}${(x.tags || []).length ? ' · ' + x.tags.map(t => '#' + esc(t)).join(' ') : ''}${s ? ' · 📅 세션 ' + esc(s.label || '') : ''}</div>
   ${x.summary ? `<div class="card" style="margin-bottom:10px;white-space:pre-wrap">${esc(x.summary)}</div>` : ''}
   ${x.body ? `<div class="logbody">${esc(x.body)}</div>` : '<p class="dim small">본문이 없어요.</p>'}
   ${x.url ? `<p style="margin-top:10px"><a class="btn sm" href="${esc(x.url)}" target="_blank" rel="noopener">링크 열기 ↗</a></p>` : ''}`,
      'wide'
    );
    const e = md.querySelector('[data-lr="edit"]');
    if (e) e.onclick = () => edit(id);
  }
  /* 12-06 망령 「이것도 ui 꼬라지」: 손질 창 — 왼쪽에 고치는 대로 바뀌는 카드 미리 보기, 참가자 · 태그는 눌러 넣는 추천 칩 */
  function editLive(md, r, own, o) {
    const val = q => {
      const e = md.querySelector(q);
      return e ? e.value.trim() : '';
    };
    const paint = () => {
      const base = r || {
        id: 'new',
        own: 1,
        count: String(val('#lgB')).split('\n').filter(Boolean).length,
        created: o.created || Date.now(),
        body: val('#lgB')
      };
      const meta = {
        ep: val('#lgE'),
        date: val('#lgD'),
        players: val('#lgP'),
        summary: val('#lgM'),
        tags: val('#lgG')
          .split(',')
          .map(t => t.trim().replace(/^#/, ''))
          .filter(Boolean)
      };
      const row = Object.assign({}, base, { own: own ? 1 : 0, title: val('#lgT') || '(제목 없음)', meta, body: own ? val('#lgB') : base.body });
      const k = { G: false, pin: {}, hide: new Set(), sess: [], faces: faceMap() };
      const pv = md.querySelector('#lgPrev');
      if (pv) pv.innerHTML = cardHtml(row, k).replace('draggable="true"', 'draggable="false"');
      const mn = md.querySelector('#lgMn');
      if (mn) mn.textContent = meta.summary ? meta.summary.length + '자' : '';
    };
    md.addEventListener('input', paint);
    md.addEventListener('click', e => {
      const b = e.target.closest('[data-sug]');
      if (!b) return;
      e.preventDefault();
      const k = b.dataset.sug;
      if (k === 'today') {
        const d = new Date();
        md.querySelector('#lgD').value = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
      } else {
        const inp = md.querySelector(k === 'p' ? '#lgP' : '#lgG');
        const sep = k === 'p' ? ' · ' : ', ';
        const cur = inp.value
          .split(k === 'p' ? /[·,]/ : /,/)
          .map(x => x.trim())
          .filter(Boolean);
        if (!cur.includes(b.dataset.v)) inp.value = cur.concat(b.dataset.v).join(sep);
        b.remove();
      }
      paint();
    });
    paint();
  }
  /* 12-07 망령 「요 ui 는 좀 더 꾸미면 좋겠고」: 손질 창 왼쪽 — 카드 미리 보기 무대 · 보관소 원본 이름표 · 안내 */
  function editSideHtml(r, isMt) {
    const sp = r && spkInfo(r);
    const facts = r
      ? [
          ['원본 제목', r.title],
          ['줄 수', r.count + '줄'],
          ['올린 날', r.created ? new Date(r.created).toLocaleDateString('ko-KR') : ''],
          ['시간', sp && sp.t ? sp.t.join(' – ') : '']
        ].filter(x => x[1])
      : [];
    const dl = facts.length ? `<dl class="lge-facts">${facts.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>` : '';
    const note = isMt ? '<p class="lge-note"><i>ℹ</i>이 캠페인에서 보이는 제목 · 요약만 바뀌어요. 보관소의 원본 로그는 그대로예요.</p>' : '';
    return `<div class="lge-side"><div class="lge-stage"><div class="lge-cap">✦ 카드 미리 보기</div><div class="lge-prev" id="lgPrev"></div></div>${dl}${note}</div>`;
  }
  /* 12-10 망령 「로그 탭에서 삭제 기능이 없네」: 보관소 로그 🗑 — 「목록에서 빼기」(이 캠페인만 · 되살리기 됨) 또는 「보관소에서 완전히 지우기」(모든 곳 · 되살릴 수 없음, 한 번 더 묻는다) */
  function delAsk(id) {
    const r = C.rows.find(x => x.id === id);
    const nm = (ovOf(id) || {}).title || (r && r.title) || id;
    const md = N().openModal(
      `<div class="mhead"><h2>🗑 「${esc(nm)}」 지우기</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <div class="col" style="gap:8px"><button class="btn" data-ldel="list">목록에서 빼기<small class="dim"> — 이 캠페인 로그 탭에서만 · 「🗑 뺀 것」에서 되살릴 수 있어요</small></button>
   <button class="btn danger" data-ldel="gone">보관소에서 완전히 지우기<small> — 정리기 · 다른 캠페인에서도 사라지고 되살릴 수 없어요</small></button></div>`
    );
    md.querySelector('[data-ldel="list"]').onclick = async () => {
      N().closeModal();
      const L = new Set(camp().logDel || []);
      L.add(id);
      await saveCamp({ logDel: [...L], logPin: { [id]: null } });
      N().toast('목록에서 뺐어요');
    };
    md.querySelector('[data-ldel="gone"]').onclick = async () => {
      N().closeModal();
      if (!(await N().confirmBox(`「${nm}」 을(를) 보관소에서 완전히 지울까요? 되살릴 수 없어요.`))) return;
      await delGone(id);
    };
  }
  async function delGone(id) {
    try {
      await N()
        .DBS()
        .mtlogDel(id, (C.rows.find(x => x.id === id) || {}).camp || N().ST.camp);
    } catch (e) {
      return N().toast('지우지 못했어요: ' + (e.message || e));
    }
    if (N().doc('logs', 'mt_' + id)) await N().del('logs', 'mt_' + id);
    if ((camp().logPin || {})[id] || (camp().logHide || []).includes(id))
      await saveCamp({ logPin: { [id]: null }, logHide: (camp().logHide || []).filter(x => x !== id) });
    await load(true);
    N().render();
    N().toast('보관소에서 지웠어요');
  }
  /* 12-07: 손질 창 아래 줄 — 예전 ⋯ 메뉴의 GM 일(세션에 잇기 · PL 에게 숨기기 · 목록에서 빼기). 누르면 창을 닫고 act 로 */
  function editActsHtml(id, isMt) {
    if (!id || !N().gm()) return '';
    const hid = new Set(camp().logHide || []).has(id);
    const pin = isMt ? `<button type="button" class="btn sm" data-ea="pin">📅 세션에 잇기</button>` : '';
    const hide = isMt ? `<button type="button" class="btn sm" data-ea="hide">${hid ? '👁 PL 에게 다시 보이기' : '🔒 PL 에게 숨기기'}</button>` : '';
    const del = `<button type="button" class="btn sm ghost danger" data-ea="del">🗑 ${isMt ? '목록에서 빼기' : '지우기'}</button>`;
    return `<div class="lge-acts"><span class="lge-acts-h">관리</span>${pin}${hide}<span class="sp"></span>${del}</div>`;
  }
  function bindEditActs(md, id) {
    md.querySelectorAll('[data-ea]').forEach(
      b =>
        (b.onclick = () => {
          N().closeModal();
          act(b.dataset.ea, { dataset: { id } });
        })
    );
  }
  /* 더하기 · 고치기. id '' = 새 기록, 보관소 로그 id = 덮어쓰기(mt_<id>), lg_… = 직접 쓴 기록 */
  function edit(id) {
    const isMt = !!id && C.rows.some(r => r.id === id);
    const own = !id || (!isMt && !!N().doc('logs', id));
    const r = isMt ? C.rows.find(x => x.id === id) : null;
    const o = isMt ? ovOf(id) || {} : id ? N().data('logs', id) || {} : {};
    const m = (r && r.meta) || {};
    const v = k => (o[k] != null && o[k] !== '' ? o[k] : (isMt ? (k === 'title' ? r.title : m[k]) : '') || '');
    const tags = (o.tags && o.tags.length ? o.tags : isMt ? m.tags : []) || [];
    const sess = N()
      .list('plan')
      .filter(x => x.t === 'sess')
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    const folds = [
      ...new Set(
        ownRows()
          .map(x => x.ofold)
          .filter(Boolean)
      )
    ];
    const tagPool = [...new Set(mine().flatMap(x => (x.meta && x.meta.tags) || []))].filter(t => !tags.includes(t)).slice(0, 12);
    const spkPool = (r && spkOf(r)) || [];
    const sug = (lst, key) =>
      lst.length
        ? `<div class="lge-sug">${lst.map(x => `<button type="button" class="lgc-chip" data-sug="${key}" data-v="${esc(x)}">＋ ${esc(x)}</button>`).join('')}</div>`
        : '';
    const md = N().openModal(
      `<div class="mhead"><h2>${!id ? '새 기록' : isMt ? '로그 손질' : '기록 고치기'}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <div class="lge">${editSideHtml(r, isMt)}
   <div class="lge-form"><section class="lge-box"><h4><i>📝</i>기본</h4><label class="lge-f"><span>제목</span><input type="text" id="lgT" class="lge-big" value="${esc(v('title'))}" placeholder="예: 3세션 · 번역소"></label>
    <div class="lge-row"><label class="lge-f sm"><span>회차</span><input type="text" id="lgE" value="${esc(v('ep'))}" placeholder="예: ③"></label><label class="lge-f"><span>날짜</span><span class="lge-in"><input type="text" id="lgD" value="${esc(v('date'))}" placeholder="예: 2026.10.26"><button type="button" class="btn xs ghost" data-sug="today">오늘</button></span></label></div></section>
    <section class="lge-box"><h4><i>👥</i>참가자 · 태그</h4><label class="lge-f"><span>참가자 <em>· 로 나눠요</em></span><input type="text" id="lgP" value="${esc(v('players'))}" placeholder="${esc(spkPool.length ? '아래 칩을 눌러 넣어요' : '예: 명운 · 소라')}">${sug(spkPool, 'p')}</label>
    <label class="lge-f"><span>태그 <em>쉼표로</em></span><input type="text" id="lgG" value="${esc(tags.join(', '))}" placeholder="예: 갠플, 배틀">${sug(tagPool, 'g')}</label></section>
    ${
      own
        ? `<section class="lge-box"><h4><i>📚</i>묶음 · 세션</h4><div class="lge-row"><label class="lge-f"><span>묶음 <em>비우면 「직접 쓴 기록」</em></span><input type="text" id="lgF2" list="lgFl" value="${esc(o.folder || '')}"><datalist id="lgFl">${folds.map(f => `<option value="${esc(f)}">`).join('')}</datalist></label>
    <label class="lge-f"><span>세션</span><select id="lgS"><option value="">— 없음 —</option>${sess.map(s => `<option value="${esc(s.id)}" ${o.sess === s.id ? 'selected' : ''}>${esc(s.label || '')} ${esc(s.date || '')} ${esc(s.what || '')}</option>`).join('')}</select></label></div></section>`
        : ''
    }
    <section class="lge-box"><h4><i>💬</i>요약<em id="lgMn"></em></h4><label class="lge-f"><textarea id="lgM" rows="4" placeholder="무슨 일이 있었는지 두세 줄 — 카드에 보여요">${esc(v('summary'))}</textarea></label></section>
    ${
      own
        ? `<section class="lge-box"><h4><i>📜</i>본문 · 링크</h4><label class="lge-f"><span>본문 <em>로그를 붙여 넣거나 정리한 글</em></span><textarea id="lgB" rows="8">${esc(o.body || '')}</textarea></label>
    <div class="lge-row"><label class="lge-f"><span>링크 <em>다른 곳에 둔 로그 · 영상</em></span><input type="text" id="lgU" value="${esc(o.url || '')}" placeholder="https://"></label>
    <label class="lge-f sm2"><span>공개</span>${N().visSelect(id ? (N().doc('logs', id) || {}).vis : 'gm', 'lgV')}</label></div></section>`
        : ''
    }</div></div>
   ${editActsHtml(id, isMt)}
   <div class="mfoot">${isMt && N().doc('logs', 'mt_' + id) ? '<button class="btn ghost" id="lgReset" title="고친 것을 버리고 원본대로">원본대로</button>' : ''}<span class="sp"></span><button class="btn ghost" data-x>그만두기</button><button class="btn pri lge-save" id="lgOk">✓ 저장</button></div>`,
      'wide lgemd'
    );
    const val = s => {
      const e = md.querySelector(s);
      return e ? e.value.trim() : '';
    };
    editLive(md, r, own, o);
    bindEditActs(md, id);
    const rs = md.querySelector('#lgReset');
    if (rs)
      rs.onclick = async () => {
        N().closeModal();
        await N().del('logs', 'mt_' + id);
      };
    md.querySelector('#lgOk').onclick = async () => {
      const n = {
        title: val('#lgT'),
        ep: val('#lgE'),
        date: val('#lgD'),
        players: val('#lgP'),
        tags: val('#lgG')
          .split(',')
          .map(t => t.trim().replace(/^#/, ''))
          .filter(Boolean),
        summary: val('#lgM')
      };
      if (isMt) {
        N().closeModal();
        n.by = N().gm() ? 'gm' : N().me();
        await N().put('logs', 'mt_' + id, n, 'pub');
        N().toast('고쳤어요 (원본은 그대로)');
        return;
      }
      if (!n.title && !val('#lgB')) return N().toast('제목이나 본문을 적어 주세요');
      Object.assign(n, {
        title: n.title || '기록',
        body: md.querySelector('#lgB').value,
        url: val('#lgU'),
        folder: val('#lgF2'),
        sess: val('#lgS'),
        created: o.created || Date.now()
      });
      const vis = md.querySelector('#lgV').value;
      const nid = id || N().uid('lg_');
      N().closeModal();
      await N().put('logs', nid, n, vis);
      N().toast(id ? '고쳤어요' : '기록을 더했어요' + (vis === 'gm' ? ' (지금은 GM만 — 공개 칩으로 바꿔요)' : ''));
    };
  }
  document.addEventListener(
    'click',
    e => {
      const b = e.target.closest('[data-lgread]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      read(b.dataset.lgread);
    },
    true
  );
  /* 12-08 망령 「로그 보관소 새로고침 하니 갱신은 되는데 세션 노트에서 자체적으로 도달하거나 알람은 안 오네」:
    정리기가 보관소에 올리면 실시간 알림(t:'mtlog')이 온다 → 목록을 다시 받고, 이 캠페인에서 보이는 새 로그면 알림(🔔 · 토스트 · 숨은 탭이면 브라우저 알림) */
  async function arrived(p) {
    await load(true);
    const r = p.id && mine().find(x => x.id === p.id);
    if (r && p.isNew && window.NT_NOTICE) NT_NOTICE.push('mtlog', r.id, 'new', { title: r.title });
    if (N().ST.view === 'logs') N().render();
  }
  /* 웹툴이 보낸 로그가 자동으로 못 올라가 받은편지함에 남았다(t:'mtinbox') — GM 에게만 알림 */
  async function inboxArrived(p) {
    if (!N().gm()) return;
    await load(true);
    if (window.NT_NOTICE) NT_NOTICE.push('mtinbox', p.id, 'new', { title: (p.title || '로그') + (p.by ? ' · ' + p.by : '') });
    if (N().ST.view === 'logs') N().render();
  }
  /* 알림을 못 받았을 때(잠든 노트북 · 끊긴 연결) — 탭으로 돌아오면 5분 넘은 목록은 다시 받는다 */
  document.addEventListener('visibilitychange', async () => {
    /* 12-09 사용량: 로그 목록을 쓰는 화면(로그 · 타임라인)을 보고 있을 때만 */
    if (document.hidden || !C.at || Date.now() - C.at < 300000 || !['logs', 'tline'].includes(N().ST.view)) return;
    await load(true);
    if (N().ST.view === 'logs') N().render();
  });
  N().MOD.logs = {
    render,
    load,
    arrived,
    inboxArrived,
    rows: mine,
    openRow,
    edit,
    dateOf,
    lay,
    fileInto: (id, f) => laySave(placed(id, f), true),
    folders: () => C.folders,
    inFolder: f => C.rows.filter(r => (r.folder || '') === f),
    logsOf: sid => {
      const pin = camp().logPin || {};
      return C.rows.filter(r => pin[r.id] === sid).concat(ownRows().filter(r => r.sess === sid));
    },
    toolUrl,
    openTool,
    read
  };
})();
