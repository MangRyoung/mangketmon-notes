/* ---------- 시노비가미 장면표 (12-01 망령 「장면표는 GM이 설정해서 제작할 수 있도록 · 각 장면마다 배경 넣고, BGM이나 전환할 때 출력 메세지 ·
   세션 노트에서 설정해두면 연동해둔 웹툴에 등록 · 지도랑 다를바도 없어」) ----------
   캠페인 문서 kind 'sgscene' (GM 만 쓰고 읽는다) — 표 하나가 문서 하나: {name, rows:[{no, n, bg, bgm, bgmTitle, msg}]}
     no  = 2D6 눈(2~12) 또는 빈칸(굴림에 안 걸리고 골라서만 쓰는 줄)   n = 장면 이름   bg = 배경 그림 주소
     bgm = BGM 주소(유튜브 · 소리 파일)   bgmTitle = 곡 이름   msg = 장면으로 넘어갈 때 채팅에 나갈 글
   이어 둔 웹툴 시노비 방(js/sg_room/10_main.js)이 이 문서를 읽어 장면을 시작할 때 고르거나 2D6 으로 굴린다. */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, esc, cssu } = window.NT;
  const KIND = 'sgscene';
  const U = { sel: '', draft: {} };
  let ROOT = null;
  const EYES = ['', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
  const blankRow = no => ({ no: no || '', n: '', bg: '', bgm: '', bgmTitle: '', msg: '' });
  const tables = () => N().list(KIND);
  const stored = id => N().data(KIND, id) || { name: '', rows: [] };
  const sheetOf = id => U.draft[id] || stored(id);
  function draftOf(id) {
    if (!U.draft[id]) U.draft[id] = N().clone(stored(id));
    return U.draft[id];
  }
  async function create() {
    const name = await N().promptBox('새 장면표 이름', '', '예: 도시 장면표');
    if (name == null || !name.trim()) return;
    const id = N().uid('sc');
    await N().put(KIND, id, { name: name.trim(), rows: EYES.slice(1).map(blankRow) }, 'gm');
    U.sel = id;
    N().render();
  }
  async function save(id) {
    if (!U.draft[id]) return;
    if (!(await N().put(KIND, id, U.draft[id], 'gm'))) return;
    delete U.draft[id];
    N().toast('저장했어요 — 이어 둔 웹툴 방에서 바로 쓸 수 있어요');
    N().render();
  }
  async function remove(id) {
    if (!(await N().confirmBox(`「${sheetOf(id).name || '(이름 없음)'}」 장면표를 지울까요?`, '지우기'))) return;
    delete U.draft[id];
    await N().del(KIND, id);
    U.sel = '';
    N().render();
  }

  /* ----- 그리기 ----- */
  const field = (label, html, cls) => `<label class="sgf ${cls || ''}"><span>${label}</span>${html}</label>`;
  function rowHtml(row, i) {
    const eye = `<select data-rf="${i}|no">${EYES.map(e => `<option value="${e}" ${e === String(row.no || '') ? 'selected' : ''}>${e || '—'}</option>`).join('')}</select>`;
    const art = `<div class="sgscbg updz" data-bg="${i}" data-cut="배경" style="${row.bg ? `background-image:url('${cssu(row.bg)}')` : ''}">${row.bg ? '' : '<b>＋ 배경 그림</b>'}</div>`;
    const clear = row.bg ? `<button type="button" class="btn xs ghost" data-bgx="${i}">배경 빼기</button>` : '';
    return `<div class="sgrow sgscrow" data-scrow="${i}">${art}<div class="sgscbody"><div class="sgform sgscform">${field('2D6 눈', eye)}${field(
      '장면 이름',
      `<input type="text" data-rf="${i}|n" value="${esc(row.n || '')}" placeholder="예: 비 내리는 뒷골목">`,
      'w2'
    )}${field('BGM 주소 <i>유튜브 · 소리 파일</i>', `<input type="text" data-rf="${i}|bgm" value="${esc(row.bgm || '')}" placeholder="https://…">`, 'w2')}${field(
      '곡 이름',
      `<input type="text" data-rf="${i}|bgmTitle" value="${esc(row.bgmTitle || '')}">`
    )}${field(
      '전환 메시지 <i>장면으로 넘어갈 때 채팅에 나가요</i>',
      `<textarea data-rf="${i}|msg" rows="2" placeholder="예: 빗소리가 간판의 네온을 두드린다.">${esc(row.msg || '')}</textarea>`,
      'full'
    )}</div><div class="row" style="gap:6px;justify-content:flex-end;margin-top:6px">${clear}<button type="button" class="btn xs ghost" data-rowx="${i}">줄 지우기</button></div></div></div>`;
  }
  function tableHtml(id) {
    const t = sheetOf(id);
    const dirty = !!U.draft[id];
    const taken = (t.rows || []).map(r => String(r.no || '')).filter(Boolean);
    const twice = [...new Set(taken.filter((e, i) => taken.indexOf(e) !== i))];
    const warn = twice.length ? `<span class="sgcond no">⚠ 같은 눈이 두 번 — ${twice.join(' · ')}</span>` : '';
    return `<div class="sgbar ${dirty ? 'dirty' : ''}"><b class="small sgbarnote">장면마다 배경 · BGM · 전환 메시지를 정해요</b><span class="sp"></span><button type="button" class="btn xs ghost" data-tablex>지우기</button><button type="button" class="btn xs pri" data-save ${dirty ? '' : 'disabled'}>저장</button></div>
    <div class="sgform" style="border-top:0;margin-top:0;padding-top:0">${field('장면표 이름', `<input type="text" class="sgbig" data-tf="name" value="${esc(t.name || '')}">`, 'full')}</div>
    <div class="sgsec"><b>장면</b><span class="small dim">${(t.rows || []).length}줄 · 눈이 빈 줄은 굴림에 안 걸리고 골라서만 써요</span>${warn}<span class="sp"></span><button type="button" class="btn xs" data-rowadd>＋ 줄</button></div>
    ${(t.rows || []).map(rowHtml).join('') || '<div class="sgnone">아직 없어요</div>'}`;
  }
  function paint() {
    const pane = $('.sgsheet', ROOT);
    if (!pane) return;
    const top = pane.scrollTop;
    pane.innerHTML = U.sel && N().doc(KIND, U.sel) ? tableHtml(U.sel) : '<div class="empty">왼쪽에서 장면표를 골라요.</div>';
    pane.scrollTop = top;
    pane.querySelectorAll('[data-bg].updz').forEach(zone =>
      N().bindDrop(zone, async files => {
        try {
          draftOf(U.sel).rows[+zone.dataset.bg].bg = await N().upload(files[0], 'photo', 'sgscene');
          paint();
        } catch (e) {
          N().toast('올리기 실패: ' + e.message);
        }
      })
    );
    paintSongs(pane);
  }
  /* 12-25 망령 「4판 제작기, 세션 노트에 업로더에 있는 기능들 이식하자」: 드롭박스 업로더가 보내 둔 곡(받은 곡)을 BGM 칸에 — 고르면 주소와 곡 이름이 채워진다 */
  async function paintSongs(pane) {
    const list = window.NT_PICIN ? await window.NT_PICIN.songs() : [];
    if (!list.length || !pane.isConnected) return;
    pane.querySelectorAll('[data-scrow]').forEach(rowEl => {
      const pick = document.createElement('select');
      pick.className = 'sgsong';
      pick.title = '드롭박스 업로더에서 「웹툴로」 보낸 곡';
      pick.append(new Option(`받은 곡 ${list.length} — 골라 넣기`, ''), ...list.map((x, k) => new Option(x.title, String(k))));
      pick.onchange = () => {
        const song = list[+pick.value];
        if (!song) return;
        Object.assign(draftOf(U.sel).rows[+rowEl.dataset.scrow], { bgm: song.url, bgmTitle: song.title });
        paint();
      };
      rowEl.querySelector('[data-rf$="|bgm"]').after(pick);
    });
  }
  function render(el) {
    if (!N().gm()) {
      el.innerHTML = '<div class="empty">장면표는 GM 만 볼 수 있어요.</div>';
      return;
    }
    const L = tables();
    if (!U.sel || !L.some(t => t.id === U.sel)) U.sel = L[0] ? L[0].id : '';
    el.innerHTML = `<div class="row" style="margin-bottom:8px"><span class="small dim">${L.length}개 — 저장하면 이어 둔 웹툴 시노비 방의 「장면표」에 나와요</span><span class="sp"></span><button type="button" class="btn sm pri" data-new>＋ 장면표</button></div>
    <div class="sgwrap" data-keep><div class="sglist">${
      L.map(
        t =>
          `<button type="button" class="sgcard ${t.id === U.sel ? 'on' : ''}" data-open="${esc(t.id)}"><span><b>${esc(t.name || '(이름 없음)')}</b><small class="dim">${(t.rows || []).length}줄</small></span></button>`
      ).join('') || '<div class="empty">「＋ 장면표」로 만들어요.</div>'
    }</div><div class="sgsheet"></div></div>`;
    ROOT = el;
    el.onclick = onClick;
    el.oninput = onInput;
    paint();
  }

  /* ----- 누르기 · 적기 ----- */
  function onClick(e) {
    const b = e.target.closest('button');
    if (!b) return;
    const D = b.dataset;
    if (D.new != null) return create();
    if (D.open) {
      U.sel = D.open;
      return N().render();
    }
    if (D.save != null) return save(U.sel);
    if (D.tablex != null) return remove(U.sel);
    const t = draftOf(U.sel);
    if (D.rowadd != null) t.rows.push(blankRow());
    else if (D.rowx != null) t.rows.splice(+D.rowx, 1);
    else if (D.bgx != null) t.rows[+D.bgx].bg = '';
    else return;
    paint();
  }
  function onInput(e) {
    const D = e.target.dataset;
    if (D.tf) draftOf(U.sel)[D.tf] = e.target.value;
    else if (D.rf) {
      const [i, key] = D.rf.split('|');
      draftOf(U.sel).rows[+i][key] = e.target.value;
    } else return;
    const bar = $('.sgbar', ROOT);
    bar.classList.add('dirty');
    $('[data-save]', bar).disabled = false;
  }

  N().guardLeave(() => Object.keys(U.draft).length > 0);
  N().MOD.sgscene = { render };
})();
