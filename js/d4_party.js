/* ---------- D&D 4판 캐릭터 · 파티 현황 (12-16 망령 「세션 노트 4판 버전 — 제작기랑 연동되도록」 · 「디자인이랑 기능은 전체적으로 4판에 맞춰 손보도록」) ----------
   화면 둘:
     d4pc 캐릭터    — 자리마다 카드 + 고른 사람의 시트(전투 · 이야기 · 전체 시트). 수치 · 파워 · 기술은 제작기 시트 요약 그대로(js/d4_maker.js)
     d4pt 파티 현황 — 자원 표(HP · 원기 · 행동점 · 남은 파워) · 방어 · 기술 비교 · 휴식과 마일스톤
   세션 사이에 이어지는 자원은 자리 문서에 둔다: pc.d4.now = {hp, thp 임시 HP, sg 남은 원기, ap 행동점, used:{파워 이름: 1}}
     값이 없는 칸은 「가득」으로 읽는다. 그 자리 PL 과 GM 이 고친다. 전투 중 계산은 맵툴이 하고, 여기는 세션과 세션 사이를 잇는 자리다. */
'use strict';
(() => {
  const N = () => window.NT;
  const D = () => window.NT_D4;
  const { $, $$, esc, cssu } = window.NT;
  const U = { sel: '', tab: 'fight' };
  const USES = [
    ['at', '상시'],
    ['enc', '조우'],
    ['day', '일일'],
    ['util', '활용']
  ];
  const DEFS = [
    ['ac', 'AC'],
    ['fort', 'Fort'],
    ['ref', 'Ref'],
    ['will', 'Will']
  ];
  const ABILITIES = ['근력', '건강', '민첩', '지능', '지혜', '매력'];
  const ROLES = { defender: '방어역', striker: '공격역', leader: '지휘역', controller: '제어역' };
  /* 제작기 시트의 이야기 칸(js/app/15_bio.js 와 같은 열쇠) */
  const BIO = [
    ['tag', '한 줄 소개'],
    ['look', '외모'],
    ['pers', '성격 · 말투'],
    ['story', '백스토리'],
    ['goal', '목표 · 인연'],
    ['note', '메모']
  ];
  const signed = v => (v >= 0 ? '+' : '') + v;
  const seats = () =>
    N()
      .list('pc')
      .sort((a, b) => (a.order || 0) - (b.order || 0));
  const roleKey = s => (/^[a-z]+/.exec(String((s || {}).role || '').toLowerCase()) || [''])[0];
  const roleName = s => ROLES[roleKey(s)] || D().ko(s, 'role') || '';

  /* ----- 지금 자원 ----- */
  function nowOf(id) {
    const s = (D().row(id) || {}).sum || {};
    const n = ((N().data('pc', id) || {}).d4 || {}).now || {};
    const max = s.hp || 0;
    const surges = s.surges || 0;
    return {
      max,
      surges,
      hsv: s.hsv || Math.floor(max / 4),
      hp: n.hp == null ? max : Math.min(n.hp, max),
      thp: n.thp || 0,
      sg: n.sg == null ? surges : Math.min(n.sg, surges),
      ap: n.ap == null ? 1 : n.ap,
      used: Object.assign({}, n.used) /* 사본: 그대로 주면 바꿀 때 들고 있던 문서까지 바뀌어, 저장이 「바뀐 것 없음」으로 되돌린다 */
    };
  }
  async function setNow(id, change, label) {
    const before = N().clone((N().data('pc', id) || {}).d4);
    const write = d4 =>
      N().patch('pc', id, p => {
        p.d4 = d4;
      });
    const now = nowOf(id);
    change(now);
    /* 가득 찬 것은 수치 대신 비워 둔다(= 가득). 레벨이 올라 최대가 늘어도 가득인 채로 따라온다 */
    const full = (v, top) => (v >= top ? null : v);
    await write(
      Object.assign({}, before, { now: { hp: full(now.hp, now.max), thp: now.thp, sg: full(now.sg, now.surges), ap: now.ap, used: now.used } })
    );
    N().render();
    if (label) N().toast(label, { undo: () => write(before).then(() => N().render()) });
  }
  const powers = id => (((D().row(id) || {}).sum || {}).ko || {}).pw || [];
  const spent = p => p.w === 'enc' || p.w === 'day';
  const CHANGE = {
    hurt: v => n => {
      const soak = Math.min(n.thp, v);
      n.thp -= soak;
      n.hp = Math.max(-Math.floor(n.max / 2), n.hp - (v - soak));
    },
    heal: v => n => {
      n.hp = Math.min(n.max, Math.max(0, n.hp) + v);
    },
    thp: v => n => {
      n.thp = v;
    },
    surge: () => n => {
      if (n.sg < 1) return;
      n.sg -= 1;
      n.hp = Math.min(n.max, Math.max(0, n.hp) + n.hsv);
    }
  };
  /* 휴식 셋. 짧은 휴식 = 조우 파워와 임시 HP 정리, 긴 휴식 = 모두 가득 · 행동점 1, 마일스톤 = 행동점 +1 */
  const REST = {
    short: [
      '짧은 휴식',
      id => n => {
        const enc = powers(id)
          .filter(p => p.w === 'enc')
          .map(p => p.n);
        enc.forEach(k => delete n.used[k]);
        n.thp = 0;
      }
    ],
    long: ['긴 휴식', () => n => Object.assign(n, { hp: n.max, thp: 0, sg: n.surges, ap: 1, used: {} })],
    mile: [
      '마일스톤',
      () => n => {
        n.ap += 1;
      }
    ]
  };
  async function restAll(kind) {
    const L = seats().filter(p => D().row(p.id));
    if (!L.length) return N().toast('시트를 이은 캐릭터가 없어요');
    const before = L.map(p => [p.id, N().clone(p.d4)]);
    for (const p of L) await setNow(p.id, REST[kind][1](p.id));
    N().toast(`파티 전체 ${REST[kind][0]} — ${L.length}명`, {
      undo: async () => {
        for (const [id, d4] of before) await N().patch('pc', id, p => void (p.d4 = d4));
        N().render();
      }
    });
  }

  /* ----- 조각 ----- */
  const pic = u => (u ? `background-image:url('${cssu(u)}')` : '');
  /* 12-18 망령 「UI 꼬라지」: 작은 얼굴 칸이 비지 않게 — 얼굴 그림 → 초상 → 이름 첫 글자 */
  function faceBox(p, name, cls) {
    const u = p.image || (p.d4 || {}).port;
    return `<span class="d4face ${cls}" style="${pic(u)}">${u ? '' : esc(String(name || '?').charAt(0))}</span>`;
  }
  function hpBar(n) {
    const pct = v => Math.max(0, Math.min(100, (v / (n.max || 1)) * 100));
    const state = n.hp <= 0 ? 'down' : n.hp <= n.max / 2 ? 'blood' : '';
    return `<div class="d4hp ${state}" role="img" aria-label="HP ${n.hp} / ${n.max}"><i style="width:${pct(n.hp)}%"></i><span><small>HP</small><b>${n.hp}</b> / ${n.max}${n.thp ? ` <em>+${n.thp} 임시</em>` : ''}</span><small class="bl">${state === 'down' ? '쓰러짐' : state === 'blood' ? '반죽음' : '반죽음 ' + Math.floor(n.max / 2)}</small></div>`;
  }
  const defRow = s => `<div class="d4def">${DEFS.map(([k, l]) => `<div><small>${l}</small><b>${s[k] || 0}</b></div>`).join('')}</div>`;
  const pips = (n, max) =>
    `<span class="d4pips" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
  const leftOf = (id, w) => {
    const L = powers(id).filter(p => p.w === w);
    const { used } = nowOf(id);
    return [L.filter(p => !used[p.n]).length, L.length];
  };
  const left = (id, w, label) => {
    const [a, b] = leftOf(id, w);
    return b ? `<span class="d4left u-${w} ${a ? '' : 'out'}">${label} <b>${a}</b>/${b}</span>` : '';
  };

  /* ----- 캐릭터 카드 ----- */
  function cardOff(p) {
    const can = D().mine(p.id);
    return `<article class="d4card off"><button type="button" class="d4c-top" data-d4="sel" data-id="${esc(p.id)}"><span class="d4c-nm"><b>${esc(p.name || '이름 없음')}</b><small>${D().chOf(p) ? '제작기 시트를 볼 수 없어요' : '아직 시트를 잇지 않았어요'}</small></span></button>${
      can
        ? `<div class="d4c-b"><button type="button" class="btn sm pri" data-d4="link" data-id="${esc(p.id)}">시트 잇기</button><button type="button" class="btn sm" data-d4="newsheet" data-id="${esc(p.id)}">새로 짜기</button></div>`
        : ''
    }</article>`;
  }
  function card(p) {
    const r = D().row(p.id);
    if (!r) return cardOff(p);
    const s = r.sum || {};
    const n = nowOf(p.id);
    const port = (p.d4 || {}).port || p.image;
    return `<article class="d4card r-${roleKey(s)} ${p.id === U.sel ? 'on' : ''}" data-id="${esc(p.id)}"><button type="button" class="d4c-top" data-d4="sel" data-id="${esc(p.id)}" aria-pressed="${p.id === U.sel}" style="${pic(port)}">${port ? '' : `<span class="d4c-ini">${esc((r.name || '?').charAt(0))}</span>`}<span class="d4c-lv">${r.level || 1}<small>레벨</small></span><span class="d4c-nm"><b>${esc(r.name || p.name)}</b><small>${esc([D().ko(s, 'race'), D().ko(s, 'cls')].filter(Boolean).join(' ') || '종족 · 클래스 미정')}</small></span></button>
   <div class="d4c-b"><div class="d4c-who"><span class="d4role">${esc(roleName(s) || '역할 미정')}</span><small>${esc(p.player || r.owner || '')}</small></div>${hpBar(n)}${defRow(s)}${window.NT_D4ARMA ? NT_D4ARMA.chips(s) : ''}<div class="d4lefts"><span class="d4left">원기 <b>${n.sg}</b>/${n.surges}</span><span class="d4left">행동점 <b>${n.ap}</b></span>${left(p.id, 'enc', '조우')}${left(p.id, 'day', '일일')}</div></div></article>`;
  }

  /* ----- 시트: 전투 ----- */
  function vitals(id, s, can) {
    const n = nowOf(id);
    const b = (k, label, cls, tip) =>
      `<button type="button" class="btn sm ${cls || ''}" data-d4="${k}" data-id="${esc(id)}" title="${esc(tip || '')}">${label}</button>`;
    const tools = can
      ? `<div class="d4amt"><input type="number" min="0" inputmode="numeric" id="d4amt" placeholder="수치" aria-label="수치">${b('hurt', '피해', '', '임시 HP 부터 깎아요')}${b('heal', '회복')}${b('thp', '임시 HP')}</div>`
      : '';
    return `<section class="d4box"><h3>생명력</h3>${hpBar(n)}${tools}
   <div class="d4res"><div><span><b>원기</b> ${n.sg} / ${n.surges} <small class="dim">회복량 ${n.hsv}</small></span>${pips(n.sg, n.surges)}${can ? b('surge', '원기 쓰기', n.sg ? '' : 'ghost', `원기 하나로 HP ${n.hsv} 회복`) : ''}</div>
   <div><span><b>행동점</b> ${n.ap}</span>${pips(n.ap, Math.max(1, n.ap))}${can ? b('ap', '행동점 쓰기', n.ap ? '' : 'ghost') : ''}</div></div>
   ${can ? `<div class="d4rest">${b('rest:short', '짧은 휴식', '', '조우 파워가 돌아와요')}${b('rest:long', '긴 휴식', '', 'HP · 원기 · 모든 파워가 가득 차고 행동점이 1이 돼요')}${b('rest:mile', '마일스톤', '', '행동점 +1')}</div>` : ''}</section>`;
  }
  function numbers(s) {
    const cell = (l, v) => `<div><small>${l}</small><b>${v}</b></div>`;
    const ab = (s.ko || {}).ab || [];
    return `<section class="d4box"><h3>방어와 능력치</h3>${defRow(s)}<div class="d4def two">${cell('우선권', signed(s.init || 0))}${cell('이동', s.speed || 0)}</div>${ab.length ? `<div class="d4ab">${ab.map((v, i) => `<div><small>${ABILITIES[i]}</small><b>${v}</b><i>${signed(Math.floor((v - 10) / 2))}</i></div>`).join('')}</div>` : ''}</section>`;
  }
  const skillList = s => (s.ko || {}).sk || [];
  const skills = s =>
    skillList(s).length
      ? `<section class="d4box"><h3>기술 <small>● 숙련</small></h3><div class="d4sk">${skillList(s)
          .slice()
          .sort((a, b) => b.v - a.v)
          .map(x => `<div class="${x.t ? 'tr' : ''}"><span>${esc(x.n)}</span><b>${signed(x.v)}</b></div>`)
          .join('')}</div></section>`
      : '';
  function powerRow(id, p, used, can) {
    const name = `<b>${esc(p.n)}</b>${p.l ? `<small>${p.l}레벨</small>` : ''}`;
    const tag = p.u === 'util' ? `<small class="w">${{ at: '상시', enc: '조우', day: '일일' }[p.w] || ''}</small>` : '';
    if (!spent(p) || !can) return `<div class="d4pw ${used[p.n] ? 'used' : ''}">${name}${tag}</div>`;
    return `<button type="button" class="d4pw ${used[p.n] ? 'used' : ''}" data-d4="pw" data-id="${esc(id)}" data-n="${esc(p.n)}" aria-pressed="${!!used[p.n]}" title="${used[p.n] ? '눌러서 되돌려요' : '눌러서 쓴 것으로 표시해요'}">${name}${tag}<i class="ck">${used[p.n] ? '씀' : ''}</i></button>`;
  }
  function powerBox(id, can) {
    const L = powers(id);
    if (!L.length)
      return `<section class="d4box"><h3>파워</h3><p class="dim small">이 시트에는 아직 파워 이름표가 없어요. 제작기에서 시트를 한 번 열어 저장하면 여기에 떠요.</p></section>`;
    const { used } = nowOf(id);
    return `<section class="d4box"><h3>파워 ${can ? '<small>조우 · 일일은 누르면 「씀」</small>' : ''}</h3><div class="d4pws">${USES.map(
      ([u, label]) => {
        const G = L.filter(p => p.u === u).sort((a, b) => a.l - b.l);
        return G.length
          ? `<div class="d4pg u-${u}"><h4>${label} <small>${G.length}</small></h4>${G.map(p => powerRow(id, p, used, can)).join('')}</div>`
          : '';
      }
    ).join('')}</div></section>`;
  }
  const feats = s => {
    const L = (s.ko || {}).feats || s.feats || [];
    return L.length
      ? `<section class="d4box"><h3>재주 <small>${L.length}</small></h3><div class="d4ft">${L.map(x => `<span>${esc(x)}</span>`).join('')}</div></section>`
      : '';
  };
  /* 12-19 아르마(js/d4_arma.js): 낀 것과 슬롯 */
  const armaBox = (s, can, id) => (window.NT_D4ARMA ? NT_D4ARMA.wornBox(s, can, id) : '');
  function fightHtml(id, r) {
    const s = r.sum || {};
    const can = D().mine(id);
    return `<div class="d4cols"><div>${vitals(id, s, can)}${numbers(s)}${skills(s)}</div><div>${powerBox(id, can)}${armaBox(s, can, id)}${feats(s)}</div></div>`;
  }

  /* ----- 시트: 이야기 ----- */
  function storyHtml(id, r) {
    const can = D().mine(id);
    const full = BIO.filter(([k]) => String((r.bio || {})[k] || '').trim());
    const boxes = full.map(([k, l]) => `<div class="rpgi"><h5>${l}</h5><div class="pre">${esc(r.bio[k])}</div></div>`).join('');
    return `<section class="d4box"><h3>이야기 <small>제작기 시트와 같은 칸</small>${can ? `<button type="button" class="btn xs" data-d4="bio" data-id="${esc(id)}">고치기</button>` : ''}</h3>${boxes || '<p class="dim small">아직 비어 있어요.</p>'}</section>${window.NT_PCRP ? NT_PCRP.html(id) : ''}`;
  }
  function bioModal(id) {
    const r = D().row(id);
    const md = N().openModal(
      `<div class="mhead"><h2>${esc(r.name || '')}의 이야기</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div class="rpged">${BIO.map(([k, l]) => `<label class="rpgf"><span>${l}</span><textarea data-bio="${k}" rows="${k === 'tag' ? 1 : k === 'story' ? 6 : 3}">${esc((r.bio || {})[k] || '')}</textarea></label>`).join('')}</div><div class="row" style="margin-top:10px"><span class="small dim">제작기 시트에 바로 저장돼요</span><span class="sp"></span><button class="btn pri" data-ok>저장</button></div>`,
      'rpgm'
    );
    $('[data-ok]', md).onclick = async () => {
      const bio = Object.fromEntries($$('[data-bio]', md).map(x => [x.dataset.bio, x.value.trim()]));
      try {
        await D().saveBio(r.id, bio);
        N().closeModal();
        N().render();
        N().toast('제작기 시트에 저장했어요');
      } catch (e) {
        N().toast('저장하지 못했어요: ' + e.message);
      }
    };
  }

  /* ----- 시트: 제작기 화면을 액자로. 다시 그릴 때 액자를 새로 부르지 않게 하나를 들고 있는다 ----- */
  let frame = null;
  function frameFor(chId) {
    if (frame && frame.dataset.ch === chId) return frame;
    frame = document.createElement('iframe');
    frame.className = 'd4frame';
    frame.title = '4판 제작기 시트';
    frame.dataset.ch = chId;
    /* t: 제작기를 막 고쳤을 때 브라우저가 들고 있던 옛 화면이 뜨지 않게 10분마다 새 주소 */
    frame.src = D().URL4 + D().sheetQ(chId, '&embed=1&t=' + Math.floor(Date.now() / 600000));
    return frame;
  }
  window.addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || e.data.d4e !== 'size' || !frame || frame.dataset.ch !== e.data.id) return;
    frame.style.height = Math.min(20000, +e.data.h || 0) + 'px';
  });

  /* ----- 시트 고치기 · 새로 짜기: 노트 안의 제작기 창 ----- */
  const editSheet = id => window.NT_D4F.open({ title: '시트 · ' + D().row(id).name, q: D().sheetQ(D().row(id).id, '&edit=1') });
  /* ----- 한 장 요약 -----
     12-18 망령 「한장 보기 기능은 어딨어」 · 「한장 요약도 이상하게 제작기를 거쳐야 되고」: 제작기를 띄우지 않고 노트가 가진 시트 요약(sum)으로 바로 그린다.
     파워는 이름 · 쓰는 때 · 레벨까지(효과 글은 제작기 룰 데이터에만 있다). PNG · 디코로는 다른 한 장 요약과 같은 길(cardshot.js NT_CARD) */
  function oneVitals(s) {
    const cell = (l, v) => `<div><small>${l}</small><b>${v}</b></div>`;
    const hp = s.hp || 0;
    return `<section class="d4box"><h3>생명력</h3><div class="d4def">${cell('HP', hp)}${cell('반죽음', Math.floor(hp / 2))}${cell('원기', s.surges || 0)}${cell('회복량', s.hsv || Math.floor(hp / 4))}</div></section>`;
  }
  function onePageHtml(p, r) {
    const s = r.sum || {};
    const sub = [D().subOf(r), [D().ko(s, 'path'), D().ko(s, 'epic')].filter(Boolean).join(' · ')].filter(Boolean).join(' · ');
    const tag = String((r.bio || {}).tag || '').trim();
    return `<article class="d4one r-${roleKey(s)}"><header>${faceBox(p, r.name || p.name, 'one')}<div class="d4h"><h2>${esc(r.name || p.name)}</h2><p>${esc(sub)}</p><p class="small"><span class="d4role">${esc(roleName(s) || '역할 미정')}</span> ${esc(p.player ? '플레이어 ' + p.player : '')}</p>${tag ? `<p class="d4one-tag">${esc(tag)}</p>` : ''}</div></header>
   <div class="d4cols"><div>${oneVitals(s)}${numbers(s)}${skills(s)}</div><div>${powerBox(p.id, false)}${armaBox(s, false, p.id)}${feats(s)}</div></div></article>`;
  }
  function openOnePage(id) {
    const p = N().data('pc', id);
    const r = D().row(id);
    const md = N().openModal(
      `<div class="mhead"><h2>한 장 요약</h2><span class="sp"></span><button type="button" class="btn ghost" data-onepng>PNG 저장</button><button type="button" class="btn ghost" data-onedc title="이어 둔 웹툴 방의 디스코드로 보내요">디코로</button><button class="btn ghost" data-x>닫기</button></div>${onePageHtml(p, r)}`,
      'wide d4onem'
    );
    const card = () => $('.d4one', md);
    const foot = () => `${r.name || ''} · ${r.level || 1}레벨`;
    $('[data-onepng]', md).onclick = () => window.NT_CARD.png(card(), `${r.name || '캐릭터'}_한장요약`, foot());
    $('[data-onedc]', md).onclick = e =>
      window.NT_CARD.dc(e.currentTarget, card(), {
        id,
        title: r.name || '캐릭터',
        sub: '한 장 요약',
        who: { n: r.name || '', img: p.image || '' },
        foot: foot()
      });
  }
  function newSheet(pcId) {
    N().closeModal(true);
    let linked = false;
    window.NT_D4F.open({
      title: '새 시트',
      q: D().newQ((N().data('pc', pcId) || {}).name),
      saved: (chId, kind) => {
        if (kind !== 'dnd4e_char' || linked) return;
        linked = true;
        D()
          .fillSeat(pcId, chId)
          .then(() => N().toast('새 시트를 이 자리에 이었어요'));
      }
    });
  }
  window.NT_D4F.on('dnd4e_char', async () => {
    frame = null;
    await D().load(true);
    N().render();
    D().syncSeats();
  });

  function sheet(id) {
    const p = N().data('pc', id);
    const r = p && D().row(id);
    if (!r) return '';
    const can = D().mine(id);
    const s = r.sum || {};
    const path = [D().ko(s, 'path'), D().ko(s, 'epic')].filter(Boolean).join(' · ');
    const tab = (k, l) => `<button type="button" class="${U.tab === k ? 'on' : ''}" data-d4="tab" data-k="${k}">${l}</button>`;
    return `<section class="d4sheet r-${roleKey(s)}"><header>${faceBox(p, r.name || p.name, '')}<div class="d4h"><h2>${esc(r.name || p.name)}</h2><p>${esc(D().subOf(r))}${path ? ' · ' + esc(path) : ''}</p><p class="small"><span class="d4role">${esc(roleName(s))}</span> ${esc(p.player ? '플레이어 ' + p.player : '')}${r.priv ? ' · 아직 팀에 올리지 않은 시트' : ''}</p></div>
   <div class="d4acts">${window.NT_FAV ? NT_FAV.btn('pc', id, r.name) : ''}${N().visBadge((N().doc('pc', id) || {}).vis, 'pc', id)}<button type="button" class="btn sm" data-d4="onepage" data-id="${esc(id)}" title="제작기 「한 장 요약」 — PNG 저장 · 인쇄도">▤ 한 장 요약</button>${can ? `<button type="button" class="btn sm pri" data-d4="editsheet" data-id="${esc(id)}">시트 고치기</button><button type="button" class="btn sm ghost" data-d4="link" data-id="${esc(id)}">다른 시트 잇기</button>` : ''}${N().gm() ? `<button type="button" class="btn sm ghost danger" data-d4="drop" data-id="${esc(id)}">자리 빼기</button>` : ''}</div></header>
   <div class="seg d4tabs">${tab('fight', '전투')}${tab('story', '이야기')}${tab('full', '전체 시트')}</div>
   <div class="d4body" data-body>${U.tab === 'fight' ? fightHtml(id, r) : U.tab === 'story' ? storyHtml(id, r) : ''}</div></section>`;
  }

  /* ----- 팀 줄 (GM) ----- */
  function teamBar() {
    if (!N().gm()) return '';
    const t = D().teamId();
    const name = D().M.teams[t];
    if (!t)
      return `<div class="d4team"><span>제작기 팀을 이으면 팀에 올라온 시트를 바로 불러올 수 있어요.</span><span class="sp"></span><button type="button" class="btn sm pri" data-d4="team">팀 잇기</button></div>`;
    const L = D().free();
    return `<div class="d4team"><span>제작기 팀 <b>${esc(name || '(없어진 팀)')}</b></span>${L.length ? `<span>아직 안 넣은 시트 <b>${L.length}</b> — ${esc(L.map(x => x.name).join(', '))}</span>` : ''}<span class="sp"></span>${L.length ? '<button type="button" class="btn sm pri" data-d4="addall">모두 넣기</button>' : ''}<button type="button" class="btn sm ghost" data-d4="team">팀 바꾸기</button></div>`;
  }
  async function teamModal() {
    await Promise.all([D().load(), D().loadPresets()]);
    const T = Object.entries(D().M.teams).sort((a, b) => a[1].localeCompare(b[1], 'ko'));
    const camp = (N().ST.campInfo || {}).name || '';
    const nowSet = ((N().ST.campInfo || {}).data || {}).d4set || '';
    const count = id => Object.values(D().M.chars).filter(c => c.team === id).length;
    const md = N().openModal(
      `<div class="mhead"><h2>제작기 팀 잇기</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div class="d4pick">${T.map(([id, n]) => `<button type="button" class="${id === D().teamId() ? 'on' : ''}" data-t="${esc(id)}"><b>${esc(n)}</b><small>시트 ${count(id)}장</small></button>`).join('') || '<p class="dim">아직 만든 팀이 없어요.</p>'}</div><div class="sec">새 팀 만들기</div><div class="row"><input type="text" data-new value="${esc(camp)}" aria-label="새 팀 이름" style="flex:1"><button type="button" class="btn pri" data-mk>만들어 잇기</button></div><div class="sec">새 시트의 메이킹 세팅</div><select data-set data-nodirty aria-label="새 시트의 메이킹 세팅"><option value="">제작기에서 마지막에 쓴 세팅</option>${Object.entries(
        D().M.sets
      )
        .map(([id, n]) => `<option value="${esc(id)}" ${id === nowSet ? 'selected' : ''}>${esc(n)}</option>`)
        .join('')}</select><p class="small dim">「새로 짜기」로 만든 시트가 이 세팅으로 시작해요.</p>`
    );
    const done = async id => {
      await D().setTeam(id);
      N().closeModal(true);
      N().render();
      N().toast(`「${D().M.teams[id]}」 팀을 이었어요`);
    };
    $('[data-set]', md).onchange = async e => {
      await N().campPatch({ d4set: e.target.value });
      N().toast('새 시트의 세팅을 바꿨어요');
    };
    $$('[data-t]', md).forEach(b => (b.onclick = () => done(b.dataset.t)));
    $('[data-mk]', md).onclick = async () => {
      const name = $('[data-new]', md).value.trim();
      if (!name) return N().toast('팀 이름을 적어 주세요');
      done(await D().newTeam(name));
    };
  }
  async function linkModal(pcId) {
    await D().load(true);
    const name = (N().data('pc', pcId) || {}).name || '';
    const L = D()
      .free(true)
      .sort((a, b) => (b.name === name) - (a.name === name) || (b.team === D().teamId()) - (a.team === D().teamId()));
    const md = N().openModal(
      `<div class="mhead"><h2>${esc(name || '자리')}에 이을 시트</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div class="d4pick">${
        L.map(
          c =>
            `<button type="button" data-c="${esc(c.id)}"><b>${esc(c.name || '이름 없음')}</b><small>${esc(D().subOf(c))} · ${esc(D().M.teams[c.team] || '팀 없음')}${c.owner ? ' · ' + esc(c.owner) : ''}</small></button>`
        ).join('') || '<p class="dim">이을 수 있는 시트가 없어요. 제작기에서 시트를 짜고 「팀에 올리기」를 누르면 여기에 떠요.</p>'
      }</div><div class="row" style="margin-top:10px"><button type="button" class="btn" data-mk>새로 짜기</button></div>`
    );
    $('[data-mk]', md).onclick = () => newSheet(pcId);
    $$('[data-c]', md).forEach(
      b =>
        (b.onclick = async () => {
          try {
            await D().fillSeat(pcId, b.dataset.c);
            U.sel = pcId;
            N().closeModal(true);
            N().render();
            N().toast('시트를 이었어요');
          } catch (e) {
            N().toast('잇지 못했어요: ' + e.message);
          }
        })
    );
  }
  async function addAll() {
    const L = D().free();
    for (const c of L) await D().seatFrom(c.id);
    N().render();
    N().toast(`캐릭터 ${L.length}명을 넣었어요`);
  }
  async function addSeat() {
    const v = await N().promptBox('새 자리 이름', '', '캐릭터나 플레이어 이름');
    if (v == null || !v.trim()) return;
    U.sel = await D().newSeat({ name: v.trim() });
    N().render();
  }
  async function dropSeat(id) {
    const name = (N().data('pc', id) || {}).name || id;
    if (!(await N().confirmBox(`「${name}」 자리를 이 캠페인에서 뺄까요? 제작기 시트는 그대로 남아요.`, '빼기'))) return;
    await N().del('pc', id);
    if (N().doc('pcp', id)) await N().del('pcp', id);
    if (N().doc('sec', 'pc:' + id)) await N().del('sec', 'pc:' + id);
    U.sel = '';
    N().render();
    N().toastUndo('자리를 뺐어요');
  }

  /* ----- 화면: 캐릭터 ----- */
  /* 12-18: 고칠 수 있는 사람만 제작기를 미리 띄워 둔다(js/d4_frame.js) — 고치기 · 새로 짜기가 바로 뜨게 */
  const warmMaker = () => (N().gm() || seats().some(p => D().mine(p.id))) && window.NT_D4F.warm();
  function renderPc(el) {
    D().ensure();
    warmMaker();
    const L = seats();
    if (!L.some(p => p.id === U.sel)) U.sel = (L.find(p => p.id === N().me() && D().row(p.id)) || L.find(p => D().row(p.id)) || {}).id || '';
    const G = N().gm();
    el.innerHTML = `<div class="toolbar"><h2>캐릭터</h2><span class="note">${L.length}명 · 수치는 4판 제작기 시트에서 와요</span><span class="sp"></span>${G ? '<button type="button" class="btn sm" data-d4="seat">＋ 자리</button>' : ''}<button type="button" class="btn sm ghost" data-d4="reload" title="제작기 시트를 다시 읽어요">↻</button></div>
   ${teamBar()}${D().M.err ? `<p class="small">제작기 시트를 읽지 못했어요: ${esc(D().M.err)}</p>` : ''}
   ${L.length ? `<div class="d4cards">${L.map(card).join('')}</div>${sheet(U.sel)}` : `<div class="empty">${G ? '아직 캐릭터가 없어요. 제작기 팀을 이어 시트를 불러오거나 「＋ 자리」로 빈 자리를 만들어 주세요.' : '아직 캐릭터가 없어요.'}</div>`}`;
    if (U.tab === 'full' && $('[data-body]', el)) $('[data-body]', el).appendChild(frameFor(D().row(U.sel).id));
    wire(el);
  }

  /* ----- 화면: 파티 현황 ----- */
  const td = (v, cls) => `<td class="${cls || ''}">${v}</td>`;
  function resTable(L) {
    const rows = L.map(p => {
      const r = D().row(p.id);
      const s = r.sum || {};
      const n = nowOf(p.id);
      return `<tr class="r-${roleKey(s)}"><th scope="row"><button type="button" class="linkbtn" data-d4="open" data-id="${esc(p.id)}">${faceBox(p, r.name, 'sm')}<span>${esc(r.name)}<small>${esc(roleName(s))}</small></span></button></th>${td(hpBar(n), 'wide')}${td(`<b>${n.sg}</b>/${n.surges}`)}${td(`<b>${n.ap}</b>`)}${td(left(p.id, 'enc', '') || '–')}${td(left(p.id, 'day', '') || '–')}${DEFS.map(([k]) => td(s[k] || 0)).join('')}${td(signed(s.init || 0))}${td(s.speed || 0)}</tr>`;
    });
    return `<div class="d4scroll"><table class="d4tb"><thead><tr><th scope="col">캐릭터</th><th scope="col">HP</th><th scope="col">원기</th><th scope="col">행동점</th><th scope="col">조우</th><th scope="col">일일</th>${DEFS.map(x => `<th scope="col">${x[1]}</th>`).join('')}<th scope="col">우선권</th><th scope="col">이동</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
  }
  /* 기술마다 누가 가장 나은지. 통찰 · 지각은 10 을 더한 수동값 줄을 따로 */
  function skillTable(L) {
    const by = L.map(p => Object.fromEntries(skillList(D().row(p.id).sum || {}).map(x => [x.k, x])));
    const all = skillList((D().row((L.find((_, i) => Object.keys(by[i]).length) || L[0]).id) || {}).sum || {});
    if (!all.length) return '';
    const line = (label, k, plus) => {
      const V = by.map(b => (b[k] ? b[k].v + plus : null));
      /* 12-18: 둘 이상이 견줄 때만, 그리고 값이 갈릴 때만 칠한다(한 명뿐이면 열 전체가 칠해졌다) */
      const got = V.filter(v => v != null);
      const top = got.length > 1 && Math.min(...got) < Math.max(...got) ? Math.max(...got) : null;
      return `<tr class="${plus ? 'pas' : ''}"><th scope="row">${label}</th>${V.map((v, i) => td(v == null ? '–' : plus ? v : signed(v), [v === top ? 'best' : '', !plus && by[i][k] && by[i][k].t ? 'tr' : ''].join(' '))).join('')}</tr>`;
    };
    const rows = all
      .slice()
      .sort((a, b) => a.n.localeCompare(b.n, 'ko'))
      .map(x => line(esc(x.n), x.k, 0));
    return `<section class="d4box"><h3>기술 비교 <small>● 숙련 · 색칸은 파티에서 가장 높은 값</small></h3><div class="d4scroll"><table class="d4tb sk"><thead><tr><th scope="col">기술</th>${L.map(p => `<th scope="col">${esc(D().row(p.id).name)}</th>`).join('')}</tr></thead><tbody>${line('수동 지각', 'Perception', 10)}${line('수동 통찰', 'Insight', 10)}${rows.join('')}</tbody></table></div></section>`;
  }
  function renderBoard(el) {
    D().ensure();
    warmMaker();
    const L = seats().filter(p => D().row(p.id));
    const rest = N().gm()
      ? Object.entries(REST)
          .map(([k, [label]]) => `<button type="button" class="btn sm" data-d4="restall:${k}">${label}</button>`)
          .join('')
      : '';
    el.innerHTML = `<div class="toolbar"><h2>파티 현황</h2><span class="note">${L.length}명</span><span class="sp"></span>${L.length && rest ? `<span class="small dim">파티 전체</span>${rest}` : ''}<button type="button" class="btn sm ghost" data-d4="reload" title="제작기 시트를 다시 읽어요">↻</button></div>
   ${L.length ? `<section class="d4box"><h3>자원과 방어</h3>${resTable(L)}</section>${skillTable(L)}` : '<div class="empty">시트를 이은 캐릭터가 있으면 여기에 나란히 놓여요.</div>'}`;
    wire(el);
  }

  /* ----- 누르는 것 ----- */
  const amount = el => Math.max(0, Math.floor(+($('#d4amt', el) || {}).value || 0));
  function changeHp(el, id, k) {
    const v = amount(el);
    if (!v && k !== 'thp') return N().toast('수치를 먼저 적어 주세요');
    const label = { hurt: `피해 ${v}`, heal: `${v} 회복`, thp: `임시 HP ${v}` }[k];
    return setNow(id, CHANGE[k](v), label);
  }
  function onClick(el, b) {
    const id = b.dataset.id;
    const [k, arg] = b.dataset.d4.split(':');
    const run = {
      sel() {
        U.sel = id;
        N().render();
        const sh = $('.d4sheet');
        if (sh) sh.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
      open() {
        U.sel = id;
        N().go('d4pc');
      },
      tab() {
        U.tab = b.dataset.k;
        N().render();
      },
      hurt: () => changeHp(el, id, k),
      heal: () => changeHp(el, id, k),
      thp: () => changeHp(el, id, k),
      surge: () => (nowOf(id).sg ? setNow(id, CHANGE.surge(), '원기를 하나 썼어요') : N().toast('남은 원기가 없어요')),
      ap: () => (nowOf(id).ap ? setNow(id, n => void (n.ap -= 1), '행동점을 썼어요') : N().toast('남은 행동점이 없어요')),
      pw: () =>
        setNow(id, n => {
          if (n.used[b.dataset.n]) delete n.used[b.dataset.n];
          else n.used[b.dataset.n] = 1;
        }),
      rest: () => setNow(id, REST[arg][1](id), REST[arg][0]),
      restall: () => restAll(arg),
      bio: () => bioModal(id),
      link: () => linkModal(id),
      editsheet: () => editSheet(id),
      onepage: () => openOnePage(id),
      newsheet: () => newSheet(id),
      team: teamModal,
      addall: addAll,
      seat: addSeat,
      drop: () => dropSeat(id),
      async reload() {
        await D().load(true);
        N().render();
        await D().syncSeats();
        N().toast('제작기 시트를 다시 읽었어요');
      }
    }[k];
    if (run) run();
  }
  function wire(el) {
    el.addEventListener('click', e => {
      const r = e.target.closest('[data-p]');
      if (r) return NT_PCRP.act(r);
      if (window.NT_D4ARMA && NT_D4ARMA.click(e)) return;
      const b = e.target.closest('[data-d4]');
      if (b) onClick(el, b);
    });
  }
  N().MOD.d4pc = {
    render: renderPc,
    select: id => {
      U.sel = id;
    }
  };
  N().MOD.d4pt = { render: renderBoard };
  window.NT_D4P = { teamModal };
})();
