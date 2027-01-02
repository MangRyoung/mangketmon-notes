/* ---------- 방 프로필 이미지 창 — 01-02 망령 「지도가 아니라 프로필 이미지를 따로 넣어둘 수도 있게 하자」 ----------
   첫 화면의 방 카드에서 바로 넣고 바꾸고 뺀다(그 방의 GM 만). 자리는 설정 탭의 「프로필 이미지」와 같은 캠페인 설정 cover,
   보일 높이는 coverY(0 위 ~ 100 아래, 없으면 가운데). 올리기는 「저장」을 눌렀을 때만 한다. */
window.NT_LOBBYPIC = (() => {
  const N = () => window.NT;
  const MIDDLE = 50;
  const UPPER = 20;
  const savedSecret = id => {
    try {
      return localStorage.getItem('nt_sec_' + id) || '';
    } catch (e) {
      return '';
    }
  };
  /* 그 방에 쓸 열쇠: GM 계정이면 로그인 표, 아니면 이 브라우저에 있는 비밀구 */
  function secretOf(id) {
    const role = window.NT_ACCT && NT_ACCT.tok() ? NT_ACCT.roleOf(id) : null;
    return role && role.role === 'gm' ? 'u:' + NT_ACCT.tok() : savedSecret(id);
  }
  const canEdit = id => !!secretOf(id);
  const yOf = data => (Number.isFinite(data.coverY) ? data.coverY : MIDDLE);

  function boxHtml(c, data) {
    return `<div class="mhead"><h2>프로필 이미지</h2><span class="sp"></span><button type="button" class="btn ghost sm" data-x>닫기</button></div>
   <p class="small dim">「${N().esc(c.name || '이름 없음')}」 카드에 보일 그림이에요. 넣지 않으면 공개된 지도나 PC 얼굴이 대신 나와요.</p>
   <div class="updz lb-drop" id="lpDrop" data-cut="프로필 이미지" tabindex="0"><div class="pv"></div><b>＋ 그림 고르기</b><span>끌어다 놓거나 붙여 넣어도 돼요</span></div>
   <label class="lb-range" id="lpRange">보일 높이<input type="range" id="lpY" min="0" max="100" value="${yOf(data)}"></label>
   <div class="row lb-picacts"><button type="button" class="btn sm ghost" id="lpOff">그림 빼기</button><span class="sp"></span><button type="button" class="btn pri" id="lpOk">저장</button></div>`;
  }
  /* 세로로 긴 그림은 얼굴이 위쪽에 있으니 위쪽부터 보인다 */
  async function startY(file) {
    try {
      const bmp = await createImageBitmap(file);
      const tall = bmp.height > bmp.width;
      bmp.close();
      return tall ? UPPER : MIDDLE;
    } catch (e) {
      return MIDDLE;
    }
  }
  async function open(c, onSaved) {
    const { $, DBS, toast, cssu, openModal, closeModal, bindDrop, upload } = N();
    const secret = secretOf(c.id);
    const role = await DBS()
      .whoami(c.id, secret)
      .catch(() => null);
    if (role !== 'gm') return toast('이 방의 GM 만 바꿀 수 있어요');
    const data = c.data || {};
    const pick = { file: null, url: data.cover || '' };
    const box = openModal(boxHtml(c, data), 'lb-picmodal');
    const slider = $('#lpY', box);
    const draw = () => {
      const pv = $('#lpDrop .pv', box);
      pv.style.backgroundImage = pick.url ? `url('${cssu(pick.url)}')` : '';
      pv.style.backgroundPosition = `50% ${slider.value}%`;
      $('#lpRange', box).hidden = !pick.url;
      $('#lpOff', box).disabled = !pick.url;
    };
    const dropBlob = () => {
      if (pick.file) URL.revokeObjectURL(pick.url);
      pick.file = null;
    };
    draw();
    slider.oninput = draw;
    bindDrop($('#lpDrop', box), async files => {
      dropBlob();
      pick.file = files[0];
      pick.url = URL.createObjectURL(files[0]);
      slider.value = await startY(files[0]);
      draw();
    });
    $('#lpOff', box).onclick = () => {
      dropBlob();
      pick.url = '';
      draw();
    };
    box.parentElement.addEventListener('nt:close', dropBlob);
    $('#lpOk', box).onclick = async e => {
      const ok = e.currentTarget;
      ok.disabled = true;
      try {
        const cover = pick.file ? await upload(pick.file, 'wide', 'cover', c.id) : pick.url;
        const patch = { cover: cover || null, coverY: cover ? +slider.value : null };
        const saved = await DBS().campPatch(c.id, secret, patch, null);
        c.data = saved || { ...data, ...patch };
        closeModal();
        toast(cover ? '프로필 이미지를 바꿨어요' : '프로필 이미지를 뺐어요');
        onSaved();
      } catch (err) {
        ok.disabled = false;
        toast('저장 실패: ' + err.message);
      }
    };
  }
  return { open, canEdit, yOf };
})();
