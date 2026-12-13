/* ---------- 아컴호러 연결 줄 (12-09 망령 「DB 는 거기 두되, 세션 노트 가서 방별로 편하게 제작」 · 「얘네도 저장소는 분리해 둬야 한다」) ----------
   룰 시스템이 「아컴호러」인 캠페인의 화면 다섯(mkpc 조사자 시트 · mkteam 파티 · mkcustom 커스텀 조사자 · mkrec 결과 기록지 · mkscen 아컴 시나리오)은
   이 저장소에 코드가 없다 — 망캄호러 저장소(MangRyoung/mangkham-horror)의 notes/embed.js 를 불러 본문 칸에 붙인다.
   판 번호는 그쪽 version.json 을 읽어 따라가므로, 망캄호러만 고쳤을 때 여기는 올릴 것이 없다.
   문서가 어디에 저장되는지(자리 문서 pc.mkh · mkhi · mkhc · mkhs · mkhr)는 그쪽 notes/store.js 머리글에 적혀 있다. */
'use strict';
(() => {
  const N = () => window.NT;
  const BASE = '/mangkham-horror/';
  const VIEWS = ['mkpc', 'mkteam', 'mkcustom', 'mkrec', 'mkscen'];
  let loading = null;
  function addScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = () => reject(new Error('망캄호러 화면을 불러오지 못했어요.'));
      document.head.appendChild(script);
    });
  }
  async function loadEmbed() {
    const response = await fetch(BASE + 'version.json', { cache: 'no-store' });
    const { v } = await response.json();
    await addScript(`${BASE}notes/embed.js?v=${v}`);
  }
  function render(el, view) {
    if (window.MKH && window.MKH.notes) return window.MKH.notes.mount(el, view);
    el.innerHTML = '<div class="empty">아컴호러 화면을 불러오는 중…</div>';
    if (!loading) {
      loading = loadEmbed().then(
        () => N().render(),
        error => {
          loading = null;
          N().toast(error.message);
        }
      );
    }
  }
  VIEWS.forEach(view => {
    N().MOD[view] = { render: el => render(el, view) };
  });
})();
