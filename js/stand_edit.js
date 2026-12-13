/* 스탠딩 · 표정 칸 — 그림 여러 장(끌어 놓기 · 누르기)을 표정 이름과 함께. stands[{label, src, point(보정 px), kind}] · active(기본 표정 번호).
   12-13 (웹툴 피드백) 「포켓몬처럼 누끼된 스탠딩을 넣을 수 있는 게 좋을 듯」: 학생증 창(pc_ui)에 있던 칸을 떼어 닌자 시트(sg_ui)도 같이 쓴다.
   html() = 끌어 놓을 자리 + 목록 자리, mount({box, dz, count, id, stands, active}) → { get(): {stands, active}, changed() }. 그림은 stands/<id> 로 올린다 */
'use strict';
window.NT_STAND = (() => {
  const N = () => window.NT;
  const { esc } = window.NT;
  const html = () =>
    '<div class="updz idstdz" data-stdz><b>＋ 스탠딩 · 표정 그림 올리기</b><span>여러 장 한 번에 끌어 놓기 · 누르기 — 예: 기본.png · 웃음.png · 화남.png</span></div><div class="idst" data-stbox></div>';
  function mount(o) {
    const id = o.id;
    const stands = JSON.parse(JSON.stringify(Array.isArray(o.stands) ? o.stands : []));
    let sAct = Math.max(0, Math.min(stands.length - 1, +o.active || 0));
    let stCh = false;
    const stBox = o.box;
    const stDraw = () => {
      if (!stBox) return;
      if (o.count) o.count.textContent = stands.length || '';
      stBox.innerHTML = stands.length
        ? stands
            .map(
              (
                s2,
                i
              ) => `<div class="idsc ${i === sAct ? 'on' : ''}" data-si="${i}"><button type="button" class="idscp" data-sdef="${i}" title="눌러서 기본 표정으로"><img src="${esc(s2.src)}" alt="" loading="lazy">${i === sAct ? '<span class="idscb">★ 기본</span>' : ''}</button>
   <input type="text" data-slab="${i}" value="${esc(s2.label || '')}" placeholder="표정 이름" aria-label="표정 이름">
   <div class="idscf"><select data-skind="${i}" title="웹툴 무대에 서는 모양">${[
     ['', '모양 자동'],
     ['stand', '스탠딩'],
     ['portrait', '초상 틀']
   ]
     .map(([v, n]) => `<option value="${v}" ${(s2.kind || '') === v ? 'selected' : ''}>${n}</option>`)
     .join(
       ''
     )}</select><input type="number" data-spt="${i}" value="${+s2.point || 0}" title="보정 — 위로 올릴 px (음수면 내림)" aria-label="보정"><button type="button" class="btn xs ghost danger" data-sdel="${i}" aria-label="지우기">×</button></div></div>`
            )
            .join('')
        : '<div class="small dim" style="padding:8px 2px">아직 없어요 — 없으면 웹툴은 사진(초상)으로 세워요.</div>';
    };
    if (stBox) {
      stDraw();
      N().bindDrop(
        o.dz,
        async fs => {
          let add = 0,
            rep = 0,
            bad = 0;
          for (const f of fs) {
            if (f.size > 5 * 1024 * 1024) {
              bad++;
              continue;
            }
            try {
              N().toast('올리는 중… ' + f.name);
              const u = await N().DBS().uploadImage(`stands/${id}`, f);
              const label = (f.name || '').replace(/\.[^.]+$/, '').trim() || '기본';
              const e = stands.find(x => (x.label || '') === label);
              if (e) {
                e.src = u;
                rep++;
              } else {
                stands.push({ label: label.slice(0, 40), src: u, point: 0 });
                add++;
              }
            } catch (x) {
              bad++;
            }
          }
          stCh = true;
          stDraw();
          N().toast(`스탠딩 ${add}장 추가${rep ? ` · ${rep}장 교체` : ''}${bad ? ` · ${bad}장 실패(5MB 넘거나 오류)` : ''} — 저장을 눌러야 들어가요`);
        },
        true,
        'image/png,image/webp,image/gif,image/jpeg'
      );
      stBox.addEventListener('click', e => {
        const d = e.target.closest('[data-sdef]');
        if (d) {
          sAct = +d.dataset.sdef;
          stCh = true;
          stDraw();
          return;
        }
        const x = e.target.closest('[data-sdel]');
        if (x) {
          const i = +x.dataset.sdel;
          stands.splice(i, 1);
          if (sAct > i || sAct >= stands.length) sAct = Math.max(0, sAct - 1);
          stCh = true;
          stDraw();
        }
      });
      stBox.addEventListener('input', e => {
        const t2 = e.target;
        if (t2.dataset.slab != null) {
          stands[+t2.dataset.slab].label = t2.value.slice(0, 40);
          stCh = true;
        } else if (t2.dataset.spt != null) {
          stands[+t2.dataset.spt].point = +t2.value || 0;
          stCh = true;
        }
      });
      stBox.addEventListener('change', e => {
        const t2 = e.target;
        if (t2.dataset.skind != null) {
          const s2 = stands[+t2.dataset.skind];
          if (t2.value) s2.kind = t2.value;
          else delete s2.kind;
          stCh = true;
        }
      });
    }
    const cleanSt = () =>
      stands
        .filter(x => x && /^https?:\/\//.test(String(x.src || '')))
        .map(x =>
          Object.assign(
            {
              label:
                String(x.label || '기본')
                  .trim()
                  .slice(0, 40) || '기본',
              src: x.src,
              point: +x.point || 0
            },
            x.kind ? { kind: x.kind } : {}
          )
        );
    return {
      get: () => {
        const list = cleanSt();
        return { stands: list, active: Math.max(0, Math.min(list.length - 1, sAct)) };
      },
      changed: () => stCh
    };
  }
  return { html, mount };
})();
