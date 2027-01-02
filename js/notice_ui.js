/* ---------- 알림: 보고 있는 동안 남이 올리거나 고친 문서를 띄운다 ----------
   app.js 의 실시간 수신(onDoc · onPing doc · onDel)에서 NT_NOTICE.push 를 부른다. 내가 쓴 것(에코)은 app.js 가 걸러 준다.
   위 띠의 🔔 에 안 읽은 수 · 누르면 목록 · 항목을 누르면 그 곳으로(NT_FAV.go 와 같은 길). 탭이 숨어 있으면 제목에 (n) 과, 허락돼 있으면 브라우저 알림. */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, esc } = window.NT;
  const L = [];
  let unread = 0,
    open = false;
  const baseTitle = document.title;
  const KL = {
    ents: '항목',
    spots: '장소',
    maps: '지도',
    mark: '지도 표식',
    routes: '루트',
    rels: '관계',
    pc: 'PC 시트',
    npc: 'NPC 시트',
    pcp: 'PC 비밀 칸',
    plan: '일정',
    avail: '일정 투표',
    sec: 'GM 메모',
    links: '이음선',
    logs: '기록',
    tl: '타임라인',
    mtlog: '로그',
    mtinbox: '웹툴에서 온 로그',
    dgs: '던전',
    town: '마을',
    d4loot: '보물',
    d4mats: '재료',
    d4recipe: '아르마 도안',
    sgshow: 'GM 이 보여 준 것'
  };
  const nameOf = (kind, id, d) => {
    d = d || N().data(kind, id) || {};
    if (kind === 'ents') return d.title;
    if (kind === 'town') return d.name || '마을';
    if (kind === 'mark') return d.n || '표식';
    if (kind === 'd4loot') return d.n || '금화';
    if (kind === 'd4mats') return '재료 주머니';
    if (kind === 'd4recipe') return d.resN || '아르마 도안';
    if (kind === 'sgshow')
      return [...(d.prizes || []), ...(d.enigmas || [])]
        .map(row => row.n)
        .filter(Boolean)
        .join(' · ');
    if (kind === 'spots' || kind === 'maps' || kind === 'routes' || kind === 'pc' || kind === 'npc') return d.name;
    if (kind === 'rels') {
      const a = N().data('ents', d.a) || {},
        b = N().data('ents', d.b) || {};
      return (a.title || '?') + ' → ' + (b.title || '?');
    }
    if (kind === 'plan')
      return d.t === 'sess'
        ? '세션 ' + (d.label || '') + ' ' + (d.what || '')
        : d.t === 'note'
          ? '메모 · ' + (d.k || '')
          : d.t === 'cand'
            ? '후보 날짜 ' + (d.date || '')
            : d.title || '';
    if (kind === 'avail') {
      const seat = String(id).split('_').pop();
      return (N().seatName(seat) || seat) + (String(id).startsWith('wk_') ? ' · 평소 되는 요일' : ' · ' + String(id).split('_')[0]);
    }
    if (kind === 'logs') return d.title || '기록';
    if (kind === 'tl') return d.title || '';
    if (kind === 'mtlog' || kind === 'mtinbox') return d.title || '로그';
    if (kind === 'dgs') return d.n || '던전';
    if (kind === 'sec') return String(id);
    if (kind === 'pcp') return N().seatName(id) || id;
    return id;
  };
  const goOf = (kind, id) => {
    if (kind === 'sec') {
      const [k, i] = String(id).split(':');
      return goOf({ spot: 'spots', ent: 'ents', route: 'routes', pc: 'pc', npc: 'npc' }[k] || k, i);
    }
    if (kind === 'pcp') return { kind: 'pc', id };
    if (kind === 'plan') {
      const d = N().data('plan', id) || {};
      return { kind: d.t === 'sess' ? 'sess' : 'plan', id };
    }
    if (kind === 'd4mats' || kind === 'd4recipe') return { kind: 'tab', id: 'd4loot' };
    if (kind === 'town' || kind === 'd4loot' || kind === 'sgshow') return { kind: 'tab', id: kind };
    if (kind === 'avail' || kind === 'maps' || kind === 'links' || kind === 'mark')
      return { kind: 'tab', id: kind === 'maps' || kind === 'mark' ? 'map' : 'plan' };
    if (kind === 'rels') return { kind: 'tab', id: 'graph' };
    if (kind === 'tl') return { kind: 'tab', id: 'tline' };
    if (kind === 'logs') return String(id).startsWith('mt_') ? { kind: 'tab', id: 'logs' } : { kind: 'logs', id };
    return { kind, id };
  };
  function push(kind, id, ev, data) {
    if (!N().ST.camp) return;
    /* 마을에서 고른 할 일(avail 'town_…' · js/town_ui.js)은 알리지 않는다 — 지도 위 얼굴이 바로 움직인다 */
    if (kind === 'avail' && String(id).startsWith('town_')) return;
    /* 보여 준 프라이즈 · 에니그마를 GM 이 다시 거둔 것은 알리지 않는다 */
    if (kind === 'sgshow' && ev === 'del') return;
    const t = { kind, id, ev, at: Date.now(), name: nameOf(kind, id, data) || '', who: (data && data._by) || '' };
    L.unshift(t);
    if (L.length > 50) L.pop();
    unread++;
    const txt = `${ev === 'del' ? '지움' : ev === 'new' ? '새로' : '고침'} · ${KL[kind] || kind} 「${t.name}」`;
    toastN(txt, t);
    paintBell();
    if (document.hidden) {
      document.title = `(${unread}) ${baseTitle}`;
      try {
        if ('Notification' in window && Notification.permission === 'granted')
          new Notification('세션 노트 · ' + ((N().ST.campInfo || {}).name || ''), { body: txt, tag: 'nt-' + kind + '-' + id });
      } catch (e) {}
    }
  }
  function toastN(txt, t) {
    let box = $('#ntNotices');
    if (!box) {
      box = document.createElement('div');
      box.id = 'ntNotices';
      document.body.appendChild(box);
    }
    const d = document.createElement('div');
    d.className = 'ntn';
    d.innerHTML = `<span>📣 ${esc(txt)}</span>${t.ev !== 'del' ? '<b>보기</b>' : ''}`;
    d.onclick = () => {
      d.remove();
      if (t.ev !== 'del') go(t);
    };
    box.appendChild(d);
    setTimeout(() => {
      d.classList.add('out');
      setTimeout(() => d.remove(), 400);
    }, 8000);
  }
  function go(t) {
    if (t.kind === 'dgs' && window.NT_DG) return NT_DG.openEd(t.id);
    /* 12-08 보관소에 새로 올라온 로그 — 로그 탭으로 가서 그 로그를 연다 */
    if (t.kind === 'mtlog' || t.kind === 'mtinbox') {
      N().go('logs');
      const M = N().MOD.logs;
      return t.kind === 'mtlog' && M && M.openRow(t.id);
    }
    const g = goOf(t.kind, t.id);
    if (g.kind === 'tab') return N().go(g.id);
    if (window.NT_FAV) NT_FAV.go(g);
  }
  function paintBell() {
    const b = $('#ntBell');
    if (!b) return;
    b.classList.toggle('on', unread > 0);
    const c = $('#ntBell i');
    if (c) c.textContent = unread || '';
  }
  function bellHtml() {
    return `<button type="button" id="ntBell" class="bell ${unread ? 'on' : ''}" data-bell title="알림">🔔<i>${unread || ''}</i></button>`;
  }
  function panel() {
    open = !open;
    let p = $('#ntNoticePanel');
    if (p) p.remove();
    if (!open) return;
    unread = 0;
    document.title = baseTitle;
    paintBell();
    p = document.createElement('div');
    p.id = 'ntNoticePanel';
    p.innerHTML = `<div class="nph"><b>알림</b><span class="sp"></span>${'Notification' in window && Notification.permission === 'default' ? '<button type="button" class="btn xs ghost" data-np="perm">브라우저 알림 켜기</button>' : ''}<button type="button" class="btn xs ghost" data-np="x">닫기</button></div>${
      L.length
        ? L.slice(0, 30)
            .map(
              (t, i) =>
                `<button type="button" class="npi" data-np="go" data-i="${i}"><small>${t.away ? new Date(t.at).toLocaleDateString('ko-KR', { month: 'numeric', day: 'numeric' }) + ' ' : ''}${new Date(t.at).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })} · ${t.away ? '비운 사이' : t.ev === 'del' ? '지움' : t.ev === 'new' ? '새로' : '고침'}</small><span>${esc(KL[t.kind] || t.kind)} 「${esc(t.name)}」</span></button>`
            )
            .join('')
        : '<div class="small dim" style="padding:10px">보고 있는 동안 다른 사람이 올리거나 고친 것이 여기 쌓여요.</div>'
    }`;
    document.body.appendChild(p);
    p.addEventListener('click', e => {
      const b = e.target.closest('[data-np]');
      if (!b) return;
      const k = b.dataset.np;
      if (k === 'x') {
        open = false;
        p.remove();
      } else if (k === 'perm') {
        try {
          Notification.requestPermission().then(() => {
            open = false;
            p.remove();
            panel();
          });
        } catch (x) {}
      } else if (k === 'go') {
        const t = L[+b.dataset.i];
        open = false;
        p.remove();
        if (t && t.ev !== 'del') go(t);
      }
    });
  }
  document.addEventListener('click', e => {
    if (e.target.closest('[data-bell]')) return panel();
    if (open && !e.target.closest('#ntNoticePanel')) {
      open = false;
      const p = $('#ntNoticePanel');
      if (p) p.remove();
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && open) {
      open = false;
      const p = $('#ntNoticePanel');
      if (p) p.remove();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !open) {
      /* 돌아오면 제목만 원래대로, 수는 종에 남긴다 */ document.title = unread ? `(${unread}) ${baseTitle}` : baseTitle;
    }
  });
  /* 12-09 망령 「할거 하되 사용량 문제도 고려해둬」(전체 검토 1): 자리를 비운 사이 바뀐 것 — 들어올 때 이미 받은 문서의 고친 시각(updated_at)을
    이 브라우저가 마지막으로 본 시각(nt_seen_<캠페인>)과 견줘 🔔 목록에 조용히 넣는다. DB 를 더 부르지 않는다(받아 둔 것만 본다) · 처음 온 브라우저는 표시 없이 시각만 적는다 */
  const AWAY_KINDS = ['ents', 'spots', 'maps', 'pc', 'npc', 'plan', 'logs', 'tl', 'dgs'];
  const AWAY_MAX = 30;
  const seenKey = () => 'nt_seen_' + N().ST.camp;
  function seenMark() {
    if (!N().ST.camp) return;
    try {
      localStorage.setItem(seenKey(), new Date().toISOString());
    } catch (e) {}
  }
  function away() {
    let seen = '';
    try {
      seen = localStorage.getItem(seenKey()) || '';
    } catch (e) {}
    seenMark();
    if (!seen) return;
    const hit = [];
    for (const kind of AWAY_KINDS)
      for (const d of N().list(kind)) if (d._at && d._at > seen && !(kind === 'logs' && String(d.id).startsWith('mt_'))) hit.push({ kind, d });
    hit.sort((a, b) => (a.d._at < b.d._at ? 1 : -1));
    for (const { kind, d } of hit.slice(0, AWAY_MAX).reverse())
      L.unshift({ kind, id: d.id, ev: 'edit', at: +new Date(d._at), name: nameOf(kind, d.id, d) || '', who: d._by || '', away: 1 });
    while (L.length > 50) L.pop();
    unread += Math.min(hit.length, AWAY_MAX);
    paintBell();
    if (hit.length) toastN(`자리를 비운 사이 바뀐 것이 ${hit.length}개 있어요 — 🔔 에서 봐요`, { ev: 'del' });
  }
  document.addEventListener('visibilitychange', () => document.hidden && seenMark());
  window.addEventListener('pagehide', seenMark);
  window.NT_NOTICE = { push, bellHtml, list: L, away };
})();
