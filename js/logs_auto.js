/* ---------- 로그 탭 「✨ 새 로그 정리」 (GM) ----------
   12-23 망령 「올려둔 새 로그 분류랑 제목 내용 채워놓고, 이거 매번 말하기 귀찮으니 버튼으로 요청 보낼거 한번에 하는거 넣어줘. 본편은 삽화도 넣고」:
   요약이 빈 로그를 골라 폴더 · 회차 · 제목 · 참가자 · 태그 · 요약을 채우고, 본편에는 삽화까지 그려 넣는다.
   AI 는 정리기를 숨은 창으로 열어 부른다(logtool/tidy-addon.html 의 MTL_TIDY) — 키는 정리기 「AI → 설정」에 넣어 둔 것.
   채운 글은 손질 문서(nt_docs logs/mt_<로그 id>)에만 적고 원본 제목은 그대로 둔다. 창을 닫아도 정리는 이어진다. */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, esc } = window.NT;
  const COUNT_K = 'nt_tidy_ill';
  const COUNTS = [0, 3, 4, 6, 8, 10];
  const MAIN_RE = /본편|정규/;
  /* rows: 로그 id → {r, need: 'read' | 'ill', on, st, msg} */
  const J = { rows: new Map(), busy: false, stop: false, frame: null, tool: null, note: '' };

  const logs = () => N().MOD.logs;
  const candidates = () => {
    const hide = new Set(((N().ST.campInfo || {}).data || {}).logHide || []);
    return logs()
      .rows()
      .filter(r => !r.own && !hide.has(r.id));
  };
  const summaryOf = r => String((r.meta && r.meta.summary) || '').trim();
  const fresh = () => candidates().filter(r => !summaryOf(r));
  const folderOf = (r, L) => (L.folders.find(f => f.id === L.at[r.id]) || {}).name || '';
  const isMain = (r, L) => ((r.meta && r.meta.tags) || []).some(t => MAIN_RE.test(t)) || MAIN_RE.test(folderOf(r, L));

  function button() {
    const n = fresh().length;
    const label = J.busy ? '✨ 정리하는 중…' : `✨ 새 로그 정리${n ? ` ${n}` : ''}`;
    return `<button class="btn sm${n || J.busy ? ' pri' : ''}" data-lg="tidy" title="요약이 빈 로그의 폴더 · 제목 · 참가자 · 태그 · 요약을 한 번에 채우고, 본편에는 삽화도 넣어요">${label}</button>`;
  }
  const illCount = () => {
    const v = parseInt(localStorage.getItem(COUNT_K) || '', 10);
    return COUNTS.includes(v) ? v : 8;
  };

  /* ---------- 할 일 모으기 ---------- */
  async function collect() {
    const L = logs().lay();
    J.rows.clear();
    for (const r of fresh()) J.rows.set(r.id, { r, need: 'read', on: true, st: '', msg: '' });
    const mains = candidates().filter(r => summaryOf(r) && isMain(r, L));
    if (!mains.length) return;
    const has = await N()
      .DBS()
      .mtlogIll(mains.map(r => r.id))
      .catch(() => null);
    if (has) for (const r of mains) if (!has.includes(r.id)) J.rows.set(r.id, { r, need: 'ill', on: false, st: '', msg: '' });
  }
  /* 글 AI 에 보여 줄 것: 폴더 · PC 이름 · 쓰는 태그 · 최근에 정리한 카드 몇 장 */
  function contextFor(r) {
    const L = logs().lay();
    const done = candidates().filter(x => x.id !== r.id && summaryOf(x));
    const cnt = new Map();
    for (const t of done.flatMap(x => x.meta.tags || [])) cnt.set(t, (cnt.get(t) || 0) + 1);
    const newest = rows => rows.sort((a, b) => b.created - a.created);
    const main = newest(done.filter(x => isMain(x, L))).slice(0, 3);
    const side = newest(done.filter(x => !isMain(x, L))).slice(0, 5);
    return {
      title: r.title,
      folders: L.folders.map(f => f.name),
      pcs: N()
        .list('pc')
        .map(x => x.name)
        .filter(Boolean),
      tags: [...cnt]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 30)
        .map(x => x[0]),
      samples: main.concat(side).map(x => ({
        main: isMain(x, L),
        folder: folderOf(x, L),
        ep: x.meta.ep || '',
        title: x.title,
        players: x.meta.players || '',
        tags: x.meta.tags || [],
        summary: summaryOf(x)
      }))
    };
  }

  /* ---------- 숨은 정리기 ---------- */
  function dropTool() {
    if (J.frame) J.frame.remove();
    J.frame = J.tool = null;
  }
  async function openToolHidden() {
    if (J.tool) return J.tool;
    const f = document.createElement('iframe');
    f.title = '로그 정리 도우미';
    f.style.cssText = 'position:fixed;left:-9999px;top:0;width:900px;height:600px;border:0;opacity:0;pointer-events:none';
    f.src = logs().toolUrl('');
    J.frame = f;
    await new Promise((res, rej) => {
      f.onload = res;
      setTimeout(() => rej(new Error('정리기가 열리지 않았어요')), 60000);
      document.body.appendChild(f);
    });
    const tool = f.contentWindow.MTL_TIDY;
    if (!tool) throw new Error('정리기를 준비하지 못했어요 — 새로 고친 뒤 다시 눌러 주세요');
    await tool.readySoon();
    J.tool = tool;
    return tool;
  }

  /* ---------- 하나씩 정리 ---------- */
  /* 이미 사람이 적어 둔 칸은 그대로 두고 빈 칸만 채운다 */
  async function saveRead(r, got) {
    const old = N().data('logs', 'mt_' + r.id) || {};
    const m = r.meta || {};
    const keep = (k, v) => old[k] || m[k] || v;
    const tags = old.tags && old.tags.length ? old.tags : m.tags && m.tags.length ? m.tags : got.tags;
    const doc = Object.assign({}, old, {
      title: old.title || got.title,
      ep: keep('ep', got.ep),
      date: keep('date', logs().dateOf(r)),
      players: keep('players', got.players.join(' · ')),
      tags,
      summary: got.summary,
      by: 'gm'
    });
    if ((await N().put('logs', 'mt_' + r.id, doc, 'pub')) === false) throw new Error('손질을 저장하지 못했어요');
    const L = logs().lay();
    const f = L.folders.find(x => x.name === got.folder);
    if (f && !L.at[r.id]) await logs().fileInto(r.id, f.id);
  }
  async function tidyOne(x, tool, count) {
    const say = t => mark(x, 'run', t);
    let main = x.need === 'ill';
    const done = [];
    if (x.need === 'read') {
      say('로그를 읽는 중');
      const got = await tool.read(x.r.id, contextFor(x.r));
      await saveRead(x.r, got);
      main = got.main;
      x.need = 'ill';
      x.r = Object.assign({}, x.r, { title: got.title });
      done.push(got.folder ? `${got.folder} · 제목과 요약을 채웠어요` : '제목과 요약을 채웠어요');
    }
    if (main && count && !J.stop) {
      if (!tool.state().art) done.push('삽화는 NovelAI 토큰이 없어 건너뛰었어요');
      else {
        const p = await tool.draw(x.r.id, count, say);
        done.push(`삽화 ${p.put}장${p.put < p.n ? ` (${p.n - p.put}장은 못 그렸어요${p.why ? ': ' + p.why : ''})` : p.why ? ` (${p.why})` : ''}`);
      }
    }
    mark(x, 'ok', done.join(' · '));
  }
  async function runAll() {
    const count = illCount();
    J.busy = true;
    J.stop = false;
    J.note = '';
    paint();
    N().render();
    try {
      const tool = await openToolHidden();
      const st = tool.state();
      if (st.locked || !st.text) return;
      tool.begin();
      for (const x of [...J.rows.values()].filter(y => y.on && y.st !== 'ok')) {
        if (J.stop) break;
        try {
          await tidyOne(x, tool, count);
        } catch (e) {
          mark(x, J.stop ? '' : 'err', J.stop ? '멈췄어요' : String(e.message || e));
        }
      }
    } catch (e) {
      J.note = String(e.message || e);
      dropTool();
    } finally {
      J.busy = false;
      await finish();
    }
  }
  async function finish() {
    const L = [...J.rows.values()];
    const ok = L.filter(x => x.st === 'ok').length;
    const bad = L.filter(x => x.st === 'err').length;
    if (ok || bad) {
      dropTool();
      N().toast(`로그 ${ok}개를 정리했어요${bad ? ` · ${bad}개는 못 했어요` : ''}`);
      await logs().load(true);
    }
    paint();
    N().render();
  }

  /* ---------- 화면 ---------- */
  const panel = () => $('.modal.lgauto');
  function mark(x, st, msg) {
    x.st = st;
    x.msg = msg;
    paint();
  }
  const ICON = { run: '<span class="lg-spin"></span>', ok: '✓', err: '!' };
  function rowHtml(x) {
    const what = x.need === 'read' || x.st === 'ok' ? '' : ' · 요약은 있고 삽화가 없어요';
    const lead = ICON[x.st]
      ? `<i class="lga-st ${x.st}">${ICON[x.st]}</i>`
      : `<input type="checkbox" data-id="${esc(x.r.id)}" ${x.on ? 'checked' : ''} ${J.busy ? 'disabled' : ''}>`;
    const fix = x.st === 'ok' ? `<button type="button" class="btn xs ghost" data-fix="${esc(x.r.id)}">고치기</button>` : '';
    return `<label class="lga-row">${lead}<span class="lga-tx"><b>${esc(x.r.title)}</b><small>${esc(x.msg || `${logs().dateOf(x.r)} · ${x.r.count}줄${what}`)}</small></span>${fix}</label>`;
  }
  function noteHtml() {
    const st = J.tool && J.tool.state();
    if (J.note) return `<p class="lga-note bad">${esc(J.note)}</p>`;
    if (!st) return '';
    if (st.locked)
      return '<form class="lga-lock"><span>기억해 둔 AI 키가 잠겨 있어요</span><input type="password" autocomplete="off" placeholder="잠금 암호"><button class="btn sm pri">풀고 시작</button></form>';
    if (!st.text)
      return '<p class="lga-note bad">글 AI 키가 없어요. 정리기의 「AI → 설정」에 키를 넣고 「기억하기」를 켜 주세요. <button type="button" class="btn xs" data-a="tool">정리기 열기</button></p>';
    return '';
  }
  function bodyHtml() {
    const all = [...J.rows.values()];
    if (!all.length) return '<div class="lg-empty">정리할 새 로그가 없어요.</div>';
    const n = illCount();
    const opts = COUNTS.map(c => `<option value="${c}" ${c === n ? 'selected' : ''}>${c ? c + '장' : '넣지 않음'}</option>`).join('');
    return `<p class="small dim">빈 칸만 채워요. 이미 적어 둔 제목 · 태그는 그대로 둬요.</p><div class="lga-list">${all.map(rowHtml).join('')}</div>
   <label class="lga-opt">본편 삽화 <select id="lgaN" ${J.busy ? 'disabled' : ''}>${opts}</select><small class="dim">그림체는 정리기 「AI → 삽화」에 정해 둔 것</small></label>${J.busy ? '' : noteHtml()}`;
  }
  function footHtml() {
    if (J.busy)
      return `<span class="dim small">창을 닫아도 이어서 해요. 이 탭은 열어 두세요.</span><span class="sp"></span><button class="btn" data-a="stop" ${J.stop ? 'disabled' : ''}>멈추기</button>`;
    const n = [...J.rows.values()].filter(x => x.on && x.st !== 'ok').length;
    return `<span class="sp"></span><button class="btn pri" data-a="go" ${n ? '' : 'disabled'}>${n ? `${n}개 정리하기` : '정리하기'}</button>`;
  }
  function paint() {
    const md = panel();
    if (!md) return;
    const list = $('.lga-list', md);
    const top = list ? list.scrollTop : 0;
    $('.lga-body', md).innerHTML = bodyHtml();
    $('.mfoot', md).innerHTML = footHtml();
    if ($('.lga-list', md)) $('.lga-list', md).scrollTop = top;
  }
  async function unlockAndGo(form) {
    const pw = $('input', form).value;
    if (!pw) return;
    try {
      await J.tool.unlock(pw);
    } catch (e) {
      N().toast('암호가 맞지 않아요');
      return;
    }
    runAll();
  }
  function onClick(e) {
    const fix = e.target.closest('[data-fix]');
    if (fix) {
      e.preventDefault();
      return logs().edit(fix.dataset.fix);
    }
    const a = e.target.closest('[data-a]');
    if (!a) return;
    if (a.dataset.a === 'go') runAll();
    else if (a.dataset.a === 'tool') {
      dropTool();
      N().closeModal();
      logs().openTool('');
    } else if (a.dataset.a === 'stop') {
      J.stop = true;
      if (J.tool) J.tool.stop();
      paint();
    }
  }
  function bind(md) {
    md.addEventListener('click', onClick);
    md.addEventListener('submit', e => {
      e.preventDefault();
      unlockAndGo(e.target);
    });
    md.addEventListener('change', e => {
      if (e.target.id === 'lgaN') localStorage.setItem(COUNT_K, e.target.value);
      const x = J.rows.get(e.target.dataset.id);
      if (!x) return;
      x.on = e.target.checked;
      paint();
    });
  }
  async function open() {
    if (!N().gm()) return;
    const md = N().openModal(
      '<div class="mhead"><h2>새 로그 정리</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div class="lga-body" data-nodirty><span class="lg-spin"></span>로그를 살펴보는 중…</div><div class="mfoot"></div>',
      'lgauto'
    );
    bind(md);
    if (!J.busy) {
      J.note = '';
      await collect();
    }
    paint();
  }
  N().MOD.logsAuto = { button, open };
})();
