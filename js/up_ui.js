/* ---------- 업로더 탭 (12-25 망령 「탭 만들어서 그냥 포트 따고 bgm 올리고 할 수 있는 곳도 있어야 할거 아냐」) ----------
   웹툴 저장소의 업로더 장(/oremas/cutter/index.html?tool=notes — 포트레이트 따기 · BGM · 파일 올리기 · 받은 것)을 탭 안에 그대로 띄운다.
   화면과 동작은 그 장 한 벌(웹툴 js/cut_core.js · js/up_page.js)이고, 여기는 자리만 잡는다. 4판 제작기의 「업로더」 탭도 같은 장이다.
   노트는 화면을 그릴 때마다 본문을 새로 갈아 끼우므로, 액자는 본문 밖에 하나만 두고 본문의 빈 자리(.upslot) 위에 겹쳐 놓는다 — 자르던 그림이 다시 그리기에 날아가지 않게 */
'use strict';
(() => {
  const N = () => window.NT;
  const PAGE = '/oremas/cutter/index.html?tool=notes&v=202612250810up';
  let box = null;
  const light = () => document.documentElement.hasAttribute('data-lt');

  function build() {
    box = document.createElement('div');
    box.className = 'upwin';
    box.hidden = true;
    box.innerHTML = `<iframe title="업로더 — 포트레이트 따기 · BGM 올리기" src="${PAGE}&theme=${light() ? 'light' : 'dark'}"></iframe>`;
    document.body.appendChild(box);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    new MutationObserver(place).observe(document.body, { childList: true, subtree: true });
  }
  /* 본문에 빈 자리가 있으면 그 위에, 없으면(다른 탭) 숨긴다 */
  function place() {
    if (!box) return;
    const slot = document.querySelector('.upslot');
    box.hidden = !slot;
    if (!slot) return;
    const top = slot.getBoundingClientRect().top;
    slot.style.height = Math.max(520, window.innerHeight - (top + window.scrollY) - 12) + 'px';
    const r = slot.getBoundingClientRect();
    Object.assign(box.style, { top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px' });
  }
  function render(el) {
    el.innerHTML = '<div class="upslot"></div>';
    if (!box) build();
    requestAnimationFrame(place);
  }
  N().MOD.up = { render };
})();
