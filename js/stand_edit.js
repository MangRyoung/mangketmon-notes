/* 스탠딩 · 표정 칸 — 그림 여러 장(끌어 놓기 · 누르기)을 표정 이름과 함께. stands[{label, src, point(보정 px), kind}] · active(기본 표정 번호).
   12-13 (웹툴 피드백) 「포켓몬처럼 누끼된 스탠딩을 넣을 수 있는 게 좋을 듯」: 학생증 창(pc_ui)에 있던 칸을 떼어 닌자 시트(sg_ui)도 같이 쓴다.
   html() = 끌어 놓을 자리 + 목록 자리, mount({box, dz, count, id, stands, active}) → { get(): {stands, active}, changed() }. 그림은 stands/<id> 로 올린다 */
'use strict';
window.NT_STAND = (() => {
  const N = () => window.NT;
  const SO = () => window.OM_STANDS; /* 순서 · 복장 — 제작기 저장소의 js/stands.js 를 그대로 */
  const { esc } = window.NT;
  const html = () =>
    '<div class="updz idstdz" data-stdz><b>＋ 스탠딩 · 표정 그림 올리기</b><span>여러 장 한 번에 끌어 놓기 · 누르기 — 예: 기본.png · 웃음.png · 화남.png</span></div><div data-stbox></div>';
  const KINDS = [
    ['', '모양 자동'],
    ['stand', '스탠딩'],
    ['portrait', '초상 틀']
  ];
  const kindOptions = kind => KINDS.map(([v, n]) => `<option value="${v}" ${(kind || '') === v ? 'selected' : ''}>${n}</option>`).join('');
  function cardHtml(key, state, s, i) {
    const on = i === state.active;
    return `<div class="idsc ${on ? 'on' : ''}" ${SO().cardAttr(key, state, i)}><button type="button" class="idscp" data-ofpic data-sdef="${i}" title="눌러서 기본 표정으로"><img src="${esc(s.src)}" alt="" loading="lazy">${on ? '<span class="idscb">★ 기본</span>' : ''}</button>
   ${SO().tools(key, state, i)}
   <input type="text" data-slab="${i}" value="${esc(s.label || '')}" placeholder="표정 이름" aria-label="표정 이름">
   <div class="idscf"><select data-skind="${i}" title="웹툴 무대에 서는 모양">${kindOptions(s.kind)}</select><input type="number" data-spt="${i}" value="${+s.point || 0}" title="보정 — 위로 올릴 px (음수면 내림)" aria-label="보정"><button type="button" class="btn xs ghost danger" data-sdel="${i}" aria-label="지우기">×</button></div></div>`;
  }
  /* 저장할 모양으로: 그림 주소가 있는 칸만, 아는 값만 */
  const clean = stands =>
    stands
      .filter(x => x && /^https?:\/\//.test(String(x.src || '')))
      .map(x => {
        const label = String(x.label || '기본')
          .trim()
          .slice(0, 40);
        return Object.assign({ label: label || '기본', src: x.src, point: +x.point || 0 }, x.kind ? { kind: x.kind } : {}, SO().extra(x));
      });
  /* 여러 장 올리기 — 보고 있는 복장으로 들어간다. 올린 뒤의 {stands, active} 를 돌려준다 */
  async function uploadAll(files, id, key, getState) {
    let add = 0;
    let rep = 0;
    let bad = 0;
    let state = getState();
    for (const f of files) {
      if (f.size > 5 * 1024 * 1024) {
        bad++;
        continue;
      }
      try {
        N().toast('올리는 중… ' + f.name);
        const src = await N().DBS().uploadImage(`stands/${id}`, f);
        const label = (f.name || '').replace(/\.[^.]+$/, '').trim() || '기본';
        state = SO().put(state, { label: label.slice(0, 40), src, point: 0 }, SO().uploadTo(key, state));
        if (state.rep) rep++;
        else add++;
      } catch (x) {
        bad++;
      }
    }
    N().toast(`스탠딩 ${add}장 추가${rep ? ` · ${rep}장 교체` : ''}${bad ? ` · ${bad}장 실패(5MB 넘거나 오류)` : ''} — 저장을 눌러야 들어가요`);
    return state;
  }
  function mount(o) {
    const id = o.id;
    const key = 'nt:' + id;
    const stands = JSON.parse(JSON.stringify(Array.isArray(o.stands) ? o.stands : []));
    let state = { stands, active: Math.max(0, Math.min(stands.length - 1, +o.active || 0)) };
    let touched = false;
    const box = o.box;
    const draw = () => {
      if (o.count) o.count.textContent = state.stands.length || '';
      box.innerHTML = state.stands.length
        ? `${SO().bar(key, state)}<div class="idst">${SO().grid(key, state, (s, i) => cardHtml(key, state, s, i))}</div>`
        : '<div class="small dim" style="padding:8px 2px">아직 없어요 — 없으면 웹툴은 사진(초상)으로 세워요.</div>';
    };
    /* 다시 그려도 보던 자리가 그대로이게 */
    const redraw = () => {
      const top = (box.querySelector('.idst') || {}).scrollTop || 0;
      draw();
      const grid = box.querySelector('.idst');
      if (grid) grid.scrollTop = top;
    };
    const change = next => {
      state = { stands: next.stands, active: next.active };
      touched = true;
      redraw();
    };
    const setValue = (i, value) => {
      Object.assign(state.stands[i], value);
      touched = true;
    };
    if (box) {
      SO().forget(key);
      draw();
      N().bindDrop(o.dz, async files => change(await uploadAll(files, id, key, () => state)), true, 'image/png,image/webp,image/gif,image/jpeg');
      SO().bind(box, { key, get: () => state, set: change, redraw, toast: t => N().toast(t) });
      box.addEventListener('click', e => {
        const pic = e.target.closest('[data-sdef]');
        if (pic) return change({ stands: state.stands, active: +pic.dataset.sdef });
        const del = e.target.closest('[data-sdel]');
        if (del) change(SO().remove(state, +del.dataset.sdel));
      });
      box.addEventListener('input', e => {
        const { slab, spt } = e.target.dataset;
        if (slab != null) setValue(+slab, { label: e.target.value.slice(0, 40) });
        else if (spt != null) setValue(+spt, { point: +e.target.value || 0 });
      });
      box.addEventListener('change', e => {
        const { skind } = e.target.dataset;
        if (skind != null) setValue(+skind, { kind: e.target.value });
      });
    }
    return {
      get: () => {
        const list = clean(state.stands);
        return { stands: list, active: Math.max(0, Math.min(list.length - 1, state.active)) };
      },
      changed: () => touched
    };
  }
  return { html, mount };
})();
