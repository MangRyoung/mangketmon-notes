/* ---------- 4판 조우 창 (GM · 12-16 망령 「눌렀을 때 세션 노트 조우가 아니라 제작기로 바로 가버리네」) ----------
   지도 · 마을 · 화 · 조우 탭 어디서든 조우를 누르면([data-d4enc="<조우 id>"]) 노트 안에서 이 창이 열린다.
   판 그림(맵 + 토큰) · 몬스터 · 메모(기믹)를 읽는 자리이고, 고치기는 「판 고치기」(js/d4_enc.js edit → 제작기 창).
   메모 글의 꼴([제목] 줄 · 빈칸으로 시작하는 아랫줄 · [눈금] 줄)은 제작기 js/enc_memo.js 와 같다. */
'use strict';
(() => {
  const N = () => window.NT;
  const E = () => window.NT_D4E;
  const { $, esc, cssu } = window.NT;

  /* ----- 판 ----- */
  function boardHtml(d, img) {
    const ms = +d.ms || 1;
    const w = (d.w || 1000) * ms;
    const h = (d.h || 700) * ms;
    const cell = d.cell || 50;
    const pct = (v, of) => ((v / of) * 100).toFixed(2) + '%';
    const token = t => {
      const m = (d.mons || [])[t.m] || {};
      const size = (t.s || 1) * cell;
      const at = `left:${pct((d.ox || 0) + t.x * cell, w)};top:${pct((d.oy || 0) + t.y * cell, h)};width:${pct(size, w)};height:${pct(size, h)}`;
      return `<i style="${at}${m.img ? `;background-image:url('${cssu(m.img)}')` : ''}" title="${esc(m.n || '')}">${m.img ? '' : esc([...(m.n || '?')][0])}</i>`;
    };
    const grid = `background-size:${pct(cell, w - cell)} ${pct(cell, h - cell)}`;
    return `<div class="d4bd ${img ? '' : 'bare'}" style="aspect-ratio:${w}/${h};width:min(100%,calc(62vh * ${(w / h).toFixed(3)}));${img ? '' : grid}">${img ? `<img src="${esc(img)}" alt="조우 맵">` : ''}${(d.toks || []).map(token).join('')}</div>`;
  }

  /* ----- 메모 ----- */
  function parse(note) {
    const out = [];
    for (const raw of String(note || '').split('\n')) {
      const line = raw.trim();
      if (!line) continue;
      const head = /^\[([^\]]{1,40})\]\s*(.*)$/.exec(line);
      const last = out[out.length - 1];
      if (head) out.push({ h: head[1], t: head[2], sub: [] });
      else if (last && /^\s/.test(raw)) last.sub.push(line);
      else out.push({ h: '', t: line, sub: [] });
    }
    return out;
  }
  const subHtml = line => {
    const kv = /^([^:.。]{1,24}):\s*(.+)$/.exec(line);
    return kv ? `<li><b>${esc(kv[1])}</b> ${esc(kv[2])}</li>` : `<li>${esc(line)}</li>`;
  };
  function noteHtml(note) {
    const P = parse(note);
    if (!P.length) return '<p class="dim small">메모가 없어요.</p>';
    return P.map(x => {
      if (x.h === '눈금')
        return `<div class="d4nt gz"><b>눈금</b>${x.t
          .split('|')
          .map(g => `<span>${esc(g.trim())}</span>`)
          .join('')}</div>`;
      return `<div class="d4nt ${/^기믹/.test(x.h) ? 'gim' : ''}">${x.h ? `<b>${esc(x.h)}</b>` : ''}<p>${esc(x.t)}</p>${x.sub.length ? `<ul>${x.sub.map(subHtml).join('')}</ul>` : ''}</div>`;
    }).join('');
  }

  /* ----- 창 ----- */
  function headHtml(e) {
    return `<div class="mhead"><h2>${esc(e.n || '조우')}</h2><span class="sp"></span><button type="button" class="btn pri" data-e="edit">판 고치기</button><button type="button" class="btn ghost" data-e="menu" aria-label="조우 메뉴" title="이름 · 복사 · 옮기기 · 지우기">⋯</button><button class="btn ghost" data-x>닫기</button></div><div class="d4evs">${E().diffTag(e)}<span>${E().sumLine(e)}</span><label class="chk"><input type="checkbox" data-nodirty data-e="done" ${E().isDone(e.id) ? 'checked' : ''}> 끝냄</label>${E().atHtml(E().links()[e.id])}</div>`;
  }
  async function show(id) {
    const md = N().openModal('<p class="dim">조우를 불러오는 중이에요.</p>', 'd4ev');
    const DB = N().DBS();
    try {
      const [r, map] = await Promise.all([DB.makerGet('dnd4e_enc', id), DB.makerGet('dnd4e_encmap', id), E().M.at ? 0 : E().load()]);
      if (!md.isConnected) return;
      if (!r) throw new Error('제작기에서 지워진 조우예요.');
      const d = r.data;
      const e = { id, n: d.name, f: d.fold, plv: d.plv, pn: d.pn, sum: d.sum };
      md.innerHTML = `${headHtml(e)}${boardHtml(d, ((map || {}).data || {}).img)}<div class="d4evc"><section class="d4en flat"><h3>몬스터</h3>${E().foes(e)}</section><section><h3>메모</h3>${noteHtml(d.note)}</section></div>`;
    } catch (err) {
      md.innerHTML = `<div class="mhead"><h2>조우</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><p>${esc(err.message)}</p>`;
      return;
    }
    wire(md, id);
  }
  function wire(md, id) {
    $('[data-e=edit]', md).onclick = () => E().edit(id);
    $('[data-e=done]', md).onchange = ev => E().setDone(id, ev.target.checked);
    $('[data-e=menu]', md).onclick = ev => {
      const r = ev.currentTarget.getBoundingClientRect();
      N().ctxMenu(r.left - 60, r.bottom + 4, [
        {
          t: '이름 바꾸기',
          on: () =>
            E()
              .rename(id)
              .then(() => md.isConnected && show(id))
        },
        { t: '복사', on: () => E().copy(id) },
        { t: '폴더 옮기기', on: () => E().move(id) },
        '-',
        { t: '지우기', danger: true, on: () => E().remove(id) }
      ]);
    };
  }
  document.addEventListener('click', ev => {
    const b = ev.target.closest && ev.target.closest('[data-d4enc]');
    if (!b || !N().gm()) return;
    ev.preventDefault();
    show(b.dataset.d4enc);
  });
  window.NT_D4EV = { show };
})();
