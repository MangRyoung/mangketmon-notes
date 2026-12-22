/* ---------- 시노비 프라이즈 · 에니그마 나누기 (12-23 망령 「프라이즈랑 에니그마도 추가비밀 있을 수 있으니까」 · 「도안에서 시트쪽으로 복사해서 가져오는 기능」 ·
   「공개 비공개(전체 비밀 추가비밀마다)」 · 「PC들한테 보여주는 기능」) ----------
   도안(sgplan · GM 만)의 프라이즈 · 에니그마 줄을 ① PC 들에게 보여 주고 ② 닌자 시트 · NPC 시트로 복사한다.
   보여 준 것은 문서 kind 'sgshow' 에 따로 담는다(누가 어느 조각을 보는지는 js/sg_db.js boxPieces · syncShown — 웹툴 방도 같은 것을 쓴다):
     id 「도안 id」 = 모두에게(공개) · 「도안 id~PC id」 = 그 PL 이 보는 것 전부(그 PL 과 GM 만).
   PL 은 시나리오 탭의 「프라이즈 · 에니그마」 화면(view sgshow)에서 보고, 제 시트로 가져온다. */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, esc } = window.NT;
  const X = () => window.NT_SG_DB;
  /* [도안의 목록, 이름, 시트의 목록] */
  const BOXES = [
    ['prizes', '프라이즈', 'prize'],
    ['enigmas', '에니그마', 'enigma']
  ];
  const HEAD_X = '<span class="sp"></span><button class="btn ghost" data-x>닫기</button>';

  /* ----- 보여 준 문서 ----- */
  /* 도안을 저장한 뒤마다 부른다. plan 이 null 이면(도안을 지움) 보여 준 것도 모두 거둔다 */
  function publish(planId, plan) {
    const kind = X().SHOW_KIND;
    const must = async done => {
      if (!(await done)) throw new Error('보여 준 것을 저장하지 못했어요 — 도안에서 다시 저장해 주세요');
    };
    return X()
      .syncShown({
        planId,
        plan,
        have: N()
          .list(kind)
          .map(doc => ({ id: doc.id, data: doc })),
        put: (id, data, vis) => must(N().put(kind, id, data, vis)),
        del: id => must(N().del(kind, id))
      })
      .then(
        () => true,
        e => {
          N().toast(e.message);
          return false;
        }
      );
  }
  /* 지금 보는 사람에게 보이는 묶음: 도안마다 내 것(~내 자리)이 있으면 그것, 없으면 모두에게 보인 것 */
  function shownPlans() {
    const docs = N().list(X().SHOW_KIND);
    const own = '~' + N().me();
    const planIds = [...new Set(docs.map(doc => doc.id.split('~')[0]))];
    return planIds
      .map(id => docs.find(doc => N().me() && doc.id === id + own) || docs.find(doc => doc.id === id))
      .filter(Boolean)
      .sort((a, b) => (a.made || 0) - (b.made || 0));
  }

  /* ----- PL 화면 ----- */
  function shownCard(row) {
    const secrets = X()
      .boxPieces(row)
      .slice(1)
      .filter(piece => piece.text)
      .map(piece => `<div class="sgboxsec"><b class="small">${esc(piece.name)}</b><div class="pre">${esc(piece.text)}</div></div>`)
      .join('');
    return `<div class="sgrow"><div class="sgrh"><b class="sgname">${esc(row.n || '(이름 없음)')}</b></div>${row.pub ? `<div class="sgfx pre">${esc(row.pub)}</div>` : ''}${secrets}</div>`;
  }
  function render(el) {
    const plans = shownPlans();
    const groups = BOXES.map(([planList, name]) => {
      const rows = plans.flatMap(plan => plan[planList] || []);
      return `<div class="sgsec"><b>${name}</b><span class="small dim">${rows.length}개</span></div>${rows.map(shownCard).join('') || '<div class="sgnone">아직 보여 준 것이 없어요</div>'}`;
    }).join('');
    el.innerHTML = `<div class="sgplan sgsheet" data-keep><p class="small dim">GM 이 보여 준 것만 보여요. 내 닌자 시트의 「도안에서 가져오기」로 시트에 옮길 수 있어요.</p>${groups}</div>`;
  }

  /* ----- 시트로 복사 ----- */
  /* 고른 조각만 시트 줄 꼴로. 도안에서 모두에게 보여 준 비밀은 시트에서도 공개로 시작한다 */
  function sheetRowOf(row, keys) {
    const picked = X()
      .boxPieces(row)
      .filter(piece => keys.includes(piece.key));
    const out = { n: row.n || '', secretsX: [] };
    for (const piece of picked) {
      const pub = piece.to.includes(X().SEEN_ALL);
      if (piece.key === 'pub') out.fx = piece.text;
      else if (piece.key === 'secret') Object.assign(out, { secret: piece.text, secretPub: pub });
      else out.secretsX.push({ n: piece.name, t: piece.text, pub });
    }
    return out;
  }
  function pieceChecks(row) {
    return X()
      .boxPieces(row)
      .filter(piece => piece.text)
      .map(
        piece =>
          `<label class="sgboxpick"><input type="checkbox" checked data-piece="${piece.key}"><span><b class="small">${esc(piece.name)}</b><span class="pre">${esc(piece.text)}</span></span></label>`
      )
      .join('');
  }
  const pickedKeys = card => [...card.querySelectorAll('[data-piece]:checked')].map(input => input.dataset.piece);
  /* 시트 쪽 단추 「도안에서 가져오기」: GM 은 도안 전부, PL 은 보여 준 것 중에서 */
  function openTake(view, id, sheetList) {
    const [planList, name] = BOXES.find(box => box[2] === sheetList);
    const plans = N().gm() ? N().list('sgplan') : shownPlans();
    const items = plans.flatMap(plan => (plan[planList] || []).map(row => ({ row, title: plan.title || '' })));
    const have = new Set((window.NT_SG.sheetOf(view, id)[sheetList] || []).map(x => x.n));
    const label = row => (have.has(row.n) ? '덮어쓰기' : '가져오기');
    const cards = items
      .map(
        ({ row, title }, i) =>
          `<div class="sgrow" data-boxcard="${i}"><div class="sgrh"><b class="sgname">${esc(row.n || '(이름 없음)')}</b>${title ? `<span class="small dim">${esc(title)}</span>` : ''}<span class="sp"></span><button type="button" class="btn xs pri" data-boxget="${i}">${label(row)}</button></div>${pieceChecks(row)}</div>`
      )
      .join('');
    const empty = N().gm() ? `도안에 적어 둔 ${name}가 없어요` : `GM 이 보여 준 ${name}가 아직 없어요`;
    const note = '체크한 조각만 옮겨요. 시트의 주인은 옮긴 비밀까지 모두 읽을 수 있어요. 가져온 뒤 시트의 「저장」까지 눌러야 들어가요.';
    const md = N().openModal(
      `<div class="mhead"><h2>도안에서 ${name} 가져오기</h2>${HEAD_X}</div><p class="small dim">${note}</p><div data-nodirty>${cards || `<div class="sgnone">${empty}</div>`}</div>`,
      'wide'
    );
    md.addEventListener('click', e => {
      const button = e.target.closest('[data-boxget]');
      if (!button) return;
      const { row } = items[+button.dataset.boxget];
      window.NT_SG.takeBox(view, id, sheetList, sheetRowOf(row, pickedKeys(button.closest('[data-boxcard]'))));
      have.add(row.n);
      button.textContent = label(row);
      N().toast(`「${row.n || name}」 을(를) 시트에 옮겼어요 — 시트를 저장해 주세요`);
    });
  }
  /* 도안 쪽 단추 「시트에 넣기」: 받을 시트를 골라 바로 저장한다(처음 고른 시트 = 지금 가진 사람) */
  function openGive(planList, row) {
    const [, name, sheetList] = BOXES.find(box => box[0] === planList);
    const group = (label, view, docs) =>
      docs.length
        ? `<optgroup label="${label}">${docs.map(doc => `<option value="${view}|${esc(doc.id)}" ${doc.name && doc.name === row.holder ? 'selected' : ''}>${esc(doc.name || '(이름 없음)')}</option>`).join('')}</optgroup>`
        : '';
    const options = group('닌자 시트', 'sgpc', N().list('pc')) + group('NPC · 요마', 'sgnpc', N().list('sgn'));
    if (!options) return N().toast('넣을 시트가 아직 없어요');
    const md = N().openModal(
      `<div class="mhead"><h2>${esc(row.n || name)} — 시트에 넣기</h2>${HEAD_X}</div><div data-nodirty><label class="sgf"><span>받을 시트</span><select data-boxto>${options}</select></label><p class="small dim">체크한 조각만 넣어요. 닌자 시트에 넣은 비밀은 그 PL 이 읽을 수 있으니, 아직 숨길 것은 체크를 빼 주세요.</p>${pieceChecks(row)}</div><div class="row" style="margin-top:10px"><span class="sp"></span><button type="button" class="btn pri" data-boxput>넣기</button></div>`
    );
    $('[data-boxput]', md).onclick = async () => {
      const [view, id] = $('[data-boxto]', md).value.split('|');
      if (!(await window.NT_SG.putBox(view, id, sheetList, sheetRowOf(row, pickedKeys(md))))) return;
      N().closeModal();
      N().toast(`「${row.n || name}」 을(를) 시트에 넣었어요`);
    };
  }

  /* ----- PC 들한테 보여 주기 ----- */
  function showLines(row) {
    const people = [[X().SEEN_ALL, '모두']].concat(
      N()
        .list('pc')
        .map(pc => [pc.id, pc.name || '(이름 없음)'])
    );
    return X()
      .boxPieces(row)
      .filter(piece => piece.key === 'pub' || piece.text)
      .map(piece => {
        const chips = people
          .map(([who, name]) => {
            const byAll = who !== X().SEEN_ALL && piece.to.includes(X().SEEN_ALL);
            return `<label class="sgpill"><input type="checkbox" ${X().seenBy(piece.to, who) ? 'checked' : ''} ${byAll ? 'disabled' : ''} data-showto="${piece.key}|${esc(who)}"><span>${esc(name)}</span></label>`;
          })
          .join('');
        return `<div class="sgshowline"><b class="small">${esc(piece.name)}</b><div class="pre small dim">${esc(piece.text)}</div><div class="sgshowto">${chips}</div></div>`;
      })
      .join('');
  }
  /* row 의 사본을 고치고, 「보여 주기」를 누르면 onSave(고친 사본) */
  function openShow(row, onSave) {
    const next = N().clone(row);
    const md = N().openModal(
      `<div class="mhead"><h2>${esc(row.n || '(이름 없음)')} — PC 들한테 보여 주기</h2>${HEAD_X}</div><p class="small dim">누구에게 어디까지 보일지 눌러서 골라요. 비밀을 보여 주면 이름 · 공개 글도 같이 보이고, 이름 · 공개 글을 끄면 비밀까지 모두 가려져요.</p><div data-showbody>${showLines(next)}</div><div class="row" style="margin-top:10px"><span class="sp"></span><button type="button" class="btn pri" data-showok>이대로 보여 주기</button></div>`
    );
    md.addEventListener('change', e => {
      const at = e.target.dataset.showto;
      if (!at) return;
      const cut = at.indexOf('|');
      X().showPiece(next, at.slice(0, cut), at.slice(cut + 1), e.target.checked);
      $('[data-showbody]', md).innerHTML = showLines(next);
    });
    $('[data-showok]', md).onclick = () => {
      N().closeModal();
      onSave(next);
    };
  }
  /* 도안 줄에 적는 「지금 보는 사람」 */
  function seenLabel(to) {
    if (to.includes(X().SEEN_ALL)) return '모두 봐요';
    const names = to.map(id => (N().data('pc', id) || {}).name).filter(Boolean);
    return names.length ? `${names.join(' · ')} 만 봐요` : 'GM 만';
  }

  window.NT_SG_BOX = { BOXES, publish, shownPlans, openTake, openGive, openShow, seenLabel };
  N().MOD.sgshow = { render };
})();
