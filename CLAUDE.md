# CLAUDE.md — 망켓몬 세션 노트 저장소

- 사용자에게는 한국어로 답한다.
- 원본은 이 저장소다. 고친 것은 직접 push 하고, 끝나면 알짜 작업 노트에 남긴다.

## 코드 지침 (2026-11-26 망령 「앞으로 수정할 때 코드가 난잡해지지 않게」)

코드 정리(죽은 것 걷기 → 한 줄 함수 풀기 → 큰 파일 나누기)를 2026-11-26 에 마쳤다. 그 모양을 지키는 약속이다. **고치기 전에 읽고, push 전에 아래 「push 전 점검」을 그대로 한다.**

### 쓰는 모양
1. **한 줄에 한 문장.** 함수 하나를 한 줄에 몰아 쓰지 않는다. 들여쓰기 2칸 · 작은따옴표 · 줄 너비 150 (`.prettierrc.json`). 새로 쓴 코드도 같은 모양으로 쓰고, push 전에 `npx prettier@3.8.1 --check .` 가 통과해야 한다. (12-23: 판을 3.8.1 로 못 박았다 — `prettier@3` 만 쓰면 새 판이 나올 때마다 안 건드린 파일의 줄 바꿈이 달라진다. 판을 올릴 때는 다섯 저장소를 같이 올리고 정렬만 한 커밋을 따로 낸다)
2. **함수는 한 가지 일만.** 화면 두 장(100줄쯤)을 넘기면 이름 붙은 작은 함수로 나눈다. 이미 큰 함수(`openAttack` 등)에 기능을 더할 때는 그 안에 줄을 보태지 말고, 새 함수를 만들어 부른다.
3. **같은 일을 하는 코드는 한 벌만.** 새로 만들기 전에 저장소 전체(다른 도구 저장소도)에서 같은 기능을 검색한다. 글을 읽어 판정하는 것(조건 · 계기 · 분수 · 배율)은 **표 하나 + 판정 함수 하나**로 둔다(본보기: fx 의 `PRE_COND` · `FRAC`, battle_ui 의 `TURN_PRE` · `TURN_DID`). 새 경우가 생기면 표에 줄을 더한다 — 정규식을 함수 안에 또 박지 않는다.
4. **죽은 코드를 남기지 않는다.** 옛 판을 `…Old` 로 바꿔 두거나 주석으로 막아 두지 않는다(git 에 남아 있다). 안 쓰게 된 함수 · 상수 · 인자는 그 커밋에서 지운다. `npx eslint@9 js` 의 「never used」 가 새로 생기면 안 된다.
5. **결정 주석은 함수(또는 표) 위에.** `/* 11-26 망령 「…」: 무엇을 왜 */` 꼴로 한두 줄. 코드 줄 끝에 길게 달지 않는다. 결정 주석은 지우지 않는다(그 코드가 통째로 사라질 때만 같이 사라진다).
6. **이름은 뜻이 보이게.** 맨 위 층 함수 · 상수는 한두 글자 이름을 새로 만들지 않는다. 같은 파일 같은 층에 같은 이름을 두 번 선언하지 않는다(뒤의 것이 앞의 것을 덮는다 — 11-26 `EVM.pot` 사고).
7. **기능 고치기와 정리를 한 커밋에 섞지 않는다.** 정리 커밋은 「동작 그대로」여야 하고, 그렇다고 커밋 글에 적는다.
8. **태그 속 처리기(`onclick=` · `onerror=` …)와 줄 안 `<script>` 를 쓰지 않는다**(12-29 망령 「제작물들 보안조치를 전체적으로 검토하자고」). `js/csp.js` 가 막아서 돌지 않는다 — `data-…` 를 달고 js 에서 addEventListener 로 듣는다. 바깥 주소의 js 를 새로 부르면 `js/csp.js` 의 `FROM` 에 더한다. CSP 를 `index.html` 에 `<meta>` 로 바로 적지 않는다(js 를 미리 못 받아 첫 화면이 몇 배 느려진다).

### 큰 파일은 조각에서 고친다
- (이 저장소엔 아직 조각이 없다 — 생기면) 조각으로 나눈 파일은 **조각 폴더에서 고치고** `node tools/parts.js` 로 합친 파일을 다시 만든다. **합친 파일을 직접 고치지 않는다**(다음에 만들 때 사라진다). 첫 줄에 「⚠ 만들어지는 파일」 이라고 적혀 있다.
- 조각은 이름 순서대로 그대로 이어 붙을 뿐이다. 조각 하나는 온전한 js 가 아닐 수 있다(문법 확인은 합친 파일로). 문장 중간에서 조각을 가르지 않는다.
- 조각 첫 줄의 `── 조각 이름.js — 설명 ──` 주석은 지우지 않는다. 새 영역이 생기면 번호 붙은 새 조각을 만든다(한 조각이 4,000줄을 넘기면 가른다).
- 합친 파일을 통째로 정렬했을 때만 `node tools/parts.js --split` 으로 조각에 되돌린다.

### push 전 점검 (차례대로)
1. `node tools/parts.js` (조각이 있는 저장소) → `node tools/parts.js --check`
2. 바뀐 js 마다 `node --check`
3. `npx prettier@3.8.1 --check .` · `npx eslint@9 js` (새 경고 없음)
4. 배틀 · 효과 엔진 · 제작기 fx 를 건드렸으면 시뮬 대조: 고치기 전 · 후를 같은 씨앗으로 돌려 결과가 같은지(정리일 때) 또는 뜻한 대로만 달라졌는지(기능일 때). **시뮬은 저장소 밖에 복사해서 돌린다** — `sim/records` · `sim/report` 가 딸려 올라가지 않게.
5. 바뀐 파일의 판 번호(`?v=`)를 올린다(아래 「판 번호 자리」).
6. push → 라이브에서 데스크톱 · 모바일 둘 다 확인(콘솔 오류 없음 · 고친 화면을 실제로 열어 봄). 새 기능이면 방 시험까지.

### 이 저장소(세션 노트)에서 걸리는 것
- 조각으로 나눈 파일은 아직 없다(가장 큰 파일이 4,000줄쯤 — 넘기면 웹툴 · 제작기의 `tools/parts.js` 방식으로).
- **판 번호 자리**: `index.html` 의 `?v=숫자`(1씩 올린다) 와 날짜 꼴 번호. 제작기 fx 를 부르는 번호는 `js/wordhelp.js`.
- 웹툴과 같이 쓰는 기능(학교 게시판 등)은 웹툴 쪽과 같이 고친다.
- **스탠딩 순서 · 복장**(12-27): 고치는 칸은 `js/stand_edit.js`, 순서 · 복장 동작은 제작기 저장소의 `js/stands.js`(`OM_STANDS` · `css/stands.css`) 한 벌을 불러 쓴다. 로그 정리기는 그 파일을 안 부르므로 표정 번호 찾기(`oremas-addon.html` `standByNo`)만 같은 규칙으로 따로 둔다.
- **시노비가미**(`js/sg_db.js` · `js/sg_ui.js` · 캠페인 설정 `data.sys = 'sg'`): `sg_db.js` 는 웹툴 시노비 방도 그대로 불러 쓴다 — 고치면 웹툴 `index.html` 의 `OM_LAZY.sgdb` 판 번호도 올린다. 인법 · 배경 · 변조 자료는 저장소에 두지 않는다(공유 DB kind `sgdb`). 도안(`sgplan`)은 GM 만 읽고, PL 에게 보여 준 프라이즈 · 에니그마는 사본 kind `sgshow` 에만 둔다(`js/sg_box.js` · 규칙은 `sg_db.js` `boxPieces` · `syncShown` — 도안을 저장하는 곳은 꼭 `syncShown` 까지, 웹툴 `sg_room/10_plan.js` 도 같다). `css/shinobi.css` · `css/white.css` 는 웹툴 저장소의 `tools/theme_light.js` 가 만드는 파일(직접 고치지 않는다).
- **아컴호러**(캠페인 설정 `data.sys = 'mkh'` · 화면 `mkpc` · `mkteam` · `mkcustom` · `mkrec` 결과 기록지 · `mkscen`; 시나리오 탭의 조직 · 루트와 설정의 꾸밈 · 신분증 칸은 숨김 — app.js `SYS_OFF_VIEWS` · set_ui `skinOff`, 12-14): 이 저장소에는 연결 줄 `js/mkh_link.js` 만 있다. 화면 · 저장 코드는 망캄호러 저장소(MangRyoung/mangkham-horror)의 `notes/` 와 `js/` — 고칠 것은 그쪽에서 고친다(판 번호도 그쪽 `version.json` 을 따라간다). 문서는 자리 문서 `pc.mkh` · `pc.mkhc` 와 kind `mkhi` · `mkhc` · `mkhs` · `mkhr` 에 들어간다. 다 같이 하는 게임이라 `mkhs` · `mkhr` 은 PL 도 쓴다(`supabase/patch_2026-12-09_아컴호러.sql`) — GM 이 만든 오리지널 시나리오만 「GM만」. 12-15: 파티 문서 kind `mkhp` 도 PL 이 쓰고, 계정으로 들어온 PL 은 제 자리(PC 시트)를 스스로 만든다(`acct_ui.js` `canNewSeat` · `newSeat` → 서버 `nt_seat_new` — `supabase/patch_2026-12-15_아컴호러_새자리_파티.sql`, 아컴호러 캠페인에서만 · 한 계정 8자리까지).
- **마을**(지도 탭 `town` · 건물 그림 `img/town/<이름>_<단계>.webp` · `js/town_ui.js` · `js/town_edit.js` · 12-16): 지도와 장소는 `maps` · `spots` 를 그대로 쓰고 마을 정보만 kind `town`(GM 만 씀). 건물은 퀘스트(`js/town_quest.js` · 기술 도전이나 4판 제작기 조우)를 풀면 오른다 — 조우 id 와 진행 글은 `sec` 의 `q`. 건물 · 장식 · 길을 지도에서 바로 놓고 옮기는 「꾸미기」는 `js/town_layout.js`(장식 `town.deco` · 길 `town.road` · 조각 그림 `img/town/deco_*.webp`) — 바탕 그림에는 건물 · 길 · 장식을 그려 넣지 않는다. 판 위의 인물은 `js/town_people.js` — 지도 탭과 같은 `at` · `atPos` 를 쓰므로 따로 저장하지 않는다. 다가올 일 · GM 메모는 `sec` 의 `town:<id>` 에만 둔다. PL 이 고른 할 일은 `avail` 의 `town_<마을>_<자리>`(일정 투표가 아님 — 알림에서 뺐다).
- **지도의 구역 · 안개**(`js/map_zone.js` · `css/map_zone.css` · 12-16): 안개는 PL 이 받는 그림에 구워 넣는다 — 원본 그림 주소와 안 간 구역은 `sec` 의 `map:<지도 id>` 에만, `maps` 에는 구운 그림(`img`) · 걷힌 구역(`zn`)만. 지도 그림을 바꾸는 코드는 `NT_MAP_ZONE.keep` · `src` 를 거친다(원본이 `maps` 로 새지 않게).
- **지도 풍**(`js/map_style.js` · `css/map_wuwa.css` · 01-02 망령 「명조풍만 넣기」): 지도 설정에서 지도마다 고른다(`maps.style` = `''` 기본 | `wuwa` 명조풍). 핀 · 팻말 · 길 · 안개 색과 건물 · 장식 그림이 같이 바뀌고, 고르지 않은 지도는 예전 그대로여야 한다. 건물 그림 주소는 화면에 낼 때 `NT_MAP_STYLE.artUrl(지도, 주소)` 를 거친다. `img/town` 에 그림을 더하면 `img/town/wuwa` 에도 같은 이름으로 더한다. 명조풍 바탕 그림에는 장소 그림이 핀 바로 위에 그려져 있다(이름은 안 적는다).
- **D&D 4판**(캠페인 설정 `data.sys = 'dnd4e'` · 테마 `d4` = `css/d4_theme.css` · 12-16): 시트 탭 = `d4pc` 캐릭터 · `d4pt` 파티 현황(`js/d4_party.js`) · `d4enc` 조우(GM, `js/d4_enc.js`) · `d4loot` 보물(`js/d4_loot.js`). 시트 · 팀 · 조우는 4판 제작기(MangRyoung/MangRyoung-DnD-4E)의 요약을 읽고(`js/d4_maker.js` — 저장 자리도 그 머리글에), 빌드는 제작기에서만 고친다. 도안의 단계 이름은 `js/blue_ui.js` `PHASES`, 세션 종류는 `js/plan_ui.js` `KINDS_D4`. 화의 조우는 `arcs` 의 `eps[].enc`(`js/enc_link.js` 열쇠 `e|…`).
  - 12-16 아침: 제작기 화면은 **새 탭이 아니라 노트 안의 창**으로 연다 — `NT_D4F.open({title, q, saved, gone})`(`js/d4_frame.js`, 제작기 `?…&embed=1`). 제작기가 저장하면 `{d4e:'saved', kind, id}` 를 보내고, `NT_D4F.on(kind, fn)` 으로 건 화면이 창을 닫을 때 다시 읽는다. 조우를 가리키는 단추는 `data-d4enc="<조우 id>"` 만 달면 조우 창(`js/d4_encview.js`)이 열린다. `d4npc` NPC · 몬스터(GM, `js/d4_npc.js`) — 전투 수치 원본은 제작기 `dnd4e_mon`, 인물 잇기는 sec `d4npc`.
  - 조우 폴더의 「볼 사람」(12-30 망령 「거기도 권한 따라 안보이게 해」): 제작기 폴더의 `see` 에 든 GM 이 로그인했을 때만 DB 가 조우 · 몬스터를 준다(웹툴 저장소 `supabase/patch_2026-12-30_4판조우권한.sql`). 이 캠페인의 폴더가 안 오면 조우 탭은 빈 목록 대신 까닭을 적는다(`d4_enc.js` `lockedOut`).
  - **재료 · 대장간**(`js/d4_craft.js` · 12-29 망령 「마을 성장 보상은 아르마 강화/추가로 할 것 같아」): 보물 탭 아래의 「재료」(kind `d4mats`)와 「아르마 만들기 · 강화」(kind `d4recipe`). 보상은 따로 장비를 두지 않고 아르마로만 준다. 도안은 GM 만 보이게 시작해, 마을 시설이 그 단계가 되고 드는 재료를 다 본 뒤에 저절로 공개된다(`sync` — 못 본 재료 이름으로 앞일이 새지 않게). 받을 아르마는 제작기 아르마 DB 의 「보상 전용」, 강화는 제작기 `ARMA_OPS.up`. 재료 글 꼴(「비늘 2, 큰 이빨 1」)은 맵툴 Lib:Wild 「재료 주머니」와 짝이다.
- **그림 룰 가이드**(`guide/hunt.html` · `css/guide_hunt.css` · `js/guide_hunt.js` · 그림 `guide/img/` · 12-30 망령 「시각적인 자료를 포함해서 알기 쉬운 룰 가이드가 있어야겠다 아마조나 릴리 자료탭에 넣어두고」): 4판 대형 몬스터 사냥(맵툴 Lib:Wild) 룰. 자료 항목에 이 저장소 `guide/` 쪽 주소를 링크로 붙이면 노트 안 창으로 펼쳐진다(`ents_ui.js` `isGuide` · `openGuide`). 누구나 볼 수 있는 주소라 지어낸 몬스터로만 설명하고 캠페인 몬스터 · 숨은 기믹은 적지 않는다. 조건 아이콘은 제작기 `js/wild_icon.js` 를 부른다. 룰을 바꾸면 여기도 고친다.
- **업로더 탭**(`up` · `js/up_ui.js` · 12-25): 웹툴 저장소의 업로더 장(`/oremas/cutter/index.html?tool=notes` — 포트레이트 따기 · BGM · 파일 올리기 · 받은 것)을 본문 위에 겹친 액자 하나로 띄운다. 화면은 웹툴 쪽 한 벌이라 고칠 것은 거기서 고치고, 여기는 `PAGE` 의 판 번호만 올린다. 그림 칸의 「받은 N」 은 `js/pic_in.js`.
- **내 이미지**(12-30): 업로더 탭 안의 「내 이미지」(관리자만)는 웹툴의 `js/imgbox.js` 한 벌이다. 노트에 그림 주소를 담는 자리를 새로 만들면 웹툴 저장소 `supabase/patch_2026-12-30_그림정리.sql` 의 `om_img_refs` 가 그 자리를 읽는지 본다(안 읽으면 쓰는 그림이 「안 쓰는 것」 으로 보인다).
- **비밀 설정(정체 · 과거 · 시나리오)은 GM 만 보이는 자리에만.** 쓴 뒤 PL 에게 안 보이는지 확인한다.
- **로그 정리기**(`logtool/`, 2026-12-06 제작기 저장소에서 옮겨 옴): `logtool/index.html` 은 `python logtool/build.py` 가 만든다. 고치는 곳은 `scope-addon.html`(캠페인 범위) · `oremas-addon.html` · `ai-addon.html` · `ui-addon.html` · `stage-addon.html`(무대 판 — 대사창 · 스탠딩) · `discord-addon.html` · `tidy-addon.html`(새 로그 한 번에 정리 — 화면은 `js/logs_auto.js`) 뿐이고 `src/original.html` 은 원본 그대로 둔다. 고치면 `js/logs_ui.js` 의 `LOGV`(기록 탭이 띄우는 주소의 `?v=`)와 `index.html` 의 `logs_ui.js?v=` 를 올린다. 웹툴 `js/config.js` 의 `organizerUrl` 이 이 주소를 가리킨다.
- **로그 정리기의 보안**(12-29): `build.py` 가 줄 안 스크립트마다 해시를 재서 CSP `<meta>` 를 넣는다 — 만든 `index.html` 을 손으로 고치면 그 스크립트가 막힌다. **로그방 올리기**(`log-room`)는 로그인 표(`token`)가 있어야 받는다.
- **디스코드 로그방**(12-25): 새 로그가 보관소에 처음 올라가면 정리기가 원본 파일을 Edge Function `log-room`(`supabase/functions/log-room` — 고치면 Supabase 에 다시 올린다)으로 보내고, 서버가 그 캠페인의 로그방 웹후크로 파일을 붙여 올린다(`discord-addon.html` `roomSend`). 로그방 설정은 로그 탭 「🔗 로그방」(`js/logs_room.js` · 표 `nt_log_hook` · 한 번만 보내기 `nt_log_sent` · `supabase/patch_2026-12-25_로그방.sql`). 시험 캠페인은 주소 없이 끔으로 둔다.
- **그림 뽑기 부탁**(`js/art_req.js` · 12-29 망령 「세션노트에서 자체적으로 요청 보내는 기능」): 각성체 탭 「🎨 그림 뽑기 묶음」의 「감우에게 바로 보내기」 → Edge Function `art-req`(`supabase/functions/art-req` — 고치면 Supabase 에 다시 올린다) → 망령 님 Claude 프로젝트의 예약 작업 「세션 노트 그림 뽑기 부탁」이 새 스레드를 연다. 관리자 계정만 보낼 수 있다(다른 GM 에게는 단추가 안 보이고 서버도 거절한다). 보내기 열쇠와 부탁마다의 상태 열쇠는 표 `nt_art_hook` · `nt_art_req` 에만 있고 화면으로 내보내지 않는다. 부탁 글의 꼴(`js/awaken.js` `imgText`)을 바꾸면 그 예약 작업의 글도 같이 본다.
- 로그인 · 저장 잠금(12-29 망령 「디코 인증으로 바꿔서 관리하지?」 · 「DB가 관리 더 중요해」): 웹툴의 `js/dcauth.js`(`OM_DC`) 한 벌을 불러 쓴다. 공유 DB `docs` 에 쓰는 요청은 꼭 `OM_DC.fetch` 를 거친다(로그인 표를 붙인다). 고칠 것은 웹툴에서 고치고 여기는 판 번호만 올린다.
