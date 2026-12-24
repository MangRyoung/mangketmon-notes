/* 받은 그림 · 받은 곡 (12-25 망령 「4판 제작기, 세션 노트에 업로더에 있는 기능들 이식하자」).
   드롭박스 업로더가 「웹툴로 보내기」로 보낸 것은 이 브라우저의 보관함(웹툴 저장소 /oremas/js/inbox.js · OM_INBOX)에 사흘 동안 남는다.
   같은 사이트라 노트에서도 그대로 꺼내 쓴다 — 보관함 코드는 웹툴 것을 불러 쓴다.
   NT_PICIN.badge(칸, give)  그림 받는 칸 모서리에 「받은 N」 — 누르면 받은 그림이 펼쳐지고, 고른 그림을 그 칸이 받던 길(give) 그대로 넘긴다 (app.js bindDrop 이 부른다)
   NT_PICIN.songs()          받은 곡 [{title, url}] (시노비 장면표의 BGM 칸) */
'use strict';
window.NT_PICIN = (() => {
  const zones = new Map(); /* 칸 → give */
  let pop = null;
  const box = () => window.OM_INBOX;
  const pics = () =>
    box()
      ? box()
          .list('image')
          .catch(() => [])
      : Promise.resolve([]);
  const songs = () =>
    box()
      ? box()
          .list('song')
          .catch(() => [])
      : Promise.resolve([]);
  const fileOf = x => new File([x.blob], x.title + '.' + (x.blob.type || 'image/png').split('/')[1], { type: x.blob.type || 'image/png' });

  function closePop() {
    if (!pop) return;
    pop.remove();
    pop = null;
    document.removeEventListener('pointerdown', onOutside, true);
  }
  function onOutside(e) {
    if (pop && !pop.contains(e.target)) closePop();
  }
  function thumb(x, give) {
    const b = document.createElement('button');
    const im = new Image();
    b.type = 'button';
    b.title = `「${x.title}」을(를) 이 칸에 넣는다`;
    im.alt = x.title;
    im.onload = () => URL.revokeObjectURL(im.src);
    im.src = URL.createObjectURL(x.blob);
    b.append(im, Object.assign(document.createElement('small'), { textContent: x.title }));
    b.onclick = async () => {
      closePop();
      await box().remove(x.id);
      give([fileOf(x)]);
      refresh(); /* 보관함의 알림은 다른 창에만 간다 */
    };
    return b;
  }
  async function openPop(btn, give) {
    closePop();
    const list = await pics();
    if (!list.length) return refresh();
    pop = document.createElement('div');
    pop.className = 'ntinpop';
    pop.append(
      Object.assign(document.createElement('b'), { textContent: `받은 그림 ${list.length} — 이 칸에 넣을 그림을 골라요` }),
      ...list.map(x => thumb(x, give))
    );
    document.body.append(pop);
    const r = btn.getBoundingClientRect();
    pop.style.top = Math.min(r.bottom + 6, innerHeight - pop.offsetHeight - 8) + 'px';
    pop.style.left = Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)) + 'px';
    document.addEventListener('pointerdown', onOutside, true);
  }

  function paint(el, give, n) {
    let b = el.querySelector(':scope > .ntin');
    if (!n) return b && b.remove();
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.className = 'ntin';
      b.title = '받은 그림 — 드롭박스 업로더 · 포트레이트 따기에서 보낸 그림을 이 칸에 넣는다';
      b.onclick = e => {
        e.preventDefault();
        e.stopPropagation();
        openPop(b, give);
      };
      el.appendChild(b);
    }
    b.textContent = '받은 ' + n;
  }
  /* 보관함이 바뀌면(넣었거나 새로 왔거나) 화면에 남아 있는 칸의 숫자를 고친다 */
  async function refresh() {
    const n = (await pics()).length;
    for (const [el, give] of zones) {
      if (el.isConnected) paint(el, give, n);
      else zones.delete(el);
    }
  }
  function badge(el, give) {
    if (!box()) return;
    zones.set(el, give);
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    /* 칸 안을 다시 그리면 단추가 사라지므로(자르기 단추와 같다) 지켜보다가 다시 붙인다 */
    new MutationObserver(() => {
      if (!el.querySelector(':scope > .ntin')) refresh();
    }).observe(el, { childList: true });
    refresh();
  }

  /* 웹툴 보내기 창의 「세션 노트」 단추(?inbox=1)로 왔으면 어디서 넣는지 알려 준다 */
  async function hello() {
    if (!new URLSearchParams(location.search).has('inbox')) return;
    history.replaceState(null, '', location.pathname + location.hash);
    const n = (await pics()).length;
    const say = n
      ? `받은 그림 ${n}장 — 인물 · 시트 · 지도의 그림 칸 모서리 「받은 ${n}」을 눌러 넣어요`
      : '받은 그림이 없어요 (보낸 지 사흘이 지났거나 다른 브라우저예요)';
    setTimeout(() => window.NT && window.NT.toast(say), 1500);
  }
  if (box()) {
    box().onChange(refresh);
    hello();
  }
  return { badge, songs };
})();
