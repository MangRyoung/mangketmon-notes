/* ---------- 로그 탭 「🔗 로그방」 (GM) ----------
   12-25 망령 「로그 등록할 때 로그방에도 파일 같이 올라가게」:
   새 로그가 보관소에 올라가면 정리기가 원본 파일을 디스코드 로그방에도 올린다(logtool/discord-addon.html roomSend → Edge Function log-room).
   여기는 그 로그방(디스코드 웹후크 · 스레드 · 켬/끔)을 정하는 창이다. 웹후크 주소는 서버에만 두고 화면에는 끝 4글자만 보인다.
   표 · 함수: supabase/patch_2026-12-25_로그방.sql · supabase/functions/log-room */
'use strict';
(() => {
  const N = () => window.NT;
  const { $, esc } = window.NT;
  const store = () => window.NT_STORE;
  const WHY = { gm: 'GM 만 보낼 수 있어요', nohook: '웹후크 주소가 아직 없어요' };
  const DC_CODE = {
    10003: '스레드를 찾지 못했어요 (스레드 링크를 다시 확인해 주세요)',
    10015: '웹후크가 없어졌어요 (디스코드에서 다시 만들어 붙여 주세요)'
  };

  function button() {
    return '<button class="btn sm ghost" data-lg="room" title="새 로그를 보관소에 올릴 때 파일이 같이 올라갈 디스코드 로그방 (GM)">🔗 로그방</button>';
  }
  function stateLine(h) {
    if (!h.set) return '아직 이어진 로그방이 없어요. 아래에 웹후크 주소를 붙여 넣어 주세요.';
    const whose = h.own ? '이 캠페인에만 정해 둔 로그방' : '모든 캠페인이 같이 쓰는 로그방';
    return `웹후크가 이어져 있어요 (…${esc(h.tail)}) · ${whose} · ${h.on ? '켜짐' : '꺼짐'}`;
  }
  function bodyHtml(h) {
    return `<p class="small dim">${stateLine(h)}</p>
   <label class="lbl">웹후크 주소 <small>${h.set ? '바꿀 때만 적어요 (비워 두면 그대로)' : '디스코드 로그방 채널 → 채널 편집 → 연동 → 웹후크 → 새 웹후크 → 「웹후크 URL 복사」'}</small><input id="lgrUrl" type="text" autocomplete="off" placeholder="https://discord.com/api/webhooks/…"></label>
   <label class="lbl">스레드 링크 <small>채널 안의 스레드로 보낼 때만 (비우면 채널 본문)</small><input id="lgrTh" type="text" autocomplete="off" value="${esc(h.thread || '')}" placeholder="https://discord.com/channels/…/…"></label>
   <label class="chk"><input type="checkbox" id="lgrOn" ${h.on || !h.set ? 'checked' : ''}> 새 로그를 올릴 때 로그방에도 파일 올리기</label>
   <label class="chk"><input type="checkbox" id="lgrAll" ${h.own ? '' : 'checked'}> 다른 캠페인도 이 로그방을 쓰기 <small class="dim">(끄면 이 캠페인에만)</small></label>
   <p class="small dim">정리기에서 새로 넣어 보관소에 올라간 로그와 웹툴에서 저장해 보낸 로그가 한 번씩 올라가요. 디스코드에서 받아 온 로그와 예전 로그는 다시 올리지 않아요.</p>`;
  }
  function footHtml(h) {
    return `<button class="btn pri" data-a="save">저장</button>${h.set ? '<button class="btn" data-a="test" title="로그방에 시험 글을 한 줄 보내요">시험 보내기</button><button class="btn ghost" data-a="cut">끊기</button>' : ''}`;
  }
  function paint(md, h) {
    $('.lgr-body', md).innerHTML = bodyHtml(h);
    $('.mfoot', md).innerHTML = footHtml(h);
  }
  async function save(md, cut) {
    const ST = N().ST;
    const url = cut ? '' : $('#lgrUrl', md).value.trim() || null;
    const h = await store().logHookPut(ST.camp, ST.secret, url, $('#lgrTh', md).value, $('#lgrOn', md).checked, $('#lgrAll', md).checked);
    paint(md, h);
    N().toast(cut ? '로그방을 끊었어요' : '저장했어요');
  }
  async function test() {
    const ST = N().ST;
    const r = await store().logHookTest(ST.camp, ST.secret);
    if (r.ok) return N().toast('로그방에 시험 글을 보냈어요 — 디스코드에서 확인해 주세요');
    N().toast('보내지 못했어요 — ' + (WHY[r.why] || DC_CODE[r.code] || r.message || '오류 ' + (r.status || '')));
  }
  async function onClick(md, e) {
    const b = e.target.closest('[data-a]');
    if (!b || b.disabled) return;
    b.disabled = true;
    try {
      if (b.dataset.a === 'test') await test();
      else await save(md, b.dataset.a === 'cut');
    } catch (err) {
      N().toast(String((err && err.message) || err));
    }
    b.disabled = false;
  }
  async function open() {
    if (!N().gm()) return;
    const md = N().openModal(
      '<div class="mhead"><h2>🔗 디스코드 로그방</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div><div class="lgr-body" style="display:flex;flex-direction:column;gap:10px" data-nodirty><span class="lg-spin"></span>불러오는 중…</div><div class="mfoot"></div>',
      'lgroom'
    );
    md.addEventListener('click', e => onClick(md, e));
    try {
      paint(md, await store().logHookGet(N().ST.camp, N().ST.secret));
    } catch (err) {
      $('.lgr-body', md).textContent = '로그방 설정을 읽지 못했어요: ' + ((err && err.message) || err);
    }
  }
  N().MOD.logsRoom = { button, open };
})();
