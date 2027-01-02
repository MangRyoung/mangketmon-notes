/* ---------- 마을 퀘스트 (지도 탭 「마을」 · js/town_ui.js) ----------
   12-16 망령 「마을 자체는 퀘스트 -> 스킬 체크나 조우 로 건설 올리고 싶은데」: 건물은 자재가 아니라 퀘스트를 풀면 한 단계 오른다.
   town.quest[{id, n, fac 오르는 시설, to 몇 단계로, kind('sk' 기술 도전 | 'enc' 조우), d 공개 글, chk 판정 글, goal 성공 몇 번, miss 실패 몇 번,
     cost 실패했을 때의 대가, bond 쌓이는 인연, gain 얻는 것, open 마을 크기, sp 시설이 없는 퀘스트의 장소, st('run' | 'done'), roll[{w 사람, k 기술, r 1 · 0}]}]
     · 판정은 한 줄에 하나 「운동 보통 들보를 들어 올린다」 — 난이도 숫자는 마을에 적은 일행 레벨(town.plv)로 셈한다. 숫자를 바로 적어도 된다 「운동 18 …」
     · 성공 · 실패 수는 roll 에서 센다(따로 적지 않는다 → 무르기가 쉽다)
   GM 만 볼 것(진행 글 · 4판 제작기 조우 id)은 sec 'town:<id>'.q[<퀘스트>] {t, enc} 에 둔다. */
'use strict';
(() => {
  const N = () => window.NT;
  const { esc, cssu } = window.NT;
  const T = () => N().MOD.town;
  const U = { who: '' };

  /* 4판 레벨별 난이도 [쉬움, 보통, 어려움] (룰 컴펜디엄) */
  const DC = [
    [8, 12, 19],
    [9, 13, 20],
    [9, 13, 21],
    [10, 14, 21],
    [10, 15, 22],
    [11, 15, 23],
    [11, 16, 23],
    [12, 16, 24],
    [12, 17, 25],
    [13, 18, 26],
    [13, 19, 27],
    [14, 20, 28],
    [14, 20, 29],
    [15, 21, 29],
    [15, 22, 30],
    [16, 22, 31],
    [16, 23, 31],
    [17, 23, 32],
    [17, 24, 33],
    [18, 25, 34],
    [19, 26, 35],
    [20, 27, 36],
    [20, 27, 37],
    [21, 28, 37],
    [21, 29, 38],
    [22, 29, 39],
    [22, 30, 39],
    [23, 30, 40],
    [23, 31, 41],
    [24, 32, 42]
  ];
  const GRADE = ['쉬움', '보통', '어려움'];
  const CHECK = /^(.+?)\s+(쉬움|보통|어려움|\d+)(?:\s+(.*))?$/;
  function checksOf(t, q) {
    const row = DC[Math.max(1, Math.min(30, +t.plv || 1)) - 1];
    return String(q.chk || '')
      .split('\n')
      .map(x => CHECK.exec(x.trim()))
      .filter(Boolean)
      .map(m => ({ k: m[1], dc: GRADE.includes(m[2]) ? row[GRADE.indexOf(m[2])] : +m[2], g: GRADE.includes(m[2]) ? m[2] : '', d: m[3] || '' }));
  }

  /* ----- 상태 ----- */
  const list = t => t.quest || [];
  const facOf = (t, q) => (t.fac || []).find(f => f.id === q.fac);
  const spotOf = (t, q) => q.sp || (facOf(t, q) || {}).sp || '';
  const goalOf = q => +q.goal || 4;
  const missOf = q => +q.miss || 3;
  const hits = q => (q.roll || []).filter(x => x.r).length;
  const fails = q => (q.roll || []).filter(x => !x.r).length;
  const isDone = (t, q) => q.st === 'done' || (!!q.fac && T().facLv(t, q.fac) >= (+q.to || 1));
  /* 받을 수 있는 것: 시설 퀘스트는 빈터가 열렸고 바로 다음 단계일 때, 그냥 퀘스트는 마을 크기가 찼을 때 */
  function isOpen(t, q) {
    if (isDone(t, q)) return false;
    const f = facOf(t, q);
    if (T().townSize(t) < (+q.open || 0)) return false;
    return f ? !T().locked(t, f) && (f.lv || 0) === (+q.to || 1) - 1 : !q.fac;
  }
  const openList = t =>
    list(t)
      .filter(q => isOpen(t, q))
      .sort((a, b) => (b.st === 'run') - (a.st === 'run'));
  const atSpot = (t, sp) => openList(t).filter(q => spotOf(t, q) === sp);
  const covers = (t, f) => list(t).some(q => q.fac === f.id && (+q.to || 1) === (f.lv || 0) + 1);
  const secretOf = (t, q) => ((N().data('sec', 'town:' + t.id) || {}).q || {})[q.id] || {};

  /* ----- 그리기 ----- */
  const btn = (act, q, label, cls, extra) =>
    `<button type="button" class="btn sm ${cls || 'ghost'}" data-tquest="${act}|${esc(q.id)}${extra == null ? '' : '|' + extra}">${label}</button>`;
  const pips = (v, max, cls) =>
    `<span class="tw-pips ${cls}" aria-label="${v} / ${max}">${'<i class="on"></i>'.repeat(Math.min(v, max))}${'<i></i>'.repeat(Math.max(0, max - v))}</span>`;
  const kindText = q => (q.kind === 'enc' ? '조우' : `기술 도전 · 성공 ${goalOf(q)}번, 실패 ${missOf(q)}번 전에`);
  function rewardHtml(t, q) {
    const f = facOf(t, q);
    const lv = +q.to || 1;
    const b = (t.bond || []).find(x => x.id === q.bond);
    const eff = f && T().levels(f)[lv - 1];
    const pic = f && window.NT_MAP_STYLE.artUrl(t.map, T().artUrl(f, lv));
    const text = [f && `${f.n} ${lv}단계`, eff && eff.d, q.gain, b && `${b.n} 인연 +1`].filter(Boolean);
    return `<div class="tq-get">${pic ? `<i style="background-image:url(${cssu(pic)})"></i>` : ''}<div>${text.map((x, i) => (i || !f ? `<p>${esc(x)}</p>` : `<b>${esc(x)}</b>`)).join('')}</div></div>`;
  }
  function checkHtml(q, c, i, live) {
    return `<li><b>${esc(c.k)}</b> <span class="tq-dc" title="${esc(c.g || '정해 둔 난이도')}">${c.dc}</span><span class="tq-d">${esc(c.d)}</span>${live ? `<span class="tq-rb">${btn('hit', q, '성공', 'ok', i)}${btn('miss', q, '실패', 'ghost', i)}</span>` : ''}</li>`;
  }
  function whoHtml(t) {
    const F = T().folks(t);
    return F.length
      ? `<div class="tw-who">${F.map(p => `<button type="button" class="${U.who === p.id ? 'on' : ''}" data-tquest="who||${esc(p.id)}">${T().face(p)}<span>${esc(p.n)}</span></button>`).join('')}</div>`
      : '';
  }
  const rollsHtml = q =>
    (q.roll || []).length
      ? `<ul class="tq-rolls">${q.roll.map(x => `<li class="${x.r ? 'hit' : ''}">${esc([x.w, x.k].filter(Boolean).join(' · '))} ${x.r ? '성공' : '실패'}</li>`).join('')}</ul>`
      : '';
  function skillHtml(t, q, run) {
    const won = hits(q) >= goalOf(q);
    const lost = !won && fails(q) >= missOf(q);
    const live = run && N().gm() && !won && !lost;
    const C = checksOf(t, q);
    return `${run ? `<p class="tq-score">성공 ${pips(hits(q), goalOf(q), 'hit')} 실패 ${pips(fails(q), missOf(q), 'miss')}</p>` : ''}
   ${live ? `<p class="dim small">굴린 사람을 고르고 결과를 누르면 돼요.</p>${whoHtml(t)}` : ''}
   ${won || lost ? '' : `<ul class="tq-chk">${C.map((c, i) => checkHtml(q, c, i, live)).join('')}</ul>`}${run ? rollsHtml(q) : ''}
   ${lost ? `<p class="tq-lost"><b>실패가 찼어요.</b> ${esc(q.cost || '대가를 치르면 끝낼 수 있어요.')}</p>` : ''}
   ${N().gm() && run ? `<div class="row">${won ? btn('done', q, '건물 올리기', 'pri') : ''}${lost ? btn('paid', q, '대가를 치르고 끝내기', 'pri') + btn('reset', q, '다음에 다시') : ''}${(q.roll || []).length ? btn('undo', q, '한 번 무르기') : ''}${!won && !lost ? btn('reset', q, '그만두기') : ''}</div>` : ''}`;
  }
  function encHtml(t, q, run) {
    if (!N().gm()) return run ? '<p class="dim small">조우가 벌어지는 중이에요.</p>' : '';
    const enc = secretOf(t, q).enc;
    const link = enc
      ? `<button type="button" class="btn sm ghost" data-d4enc="${esc(enc)}">조우 보기</button>`
      : '<small class="dim">이어 둔 조우가 없어요.</small>';
    return `<div class="row">${link}${run ? btn('done', q, '이겼다 · 건물 올리기', 'pri') + btn('paid', q, '대가를 치르고 끝내기') + btn('reset', q, '물러났다') : ''}</div>`;
  }
  function cardHtml(t, q) {
    const run = q.st === 'run';
    const memo = N().gm() && secretOf(t, q).t;
    const s = N().data('spots', spotOf(t, q));
    return `<article class="tq ${run ? 'run' : ''}"><h4>${esc(q.n || '퀘스트')}</h4><p class="tq-kind">${s ? esc(s.name) + ' · ' : ''}${esc(kindText(q))}${run ? ' · 진행 중' : ''}</p>
   ${q.d ? `<p>${esc(q.d)}</p>` : ''}${rewardHtml(t, q)}${q.kind === 'enc' ? encHtml(t, q, run) : skillHtml(t, q, run)}
   ${!run && N().gm() ? `<div class="row">${btn('start', q, '시작하기', 'pri')}</div>` : ''}
   ${memo ? `<div class="tw-ev memo"><b>GM 메모</b><p>${esc(memo)}</p></div>` : ''}</article>`;
  }
  const doneHtml = (t, q) => `<li>${esc(q.n)}${facOf(t, q) ? ` <small>${esc(facOf(t, q).n)} ${+q.to || 1}단계</small>` : ''}</li>`;
  function tabHtml(t) {
    const open = openList(t);
    const done = list(t).filter(q => isDone(t, q));
    return `${open.map(q => cardHtml(t, q)).join('') || '<p class="dim">지금 받을 수 있는 퀘스트가 없어요.</p>'}${done.length ? `<section class="tw-log"><h4>끝낸 퀘스트 ${done.length}</h4><ul>${done.map(q => doneHtml(t, q)).join('')}</ul></section>` : ''}`;
  }

  /* 받침에 맞는 조사: 우물이 · 나루터가 */
  const josa = (word, a, b) => {
    const c = String(word).charCodeAt(String(word).length - 1) - 0xac00;
    return word + (c >= 0 && c < 11172 && c % 28 ? a : b);
  };

  /* ----- 움직이기 (GM) ----- */
  const edit = (t, id, fn) =>
    N().patch('town', t.id, d => {
      const q = list(d).find(x => x.id === id);
      return q ? fn(q, d) : false;
    });
  function addRoll(t, id, i, r) {
    const p = T()
      .folks(t)
      .find(x => x.id === U.who);
    return edit(t, id, q => {
      q.roll = (q.roll || []).concat({ w: p ? p.n : '', k: (checksOf(t, q)[i] || {}).k || '', r });
    });
  }
  /* 끝냈다: 시설을 올리고 인연 · 얻는 것을 얹고, 새로 열린 빈터까지 기록에 남긴다 */
  async function finish(t, id, paid) {
    const before = N().clone(N().data('town', t.id));
    const ok = await edit(t, id, (q, d) => {
      const f = facOf(d, q);
      const shut = (d.fac || []).filter(x => T().locked(d, x));
      const lines = [`「${q.n}」 — ${paid ? '대가를 치르고 끝냈다' : '해냈다'}`];
      if (f) {
        f.lv = Math.max(f.lv || 0, +q.to || 1);
        lines.push(`${josa(f.n, '이', '가')} ${f.lv}단계가 되었다`);
      }
      if (paid && q.cost) lines.push(`치른 대가: ${q.cost}`);
      const b = !paid && (d.bond || []).find(x => x.id === q.bond);
      if (b) b.v = Math.min(b.max || 5, (b.v || 0) + 1);
      if (q.gain) T().spend(d, q.gain, 1);
      q.st = 'done';
      const opened = shut.filter(x => !T().locked(d, x)).map(x => x.n);
      if (opened.length) lines.push(`새 빈터가 열렸다: ${opened.join(', ')}`);
      T().addLog(d, d.day || 1, d.ph || 0, lines);
    });
    if (!ok) return;
    const arma = await T().armaSync();
    N().toast((paid ? '대가를 치르고 끝냈어요' : '퀘스트를 끝냈어요') + arma.say, {
      undo: () => {
        arma.back();
        N().put('town', t.id, before, null, { force: true });
      },
      ms: 8000
    });
  }
  const ACT = {
    who: (t, id, v) => {
      U.who = U.who === v ? '' : v;
      N().render();
    },
    start: (t, id) =>
      edit(t, id, q => {
        q.st = 'run';
        q.roll = [];
      }),
    reset: (t, id) =>
      edit(t, id, q => {
        q.st = '';
        q.roll = [];
      }),
    undo: (t, id) =>
      edit(t, id, q => {
        q.roll = (q.roll || []).slice(0, -1);
      }),
    hit: (t, id, i) => addRoll(t, id, +i, 1),
    miss: (t, id, i) => addRoll(t, id, +i, 0),
    done: (t, id) => finish(t, id, false),
    paid: (t, id) => finish(t, id, true)
  };
  function click(t, v) {
    const [act, id, x] = v.split('|');
    if (N().gm() && ACT[act]) return ACT[act](t, id, x);
  }
  window.NT_TOWN_QUEST = { openList, atSpot, covers, spotOf, cardHtml, tabHtml, click };
})();
