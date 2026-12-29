/* ---------- 「🎨 그림 뽑기 묶음」에서 감우에게 바로 보내기 (관리자) ----------
   12-29 망령 「이 그림 뽑기는 왜 세션노트에서 자체적으로 요청 보내는 기능 없어?」:
   글과 그림을 복사해 대화에 붙이지 않아도, 단추 하나로 감우의 프로젝트에 새 스레드가 열려 그림을 뽑는다.
   화면(여기) → Edge Function art-req → 프로젝트의 예약 작업 「세션 노트 그림 뽑기 부탁」. 진행 상황은 그 스레드가 art-req 에 적고 여기서 읽는다.
   보내기 열쇠는 서버에만 두고 화면에는 끝 4글자만 보인다. 표 · 함수: supabase/patch_2026-12-29_그림부탁.sql · supabase/functions/art-req */
'use strict';
window.NT_ART = (() => {
  const N = () => window.NT;
  const { $, esc } = window.NT;
  const TASKS_URL = 'https://claude.ai/code/routines';
  const STATE = {
    new: ['보내는 중', ''],
    sent: ['보냈어요', 'go'],
    work: ['뽑는 중', 'go'],
    done: ['다 뽑았어요', 'ok'],
    fail: ['못 했어요', 'bad']
  };
  const WHY = {
    admin: '관리자 계정으로 로그인해야 보낼 수 있어요',
    nohook: '보내기 열쇠가 아직 없어요 — 「⚙ 보내기 설정」에서 넣어 주세요',
    url: '부르는 주소가 맞지 않아요 (https://api.anthropic.com/v1/claude_code/routines/trig_…/fire 꼴)',
    key: '열쇠가 맞지 않아요 (sk-ant- 로 시작하는 글을 통째로 붙여 주세요)',
    long: '글이 너무 길어요 — 대상을 나눠서 보내 주세요',
    empty: '하나 이상 골라 주세요'
  };
  const FIRE_WHY = {
    401: '열쇠가 거절됐어요 — 「⚙ 보내기 설정」에서 새 열쇠를 넣어 주세요',
    404: '예약 작업을 찾지 못했어요 — 지워졌는지 봐 주세요',
    429: '한 시간에 보낼 수 있는 수를 넘었어요 — 조금 뒤에 다시 눌러 주세요'
  };
  const BUSY_MS = 12 * 3600 * 1000; /* 이보다 오래된 「뽑는 중」은 멈춘 것으로 보고 다시 고를 수 있게 둔다 */
  const POLL_MS = 30000;
  const MANY = 60; /* 기본이 「모두 고름」이라, 이보다 많은 장수는 한 번 물어보고 보낸다 */

  const whyText = r => FIRE_WHY[r.status] || WHY[r.why] || r.message || '알 수 없는 오류';
  const can = () => {
    const a = window.NT_ACCT && window.NT_ACCT.get();
    return !!(a && a.token && a.admin && window.NT_STORE.artReq);
  };
  const call = (act, more) => window.NT_STORE.artReq(Object.assign({ act, token: window.NT_ACCT.tok(), camp: N().ST.camp }, more));
  const isBusy = q => ['new', 'sent', 'work'].includes(q.state) && Date.now() - new Date(q.at).getTime() < BUSY_MS;
  const busyIds = list => new Set(list.filter(isBusy).flatMap(q => q.targets || []));

  /* 보내기 전에 물어볼 말 (없으면 그냥 보낸다) */
  function askText(w, list) {
    const again = busyIds(list);
    return [
      w.shots > MANY ? `고른 그림이 ${w.targets.length}칸, 모두 ${w.shots}장이에요.` : '',
      w.targets.some(t => again.has(t)) ? '이미 부탁해서 뽑는 중인 것이 섞여 있어요.' : ''
    ]
      .filter(Boolean)
      .join('\n');
  }
  function timeText(s) {
    const d = new Date(s);
    const two = n => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}.${d.getDate()} ${two(d.getHours())}:${two(d.getMinutes())}`;
  }
  function rowHtml(q) {
    const [label, cls] = STATE[q.state] || STATE.new;
    const link = /^https:\/\/claude\.ai\//.test(q.url) ? `<a class="btn xs" href="${esc(q.url)}" target="_blank" rel="noopener">스레드 열기</a>` : '';
    return `<li class="${cls}"><b class="artst">${label}</b><span class="artt">${esc(q.title)}${q.note ? `<small>${esc(q.note)}</small>` : ''}</span><time>${timeText(q.at)}</time>${link}</li>`;
  }
  function boxHtml(v) {
    const head = `<div class="arthd"><b>감우에게 보낸 부탁</b><span class="sp"></span><button type="button" class="btn xs ghost" data-art="set">⚙ 보내기 설정</button></div>`;
    if (!v.set)
      return `${head}<p class="small artneed">처음 한 번만 보내기 열쇠를 넣으면, 다음부터는 단추 하나로 가요. <button type="button" class="btn xs pri" data-art="set">열쇠 넣기</button></p>`;
    return `${head}${v.list.length ? `<ul class="artls">${v.list.map(rowHtml).join('')}</ul>` : '<p class="small dim">아직 보낸 부탁이 없어요</p>'}`;
  }

  /* ----- 보내기 설정 창 ----- */
  function setHtml(v) {
    return `<div class="mhead"><h2>⚙ 그림 부탁 보내기 설정</h2><span class="sp"></span><button class="btn ghost" data-x>닫기</button></div>
   <p class="small dim" style="margin-top:0">${v.set ? `열쇠가 들어 있어요 (…${esc(v.tail)}). 바꿀 때만 새로 넣어 주세요.` : '아직 열쇠가 없어요. 아래 순서로 한 번만 만들면 돼요.'}</p>
   <ol class="artstep"><li><a href="${TASKS_URL}" target="_blank" rel="noopener">예약 작업 화면</a>에서 「세션 노트 그림 뽑기 부탁」을 열고, 이름 옆 메뉴의 <b>Edit</b>(편집)을 눌러요.</li><li><b>Trigger</b> 줄의 <b>+</b> → <b>API</b> → <b>Generate token</b>(토큰 만들기)을 누르고 나온 글을 복사해요. 한 번만 보여요.</li><li>아래 칸에 붙여 넣고 저장해요.</li></ol>
   <label class="lbl">열쇠<input id="artKey" type="password" autocomplete="off" placeholder="sk-ant-…"></label>
   <details class="artadv"><summary>부르는 주소 (그대로 두면 돼요)</summary><input id="artUrl" type="text" autocomplete="off" value="${esc(v.url)}" aria-label="부르는 주소"></details>
   <div class="mfoot"><button class="btn pri" data-art="save">저장</button></div>`;
  }
  function openSet(view, onSaved) {
    const md = N().openModal(setHtml(view), 'artset', { stack: true });
    $('[data-art="save"]', md).addEventListener('click', async e => {
      const b = e.currentTarget;
      b.disabled = true;
      try {
        const r = await call('hook', { key: $('#artKey', md).value.trim(), url: $('#artUrl', md).value.trim() });
        if (!r.ok) throw new Error(whyText(r));
        N().toast('저장했어요 — 이제 바로 보낼 수 있어요');
        N().closeModal();
        onSaved(r);
      } catch (err) {
        N().toast(String(err.message || err));
        b.disabled = false;
      }
    });
  }

  /* 묶음 창(md)에 보낸 부탁 목록과 보내기 단추를 붙인다.
     what() = 지금 고른 것 {text, title, targets, shots} · onBusy(Set) = 이미 부탁해 둔 대상(묶음 창이 처음에 빼 준다) */
  function mount(md, what, onBusy) {
    const box = $('#awBArt', md);
    const btn = $('#awBSend', md);
    if (!can()) return;
    btn.hidden = box.hidden = false;
    let view = { set: false, list: [], url: '' };
    let timer = 0;
    const paint = v => {
      view = v;
      box.innerHTML = boxHtml(v);
      clearTimeout(timer);
      if (v.list.some(isBusy)) timer = setTimeout(load, POLL_MS);
    };
    async function load() {
      if (!md.isConnected) return false;
      try {
        const r = await call('get');
        if (!r.ok) throw new Error(whyText(r));
        paint(r);
        return true;
      } catch (err) {
        box.innerHTML = `<p class="small dim">보낸 부탁을 읽지 못했어요: ${esc(err.message || err)}</p>`;
        return false;
      }
    }
    async function send() {
      const w = what();
      if (!w.targets.length) return N().toast(WHY.empty);
      if (!view.set) return openSet(view, paint);
      const ask = askText(w, view.list);
      if (ask && !(await N().confirmBox(ask + '\n이대로 보낼까요?', '보내기'))) return;
      btn.disabled = true;
      try {
        const r = await call('send', w);
        N().toast(r.ok ? '감우에게 보냈어요 — 새 스레드에 뜨는 「PC 연결」만 한 번 허락해 주세요' : '보내지 못했어요 — ' + whyText(r));
        await load();
      } catch (err) {
        N().toast('보내지 못했어요 — ' + (err.message || err));
      }
      btn.disabled = false;
    }
    btn.addEventListener('click', send);
    box.addEventListener('click', e => {
      if (e.target.closest('[data-art="set"]')) openSet(view, paint);
    });
    load().then(ok => ok && onBusy(busyIds(view.list)));
  }
  return { mount };
})();
