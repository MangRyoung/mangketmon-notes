-- 2026-12-29 망령 「이 그림 뽑기는 왜 세션노트에서 자체적으로 요청 보내는 기능 없어?」
-- 각성체 탭 「🎨 그림 뽑기 묶음」의 「감우에게 바로 보내기」가 쓰는 표 둘. 화면은 js/art_req.js, 서버는 supabase/functions/art-req.
-- 표는 서버(Edge Function, service_role)만 만진다 — 보내기 열쇠가 들어 있어 화면에서는 직접 읽지 못한다.

create table if not exists public.nt_art_hook (
  id    text primary key default 'main' check (id = 'main'),
  url   text not null default '',
  token text not null default '',
  by    text not null default '',
  at    timestamptz not null default now()
);
create table if not exists public.nt_art_req (
  id      text primary key,
  key     text not null,
  camp    text not null,
  by      text not null default '',
  title   text not null default '',
  targets jsonb not null default '[]'::jsonb,
  text    text not null default '', -- 보낸 글 그대로 (스레드에 글이 안 따라왔을 때 여기서 읽는다)
  state   text not null default 'new' check (state in ('new', 'sent', 'work', 'done', 'fail')),
  note    text not null default '',
  url     text not null default '',
  at      timestamptz not null default now(),
  upd     timestamptz not null default now()
);
create index if not exists nt_art_req_camp_at on public.nt_art_req (camp, at desc);
alter table public.nt_art_hook enable row level security;
alter table public.nt_art_req enable row level security;
revoke all on public.nt_art_hook, public.nt_art_req from public, anon, authenticated;
grant select, insert, update, delete on public.nt_art_hook, public.nt_art_req to service_role;

-- 부탁이 가는 곳: 이 프로젝트의 예약 작업 「세션 노트 그림 뽑기 부탁」. 열쇠(token)는 노트의 「⚙ 보내기 설정」에서 넣는다
insert into public.nt_art_hook (id, url)
values ('main', 'https://api.anthropic.com/v1/claude_code/routines/trig_01Wbvr2Ewe6JvNX2U73imR7S/fire')
on conflict (id) do nothing;
