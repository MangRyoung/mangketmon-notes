/* ---------- 저장된 AI 키 빌려 쓰기 (GM) ----------
   12-23 망령 「각성체 원전 요청도 그 키 써서 보낼 수 있게」: 로그 정리기 「AI → 설정」에 넣어 둔 키를 노트의 다른 화면도 쓴다.
   키와 부르기는 정리기 안에만 있다 — 정리기를 숨은 창으로 열어 logtool/tidy-addon.html 의 MTL_TIDY 를 부르고, 노트로 키를 꺼내 오지 않는다.
   쓰는 쪽(who)이 여럿이어도 숨은 창은 하나고, 다 놓으면 지운다(설정에서 키를 바꾼 뒤 다시 읽도록). */
'use strict';
window.NT_AIKEY = (() => {
  const N = () => window.NT;
  const users = new Set();
  let frame = null;
  let opening = null;

  async function openFrame() {
    const f = document.createElement('iframe');
    f.title = '로그 정리 도우미';
    f.style.cssText = 'position:fixed;left:-9999px;top:0;width:900px;height:600px;border:0;opacity:0;pointer-events:none';
    f.src = N().MOD.logs.toolUrl('');
    frame = f;
    await new Promise((res, rej) => {
      f.onload = res;
      setTimeout(() => rej(new Error('정리기가 열리지 않았어요')), 60000);
      document.body.appendChild(f);
    });
    const tool = f.contentWindow.MTL_TIDY;
    if (!tool) throw new Error('정리기를 준비하지 못했어요 — 새로 고친 뒤 다시 눌러 주세요');
    await tool.unlocked;
    return tool;
  }
  function drop() {
    if (frame) frame.remove();
    frame = opening = null;
  }
  async function open(who) {
    users.add(who);
    if (!opening) opening = openFrame();
    try {
      return await opening;
    } catch (e) {
      drop();
      throw e;
    }
  }
  function close(who) {
    users.delete(who);
    if (!users.size) drop();
  }

  /* 키가 잠겼거나 없을 때 보여 줄 안내 (쓸 수 있으면 빈 글) */
  function noteHtml(tool) {
    const st = tool.state();
    if (st.locked)
      return '<form class="lga-lock"><span>기억해 둔 AI 키가 잠겨 있어요</span><input type="password" autocomplete="off" placeholder="잠금 암호"><button class="btn sm pri">풀고 시작</button></form>';
    if (!st.text)
      return '<p class="lga-note bad">글 AI 키가 없어요. 정리기의 「AI → 설정」에 키를 넣고 「기억하기」를 켜 주세요. <button type="button" class="btn xs" data-a="tool">정리기 열기</button></p>';
    return '';
  }
  /* 안내의 잠금 암호 칸 → 풀렸으면 true */
  async function unlock(tool, form) {
    const pw = form.querySelector('input').value;
    if (!pw) return false;
    try {
      await tool.unlock(pw);
      return true;
    } catch (e) {
      N().toast('암호가 맞지 않아요');
      return false;
    }
  }
  function settings(who) {
    close(who);
    N().closeModal();
    N().MOD.logs.openTool('');
  }
  return { open, close, noteHtml, unlock, settings };
})();
