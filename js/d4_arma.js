/* ---------- D&D 4판 아르마 (12-19 망령 「제작기/세션노트에서 추가, 편집이 쉬웠으면 · PC들 UI에서 뭘 착용했는지 보기도 편하고」) ----------
   아르마 = 「운명의 대투기장」의 장비 카드. 무기 · 갑옷 · 목과 따로 슬롯에 낀다. 원본은 4판 제작기의 하우스룰 문서(kind dnd4e_house, id ID_HOUSE_ARMA_…).
   · 낀 것: 시트 요약 sum.arma {max, used, add, list[{id, n 이름, p 부위, s 슬롯, t 한 줄 효과, i 그림 주소}]} — 캐릭터 카드 · 시트 전투 칸 · 한 장 요약에 보인다.
     끼고 빼기는 제작기 시트(「시트 고치기」)에서 — 수치 · 파워가 같이 붙고 떨어진다.
   · 목록(GM 만): 보물 화면 아래. 새로 만들기 · 고치기는 노트 안의 제작기 창(?arma=…), 저장하면 다시 읽는다. */
'use strict';
(() => {
  const N = () => window.NT;
  const D = () => window.NT_D4;
  const { esc } = window.NT;
  const KIND = 'dnd4e_house';
  const M = { list: null, loading: null, err: '' };

  async function pull() {
    const docs = await N().DBS().makerDocs(KIND);
    M.list = docs
      .filter(x => /^ID_HOUSE_ARMA_/.test(x.id) && x.data && x.data.el)
      .map(x => Object.assign({}, x.data.el, { set: x.data.set || '' }))
      .sort((a, b) => (a.n < b.n ? -1 : 1));
    M.err = '';
  }
  function load(force) {
    if (M.loading) return M.loading;
    if (M.list && !force) return Promise.resolve();
    M.loading = pull()
      .catch(e => {
        M.err = e.message;
        M.list = M.list || [];
      })
      .then(() => {
        M.loading = null;
      });
    return M.loading;
  }
  /* 이 캠페인의 메이킹 세팅 것 + 모든 세팅 공통 */
  const mine = () => (M.list || []).filter(e => !e.set || !D().campSet() || e.set === D().campSet());
  const partOf = e => {
    const p = String((e.sp || {})['부위'] || '').trim();
    return p === '없음' ? '' : p;
  };
  const part = p => `<span class="d4ar-p">${esc(p || '부위 없음')}</span>`;
  /* 12-19 그림: 제작기 저장소 그림(img/arma/…)은 제작기 주소 기준, GM 이 올린 것은 그림 저장소 주소 그대로 */
  const picUrl = u => (u && /^img\//.test(u) ? D().URL4 + u : u || '');
  const pic = (u, cls) => (u ? `<img class="${cls}" src="${esc(picUrl(u))}" alt="" loading="lazy">` : '');

  /* ----- 낀 것 (시트 요약) ----- */
  const wornOf = s => (s && s.arma) || null;
  function wornBox(s, can, id) {
    const A = wornOf(s);
    if (!A) return '';
    const rows = A.list
      .map(x => `<li>${pic(x.i, 'd4ar-i')}${part(x.p)}<div><b>${esc(x.n)}</b>${x.t ? `<small>${esc(x.t)}</small>` : ''}</div></li>`)
      .join('');
    const edit = can
      ? `<button type="button" class="btn xs" data-d4="editsheet" data-id="${esc(id)}" title="제작기 시트의 아르마 칸에서 끼고 빼요">끼고 빼기</button>`
      : '';
    return `<section class="d4box"><h3>아르마 <small>${A.used} / ${A.max} 슬롯</small>${edit}</h3><ul class="d4ars">${rows}</ul></section>`;
  }
  /* 캐릭터 카드의 한 줄 */
  function chips(s) {
    const A = wornOf(s);
    if (!A) return '';
    return `<div class="d4ar-chips" title="아르마 ${A.used} / ${A.max} 슬롯">${A.list.map(x => `<span>${pic(x.i, 'd4ar-ic')}${esc(x.n)}</span>`).join('')}</div>`;
  }

  /* ----- 목록 (GM) ----- */
  /* 제작기가 적어 둔 아이템 파워 글(「Power (Encounter): Minor Action. 효과」)을 한국어 한 줄로 — 제작기 js/arma.js 의 USES · ACTS 와 같은 이름 */
  const PW_KO = {
    'Encounter': '조우',
    'Daily': '일일',
    'At-Will': '무한',
    'Minor Action': '간략',
    'Standard Action': '표준',
    'Move Action': '이동',
    'Free Action': '자유',
    'Immediate Interrupt': '즉각 간섭',
    'Immediate Reaction': '즉각 대응',
    'No Action': '행동 없음'
  };
  const powerKo = text =>
    String(text || '').replace(/Power \(([^)]*)\):\s*([A-Za-z ]+?)\.\s*/g, (m, use, act) => `${PW_KO[use] || use} · ${PW_KO[act] || act} — `);
  function effect(e) {
    const sp = e.sp || {};
    return [sp['Property'], powerKo(sp['Power']), sp['Special']].filter(Boolean).join(' · ');
  }
  function row(e) {
    const sp = e.sp || {};
    const bits = [
      +sp['슬롯'] === 1 || sp['슬롯'] == null ? '' : '슬롯 ' + sp['슬롯'],
      sp['장비 조건'] ? '조건: ' + sp['장비 조건'] : '',
      e.set ? '' : '모든 세팅 공통'
    ].filter(Boolean);
    return `<li class="d4lt" data-id="${esc(e.id)}">${pic(e.img, 'd4ar-i')}${part(partOf(e))}<div><b>${esc(e.n)}</b>${bits.length ? `<small>${esc(bits.join(' · '))}</small>` : ''}${effect(e) ? `<p>${esc(effect(e))}</p>` : ''}</div><span class="ac"><button type="button" class="btn xs ghost" data-ar="edit">고치기</button></span></li>`;
  }
  function gmBox() {
    if (!N().gm()) return '';
    if (!M.list) {
      load().then(() => N().render());
      return `<section class="d4box"><h3>아르마</h3><p class="dim small">읽는 중…</p></section>`;
    }
    const L = mine();
    const body = L.length
      ? `<ul class="d4lts">${L.map(row).join('')}</ul>`
      : `<p class="dim small">${M.err ? '읽지 못했어요: ' + esc(M.err) : '아직 아르마가 없어요. 만들면 PL 이 제작기 시트의 아르마 칸에서 낄 수 있어요.'}</p>`;
    return `<section class="d4box d4ar-gm"><h3>아르마 <small>${L.length} · <span class="visb gm">🔒 GM</span></small><button type="button" class="btn xs pri" data-ar="new">＋ 아르마</button></h3>${body}</section>`;
  }
  function open(id) {
    const set = D().campSet();
    window.NT_D4F.open({
      title: id ? '아르마 고치기' : '새 아르마',
      q: `?arma=${encodeURIComponent(id || 'new')}&set=${encodeURIComponent(set)}`,
      gone: true
    });
  }
  /* 보물 화면이 부른다: 눌린 것이 아르마 단추면 true */
  function click(e) {
    const b = e.target.closest('[data-ar]');
    if (!b) return false;
    const li = b.closest('[data-id]');
    open(b.dataset.ar === 'edit' && li ? li.dataset.id : '');
    return true;
  }
  window.NT_D4F.on(KIND, async () => {
    await load(true);
    N().render();
  });
  window.NT_D4ARMA = { wornBox, chips, gmBox, click };
})();
