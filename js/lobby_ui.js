/* ---------- 첫 화면(로비) — 01-02 망령 「이제 방도 꽤 많아졌겠다 이 UI 도 좀 개선하자고」 ----------
   맨 위는 마지막으로 연 방(이어서 하기), 그 아래가 방 목록(룰 거르기 · 찾기 · 고정 · 치워 두기).
   고정 · 치워 둔 방 · 마지막으로 연 방은 이 브라우저에만 남는다(localStorage nt_lobby) — 방 자체는 건드리지 않는다.
   방 그림: 프로필 이미지(캠페인 설정 cover · js/lobby_pic.js) → 공개된 첫 지도 → PC 얼굴 → 룰 문양(img/lobby/<룰>.svg). GM만 지도 · 시트는 쓰지 않는다.
   01-02 망령 「참여 PC들도 프로필에 나오게」: 공개된 PC 시트의 얼굴(PC 다음에 객원 · PVP 분류는 빼고). */
window.NT_LOBBY = (() => {
  const N = () => window.NT;
  const KEEP = 'nt_lobby';
  const SEARCH_FROM = 6;
  const FACES = { card: 5, hero: 6, art: 4 };
  const U = { sys: 'all', q: '', maps: {}, pcs: {}, making: false };

  /* ----- 이 브라우저에 남기는 것 ----- */
  function kept() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(KEEP)) || {};
    } catch (e) {}
    const ids = v => (Array.isArray(v) ? v : []);
    return { pin: ids(saved.pin), away: ids(saved.away), last: saved.last || '' };
  }
  function keep(change) {
    try {
      localStorage.setItem(KEEP, JSON.stringify({ ...kept(), ...change }));
    } catch (e) {}
  }
  const opened = id => keep({ last: id });
  function toggle(kind, id) {
    const ids = kept()[kind];
    keep({ [kind]: ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id] });
  }

  /* ----- 방 하나 ----- */
  const dataOf = c => c.data || {};
  const sysKey = c => dataOf(c).sys || '';
  const sysName = key => (N().SYSTEMS.find(x => x[0] === key) || ['', key])[1];
  const when = c => c.updated_at || c.created_at || '';
  function dayText(iso) {
    const d = new Date(iso);
    if (!iso || isNaN(d)) return '';
    const now = new Date();
    const midnight = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const days = Math.round((midnight(now) - midnight(d)) / 86400000);
    if (days <= 0) return '오늘';
    if (days === 1) return '어제';
    if (days < 7) return `${days}일 전`;
    const md = `${d.getMonth() + 1}월 ${d.getDate()}일`;
    return days < 180 ? md : `${d.getFullYear()}년 ${md}`;
  }
  function roleTag(c) {
    const tag = window.NT_ACCT ? NT_ACCT.campTag(c.id) : '';
    if (tag) return tag;
    try {
      return localStorage.getItem('nt_sec_' + c.id) ? '<span class="tag ok">비밀구 있음</span>' : '';
    } catch (e) {
      return '';
    }
  }
  const pcsOf = c => U.pcs[c.id] || [];
  const mapOrCover = c => dataOf(c).cover || U.maps[c.id];
  const picButton = c =>
    NT_LOBBYPIC.canEdit(c.id)
      ? `<button type="button" class="lb-picbtn" data-lbpic="${N().esc(c.id)}" title="방 프로필 이미지 넣기 · 바꾸기">그림</button>`
      : '';
  const portraitsOf = c => pcsOf(c).filter(p => p.img);
  const usesFaces = c => !mapOrCover(c) && portraitsOf(c).length > 0;
  const bgImg = (url, y) => `style="background-image:url('${N().cssu(url)}')${y == null ? '' : `;background-position:50% ${y}%`}"`;
  function faceHtml(p) {
    const name = N().esc(p.name || '이름 없음');
    const pic = p.img ? `<i ${bgImg(p.img)}></i>` : `<i class="none">${N().esc([...(p.name || '?')][0])}</i>`;
    return `<span class="lb-pc" title="${name}">${pic}<em>${name}</em></span>`;
  }
  function facesHtml(c, max) {
    const pcs = pcsOf(c);
    if (!pcs.length) return '';
    const more = pcs.length > max ? `<span class="lb-more">+${pcs.length - max}</span>` : '';
    return `<span class="lb-faces">${pcs.slice(0, max).map(faceHtml).join('')}${more}</span>`;
  }
  function artHtml(c) {
    const img = mapOrCover(c);
    if (img) return `<span class="lb-art" ${bgImg(img, dataOf(c).cover ? NT_LOBBYPIC.yOf(dataOf(c)) : null)}></span>`;
    if (usesFaces(c)) return `<span class="lb-art faces">${portraitsOf(c).slice(0, FACES.art).map(faceHtml).join('')}</span>`;
    return `<span class="lb-art none"><i data-sys="${N().esc(sysKey(c) || 'mkm')}"></i></span>`;
  }
  function textHtml(c, maxFaces) {
    const { esc } = N();
    const sub = dataOf(c).sub;
    const count = pcsOf(c).length ? `<span>참여 ${pcsOf(c).length}명</span>` : '';
    return `<span class="lb-sys">${esc(sysName(sysKey(c)))}</span><b class="lb-name">${esc(c.name || '이름 없음')}</b>${sub ? `<span class="lb-sub">${esc(sub)}</span>` : ''}${facesHtml(c, maxFaces)}<span class="lb-meta">${roleTag(c)}<span>${dayText(when(c))}</span>${count}</span>`;
  }
  const linkHtml = (c, cls, body) => `<a class="${cls}" href="#c=${encodeURIComponent(c.id)}" data-c="${N().esc(c.id)}">${body}</a>`;
  function cardHtml(c, saved) {
    const id = N().esc(c.id);
    const pinned = saved.pin.includes(c.id);
    const away = saved.away.includes(c.id);
    const pin = `<button type="button" class="lb-pin" data-lbpin="${id}" aria-pressed="${pinned}" title="${pinned ? '고정 풀기' : '맨 앞에 고정'}">${pinned ? '★' : '☆'}</button>`;
    const put = `<button type="button" data-lbaway="${id}" title="${away ? '목록으로 되돌리기' : '목록 아래로 치워 두기 (방은 그대로 있어요)'}">${away ? '되돌리기' : '치우기'}</button>`;
    return `<article class="lb-card${pinned ? ' pinned' : ''}${usesFaces(c) ? ' by-faces' : ''}">${linkHtml(c, 'lb-link', `${artHtml(c)}<span class="lb-text">${textHtml(c, FACES.card)}</span>`)}<div class="lb-acts">${away ? '' : pin}${put}</div>${picButton(c)}</article>`;
  }

  /* ----- 목록 ----- */
  function sorted(camps, saved) {
    const pinned = c => (saved.pin.includes(c.id) ? 1 : 0);
    return [...camps].sort((a, b) => pinned(b) - pinned(a) || when(b).localeCompare(when(a)));
  }
  function matches(c) {
    if (U.sys !== 'all' && sysKey(c) !== U.sys) return false;
    const q = U.q.trim().toLowerCase();
    return (
      !q ||
      `${c.name || ''} ${dataOf(c).sub || ''} ${sysName(sysKey(c))} ${pcsOf(c)
        .map(p => p.name)
        .join(' ')}`
        .toLowerCase()
        .includes(q)
    );
  }
  /* 이어서 할 방: 마지막으로 연 방, 없으면 가장 최근에 바뀐 방 */
  const resumeOf = (shown, saved) => shown.find(c => c.id === saved.last) || [...shown].sort((a, b) => when(b).localeCompare(when(a)))[0];
  function resumeHtml(c) {
    const cls = usesFaces(c) ? 'lb-hero by-faces' : 'lb-hero';
    return `<div class="lb-herobox">${linkHtml(c, cls, `<span class="lb-text"><span class="lb-kick">이어서 하기</span>${textHtml(c, FACES.hero)}</span>${artHtml(c)}`)}${picButton(c)}</div>`;
  }
  function listHtml(camps) {
    if (!camps.length) return '<div class="empty">아직 캠페인이 없어요. 위의 「새 캠페인」으로 만들어요.</div>';
    const saved = kept();
    const isAway = c => saved.away.includes(c.id);
    const shown = sorted(camps, saved).filter(c => !isAway(c));
    const away = sorted(camps, saved).filter(c => isAway(c) && matches(c));
    const narrowed = U.sys !== 'all' || !!U.q.trim();
    const hero = !narrowed && shown.length > 1 ? resumeOf(shown, saved) : null;
    const rest = shown.filter(c => c !== hero && matches(c));
    const grid = list => `<div class="lb-grid">${list.map(c => cardHtml(c, saved)).join('')}</div>`;
    const none = narrowed && !rest.length && !away.length ? '<div class="empty">맞는 방이 없어요.</div>' : '';
    const box = away.length
      ? `<details class="lb-away"${narrowed || U.awayOpen ? ' open' : ''}><summary>치워 둔 방 <b>${away.length}</b></summary>${grid(away)}</details>`
      : '';
    return `${hero ? resumeHtml(hero) : ''}${rest.length ? grid(rest) : none}${box}`;
  }
  function filterHtml(camps) {
    const keys = N()
      .SYSTEMS.map(x => x[0])
      .filter(key => camps.some(c => sysKey(c) === key));
    if (keys.length < 2) return '';
    const chip = (key, label, n) =>
      `<button type="button" data-lbsys="${key}" aria-pressed="${U.sys === key}" class="${U.sys === key ? 'on' : ''}">${N().esc(label)} <i>${n}</i></button>`;
    return chip('all', '전체', camps.length) + keys.map(key => chip(key, sysName(key), camps.filter(c => sysKey(c) === key).length)).join('');
  }

  /* ----- 새 캠페인. 12-29 보안: 공유 DB 에서는 로그인한 계정만 만든다(서버 nt_camp_new) — 비밀구로 만드는 칸은 이 브라우저에만 저장할 때(local)만 ----- */
  function newCampBox(acct) {
    const sys = `<select id="ncSys" title="룰 시스템 — 설정 탭에서 바꿀 수 있어요">${N()
      .SYSTEMS.map(([k, l]) => `<option value="${k}">${l}</option>`)
      .join('')}</select>`;
    const name = '<input type="text" id="ncName" placeholder="캠페인 이름 (예: 무진)">';
    const make = `${sys}<button class="btn pri" id="ncGo">만들기</button>`;
    const note = '만든 계정이 그 캠페인의 GM 이 돼요. 플레이어 권한은 「접속자 · 권한」에서 줘요.';
    if (acct) return `<div class="row">${name}${make}</div><p class="small dim">${note}</p>`;
    if (N().DBS().mode !== 'local') return `<p class="small dim">로그인하면 만들 수 있어요. ${note}</p>`;
    return `<div class="row">${name}<input type="text" id="ncSec" placeholder="GM 비밀구 (6자 이상 · 잊으면 복구 불가)">${make}</div><p class="small dim">비밀구는 이 브라우저에 저장돼요.</p>`;
  }
  /* 「만들기」 — 로그인했으면 계정으로, 아니면(local) 비밀구로 만들고 바로 연다 */
  async function makeCamp(app, acct) {
    const { $, DBS, toast } = N();
    const name = $('#ncName', app).value.trim();
    if (!name) return toast('이름을 적어 줘');
    const secret = acct ? '' : $('#ncSec', app).value.trim();
    if (!acct && secret.length < 6) return toast('비밀구는 6자 이상');
    try {
      const id = acct ? await DBS().acct.campNew(NT_ACCT.tok(), name) : await DBS().create(name, secret);
      N().newSysKeep(id, $('#ncSys', app).value);
      toast('캠페인을 만들었다');
      U.making = false;
      if (acct) {
        await NT_ACCT.me(true);
        N().ST.camps = [];
      } else {
        try {
          localStorage.setItem('nt_sec_' + id, secret);
        } catch (e) {}
      }
      N().open(id);
    } catch (err) {
      toast('만들기 실패: ' + err.message);
    }
  }

  /* ----- 그리기 ----- */
  function shellHtml(acct) {
    const { esc, VT, vtGet, DBS } = N();
    const conf = window.NT_CONFIG || {};
    const themes = VT.map(([k, l]) => `<button type="button" data-vt="${k}" class="${k === vtGet() ? 'on' : ''}">${l}</button>`).join('');
    return `<div class="lobby"><header class="lhead"><div><small>MANGKETMON</small><h1>망켓몬 세션 노트</h1></div><span class="vtsw">${themes}</span></header>
   ${window.NT_ACCT ? NT_ACCT.lobbyBar() : ''}
   <div class="lb-tools"><div class="lb-chips" id="lbChips" role="group" aria-label="룰로 거르기"></div><input type="search" id="lbFind" placeholder="방 · PC 이름 찾기" aria-label="방이나 PC 이름으로 찾기" value="${esc(U.q)}" hidden><button type="button" class="btn sm ghost" id="lbNew" aria-expanded="${U.making}" aria-controls="lbMake">＋ 새 캠페인</button></div>
   <section class="newcamp" id="lbMake"${U.making ? '' : ' hidden'}><h3>새 캠페인</h3>${newCampBox(acct)}</section>
   <div id="campList"><div class="dim">불러오는 중…</div></div>
   ${DBS().mode === 'local' ? '<p class="small dim">⚠ 공유 DB 설정이 없어 이 브라우저에만 저장돼요 (js/config.js).</p>' : ''}
   <p class="small dim foot"><a href="${esc(conf.oremasUrl || '#')}" target="_blank" rel="noopener">웹툴</a> · <a href="${esc(conf.makerUrl || '#')}" target="_blank" rel="noopener">제작기</a></p></div>`;
  }
  function drawList(app) {
    const { $, ST } = N();
    const box = $('#campList', app);
    if (!box) return;
    $('#lbChips', app).innerHTML = filterHtml(ST.camps);
    $('#lbFind', app).hidden = ST.camps.length < SEARCH_FROM;
    box.innerHTML = listHtml(ST.camps);
  }
  const byOrder = (a, b) => (a.order || 0) - (b.order || 0);
  function keepMaps(rows) {
    U.maps = {};
    rows.sort(byOrder).forEach(r => (U.maps[r.camp] = U.maps[r.camp] || r.img));
  }
  function keepPcs(rows) {
    const rank = p => ['pc', 'guest'].indexOf(NT_CLS.of('pc', p));
    U.pcs = {};
    rows
      .filter(p => rank(p) >= 0)
      .sort((a, b) => !a.img - !b.img || rank(a) - rank(b) || byOrder(a, b))
      .forEach(p => (U.pcs[p.camp] = U.pcs[p.camp] || []).push(p));
  }
  /* 지도 그림과 PC 얼굴은 목록을 먼저 보여 준 뒤 채운다 — 한쪽을 못 읽어도 다른 쪽은 보인다 */
  async function loadPics(app) {
    const [maps, pcs] = await Promise.allSettled([N().DBS().campMaps(), N().DBS().campPcs()]);
    if (maps.value) keepMaps(maps.value);
    if (pcs.value) keepPcs(pcs.value);
    drawList(app);
  }
  function onClick(app, e) {
    const hit = name => e.target.closest(`[data-${name}]`);
    const theme = e.target.closest('button[data-vt]');
    if (theme) return N().vtSet(theme.dataset.vt);
    if (hit('lbpic')) {
      const c = N().ST.camps.find(x => x.id === hit('lbpic').dataset.lbpic);
      return NT_LOBBYPIC.open(c, () => drawList(app));
    }
    if (hit('lbsys')) U.sys = hit('lbsys').dataset.lbsys;
    else if (hit('lbpin')) toggle('pin', hit('lbpin').dataset.lbpin);
    else if (hit('lbaway')) toggle('away', hit('lbaway').dataset.lbaway);
    else {
      const link = hit('c');
      /* 새 탭으로 열기(가운데 단추 · Ctrl)는 브라우저에 맡긴다 */
      if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      return N().open(link.dataset.c);
    }
    drawList(app);
  }
  function bind(app, acct) {
    const { $ } = N();
    app.onclick = e => onClick(app, e);
    if (window.NT_ACCT) NT_ACCT.bindBar(app);
    $('#lbFind', app).oninput = e => {
      U.q = e.target.value;
      drawList(app);
    };
    $('#lbNew', app).onclick = e => {
      U.making = !U.making;
      $('#lbMake', app).hidden = !U.making;
      e.currentTarget.setAttribute('aria-expanded', U.making);
      if (U.making && $('#ncName', app)) $('#ncName', app).focus();
    };
    if ($('#ncGo', app)) $('#ncGo', app).onclick = () => makeCamp(app, acct);
    /* toggle 은 거품이 없어 잡는 차례에 듣는다 */
    $('#campList', app).addEventListener('toggle', e => (U.awayOpen = e.target.open), true);
  }
  async function render(app) {
    const { $, DBS, ST, esc } = N();
    if (window.NT_ACCT) await NT_ACCT.me();
    const acct = window.NT_ACCT && NT_ACCT.tok() && DBS().acct;
    app.innerHTML = shellHtml(acct);
    bind(app, acct);
    try {
      ST.camps = await DBS().camps();
    } catch (e) {
      const box = $('#campList', app);
      if (box)
        box.innerHTML = `<div class="empty">캠페인 목록을 못 읽었어요: ${esc(e.message)}<br><span class="small dim">Supabase 에 supabase/schema.sql 을 아직 안 넣었다면 먼저 넣어 주세요.</span></div>`;
      return;
    }
    drawList(app);
    loadPics(app);
  }

  return { render, opened };
})();
