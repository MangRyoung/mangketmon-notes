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
  const U = { q: '', folder: '', open: {} };
  const camp = () => (N().ST.campInfo || {}).data || {};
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
  const dateOf = r => (r.meta && r.meta.date) || ymd(r.created);
  /* 정리기 주소: 이 저장소의 logtool/ — 이 캠페인 범위(?camp=) · 캠페인 이름(cn) · 열 로그(view) */
  const LOGV = '20261206c'; /* 로그 정리기 판 (logtool/ 을 고치면 올린다 — 캐시 깨기) */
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
          edited: 1,
          meta: Object.assign({}, r.meta || {}, { ep: o.ep, date: o.date, players: o.players, tags: o.tags || [], summary: o.summary })
        });
      });
    return mt.concat(ownRows());
  }
  function render(el) {
    const G = N().gm();
    const d = camp();
    const fs = d.logFolders || [];
    if (!C.at && !C.loading) {
      load().then(() => N().render());
      el.innerHTML = `<div class="toolbar"><h2>로그 저장소</h2></div><div class="empty dim">보관소 목록을 읽는 중…</div>`;
      return;
    }
    if (C.loading && !C.at) {
      el.innerHTML = `<div class="toolbar"><h2>로그 저장소</h2></div><div class="empty dim">보관소 목록을 읽는 중…</div>`;
      return;
    }
    const L = mine()
      .filter(r => !U.folder || (r.folder || '') === U.folder)
      .filter(r => {
        const q = U.q.trim().toLowerCase();
        if (!q) return true;
        const m = r.meta || {};
        return [r.title, m.ep, m.players, m.summary, (m.tags || []).join(' ')].join(' ').toLowerCase().includes(q);
      });
    const sess = N()
      .list('plan')
      .filter(x => x.t === 'sess');
    const pin = d.logPin || {};
    const hide = new Set(d.logHide || []);
    const groups = [...new Set(L.map(r => r.folder || ''))];
    const loose = C.rows.some(r => !r.camp);
    el.innerHTML = `<div class="toolbar"><h2>로그 저장소</h2><span class="note">세션 로그 보관소 · 로그 정리기로 이 캠페인에 올린 것${C.err ? ` · <span style="color:var(--red2)">${esc(C.err)}</span>` : ''}</span>
    ${groups.length > 1 ? `<select id="lgF"><option value="">모든 폴더</option>${groups.map(g => `<option value="${esc(g)}" ${U.folder === g ? 'selected' : ''}>${esc(fname(g))}</option>`).join('')}</select>` : ''}
    <input type="search" id="lgQ" placeholder="제목 · 참가자 · 태그 · 요약 찾기" value="${esc(U.q)}" style="width:200px"><span class="sp"></span>
    ${G ? `<button class="btn sm pri" data-lg="new" title="보관소와 상관없이 여기서 직접 기록을 쓴다">＋ 기록</button>` : ''}${G && (d.logDel || []).length ? `<button class="btn sm ghost" data-lg="undel" title="목록에서 뺀 보관소 로그 되살리기">🗑 뺀 것 ${(d.logDel || []).length}</button>` : ''}${G && loose ? `<button class="btn sm ghost" data-lg="folders" title="캠페인이 정해지지 않은 옛 로그 중 이 캠페인 폴더 고르기 (정리기의 「캠페인 없는 로그 가져오기」로 옮기면 필요 없어요)">📁 옛 폴더 ${fs.length ? fs.length + '개' : '없음'}</button>` : ''}<button class="btn sm" data-lg="tool" title="이 캠페인의 로그 정리기 — 로그 넣기 · 정리 · 보관소 올리기">📝 로그 정리기</button><button class="btn xs ghost" data-lg="reload" title="보관소 다시 읽기">↻</button></div>
   ${
     !C.rows.length && !ownRows().length
       ? `<div class="empty">보관소에 로그가 없어요. 「📝 로그 정리기」에서 로그를 넣고 「이 브라우저에서 보관소에 올리기」를 켜면 여기에 나와요.</div>`
       : !L.length
         ? `<div class="empty">이 캠페인 보관소에는 아직 로그가 없어요.${G ? ' 「📝 로그 정리기」에서 로그를 넣거나, 정리기의 「캠페인 없는 로그 가져오기」로 예전 로그를 옮겨 와요.' : ''}</div>`
         : `<div class="loglist">${groups
             .map(
               g =>
                 `<section class="logsec"><h3>${esc(fname(g))}<small>${L.filter(r => (r.folder || '') === g).length}</small></h3>${L.filter(
                   r => (r.folder || '') === g
                 )
                   .map(r => {
                     const m = r.meta || {};
                     const sid = r.own ? r.sess : pin[r.id];
                     const s = sid && sess.find(x => x.id === sid);
                     const href = r.own ? r.url || '' : toolUrl(r.id);
                     const open = U.open[r.id];
                     return `<article class="logrow ${hide.has(r.id) ? 'hid' : ''}" data-id="${esc(r.id)}"><div class="lgl"><b class="ep">${esc(m.ep || '')}</b><span class="dt">${esc(dateOf(r))}</span></div>
      <div class="lgm"><div class="row" style="gap:6px;flex-wrap:wrap">${r.own ? `<a class="ttl" href="#" data-lg="read" data-id="${esc(r.id)}">${esc(r.title)}</a>${N().visBadge(r.vis || 'gm', 'logs', r.id)}${r.ofold ? `<span class="chip static">${esc(r.ofold)}</span>` : ''}` : `<a class="ttl" href="${esc(href)}" data-lg="open" data-id="${esc(r.id)}">${esc(r.title)}</a>${r.edited && G ? '<span class="visb" title="이 캠페인에서 고친 제목 · 요약 (원본은 그대로)">✏ 고침</span>' : ''}`}${s ? `<span class="chip static">📅 세션 ${esc(s.label || '')}</span>` : ''}${hide.has(r.id) ? '<span class="visb gm">🔒 목록에서 숨김</span>' : ''}</div>
       <div class="small dim">${r.own ? (r.body ? r.count + '줄' : '본문 없음') : r.count + '줄'}${m.players ? ' · ' + esc(m.players) : ''}${(m.tags || []).length ? ' · ' + m.tags.map(t => '#' + esc(t)).join(' ') : ''}</div>
       ${m.summary ? `<div class="sum ${open ? 'open' : ''}" data-lg="more" data-id="${esc(r.id)}">${esc(m.summary)}</div>` : ''}</div>
      <div class="lgr">${window.NT_FAV ? NT_FAV.btn('logs', r.id, r.title) : ''}${r.own ? `<button class="btn xs" data-lg="read" data-id="${esc(r.id)}">읽기</button>` : `<a class="btn xs" href="${esc(href)}" data-lg="open" data-id="${esc(r.id)}">열기</a>`}${G ? `<button class="btn xs ghost" data-lg="pin" data-id="${esc(r.id)}" title="일정의 세션에 잇기">${s ? '📅' : '세션'}</button>${r.own ? '' : `<button class="btn xs ghost" data-lg="hide" data-id="${esc(r.id)}" title="${hide.has(r.id) ? '목록에 다시 보이기' : 'PL 목록에서 숨기기'}">${hide.has(r.id) ? '👁' : '🔒'}</button>`}<button class="btn xs ghost" data-lg="edit" data-id="${esc(r.id)}" title="고치기">✏</button><button class="btn xs ghost danger" data-lg="del" data-id="${esc(r.id)}" title="${r.own ? '지우기' : '이 캠페인 목록에서 빼기 (원본은 보관소에)'}">🗑</button>` : ''}</div></article>`;
                   })
                   .join('')}</section>`
             )
             .join('')}</div>`
   }`;
    const qi = $('#lgQ', el);
    if (qi) qi.oncompositionend = () => qi.oninput({ isComposing: false });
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
    const fsel = $('#lgF', el);
    if (fsel)
      fsel.onchange = () => {
        U.folder = fsel.value;
        N().render();
      };
    if (!el._lgBound) {
      el._lgBound = 1;
      el.addEventListener('click', e => {
        if (N().ST.view !== 'logs') return;
        const b = e.target.closest('[data-lg]');
        if (b) {
          if (b.tagName === 'A' && (b.dataset.lg === 'read' || b.dataset.lg === 'open') && !e.ctrlKey && !e.metaKey && !e.shiftKey)
            e.preventDefault();
          else if (b.tagName === 'A' && b.dataset.lg === 'open') return;
          act(b.dataset.lg, b);
        }
      });
    }
  }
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
  function openTool(id) {
    closeTool();
    const nm = (N().ST.campInfo || {}).name || '';
    const ov = document.createElement('div');
    ov.id = 'lgTool';
    ov.innerHTML = `<div class="lgtbar"><button class="btn sm" data-lgt="x">← 로그 저장소로</button><b>📝 로그 정리기</b><span class="dim small">${esc(nm)}</span><span class="sp"></span><a class="btn sm ghost" href="${esc(toolUrl(id))}" target="_blank" rel="noopener" title="정리기만 새 창으로">새 창 ↗</a></div><iframe title="로그 정리기" src="${esc(toolUrl(id))}"></iframe>`;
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
    document.documentElement.classList.remove('lgtool-on');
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
    if (k === 'more') {
      U.open[id] = !U.open[id];
      N().render();
      return;
    }
    if (k === 'read') return read(id);
    if (k === 'open') return openTool(id);
    if (k === 'tool') return openTool('');
    if (!N().gm()) return;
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
      const r = C.rows.find(x => x.id === id);
      if (
        !(await N().confirmBox(
          `「${(ovOf(id) || {}).title || (r && r.title) || id}」 을(를) 이 캠페인 기록 목록에서 뺄까요?\n보관소 원본은 그대로 남아요 (정말 지우려면 「📝 로그 정리기」에서). 「🗑 뺀 것」에서 되살릴 수 있어요.`
        ))
      )
        return;
      const L = new Set(d.logDel || []);
      L.add(id);
      await saveCamp({ logDel: [...L], logPin: { [id]: null } });
      return;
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
    const md = N().openModal(
      `<div class="mhead"><h2>${!id ? '새 기록' : isMt ? '보관소 로그 고치기' : '기록 고치기'}</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   ${isMt ? '<p class="small dim" style="margin-top:0">이 캠페인에서 보이는 제목 · 요약만 바꿔요. 보관소의 원본 로그는 그대로예요.</p>' : ''}
   <div class="grid2"><label class="lbl" style="grid-column:1/-1">제목<input type="text" id="lgT" value="${esc(v('title'))}" placeholder="3세션 · 번역소"></label>
    <label class="lbl">회차<input type="text" id="lgE" value="${esc(v('ep'))}" placeholder="③"></label><label class="lbl">날짜<input type="text" id="lgD" value="${esc(v('date'))}" placeholder="2026.10.26"></label>
    <label class="lbl">참가자<input type="text" id="lgP" value="${esc(v('players'))}" placeholder="명운 · 소라"></label><label class="lbl">태그 <small class="dim">쉼표로</small><input type="text" id="lgG" value="${esc(tags.join(', '))}"></label>
    ${
      own
        ? `<label class="lbl">묶음 <small class="dim">비우면 그냥 「직접 쓴 기록」</small><input type="text" id="lgF2" list="lgFl" value="${esc(o.folder || '')}"><datalist id="lgFl">${folds.map(f => `<option value="${esc(f)}">`).join('')}</datalist></label>
    <label class="lbl">세션<select id="lgS"><option value="">— 없음 —</option>${sess.map(s => `<option value="${esc(s.id)}" ${o.sess === s.id ? 'selected' : ''}>${esc(s.label || '')} ${esc(s.date || '')} ${esc(s.what || '')}</option>`).join('')}</select></label>`
        : ''
    }
    <label class="lbl" style="grid-column:1/-1">요약<textarea id="lgM" rows="3">${esc(v('summary'))}</textarea></label>
    ${
      own
        ? `<label class="lbl" style="grid-column:1/-1">본문 <small class="dim">로그를 붙여 넣거나 정리한 글</small><textarea id="lgB" rows="10">${esc(o.body || '')}</textarea></label>
    <label class="lbl">링크 <small class="dim">다른 곳에 둔 로그 · 영상</small><input type="text" id="lgU" value="${esc(o.url || '')}" placeholder="https://"></label>
    <label class="lbl">공개${N().visSelect(id ? (N().doc('logs', id) || {}).vis : 'gm', 'lgV')}</label>`
        : ''
    }</div>
   <div class="mfoot">${isMt && N().doc('logs', 'mt_' + id) ? '<button class="btn ghost" id="lgReset" title="고친 것을 버리고 원본대로">원본대로</button>' : ''}<span class="sp"></span><button class="btn pri" id="lgOk">저장</button></div>`,
      'wide'
    );
    const val = s => {
      const e = md.querySelector(s);
      return e ? e.value.trim() : '';
    };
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
  N().MOD.logs = {
    render,
    load,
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
