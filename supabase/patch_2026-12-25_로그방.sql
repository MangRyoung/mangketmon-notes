-- 2026-12-25 망령 「로그 등록할 때 로그방에도 파일 같이 올라가게」
-- 로그 정리기가 보관소(docs kind 'mtlog')에 새 로그를 올리면, 그 원본 파일을 디스코드 로그방에도 올린다.
-- 방식: 브라우저 → Edge Function `log-room`(supabase/functions/log-room) → 디스코드 웹후크(파일 첨부). 브라우저는 웹후크 주소를 모른다.
--   (pg_net 은 JSON 만 보낼 수 있어 파일을 못 붙인다 — 그래서 게시판 · 시트 카드와 달리 Edge Function 을 쓴다)
-- 설정: 캠페인마다 한 줄. camp '*' = 따로 정하지 않은 캠페인이 쓰는 기본값. 제 줄에 주소가 있으면 제 것, 없으면 기본값의 주소 · 스레드.
--   켬/끔은 제 줄이 있으면 제 줄을 따른다(시험 캠페인은 주소 없이 끔으로 둔다).
-- 한 로그는 한 번만: nt_log_sent 에 id 를 먼저 적고 보낸다(고쳐서 다시 올려도 또 가지 않는다).

create table if not exists public.nt_log_hook (
  camp   text primary key,
  url    text not null default '',
  thread text not null default '',
  "on"   boolean not null default true,
  by     text not null default '',
  at     timestamptz not null default now()
);
alter table public.nt_log_hook enable row level security;

create table if not exists public.nt_log_sent (
  id   text primary key,
  camp text,
  at   timestamptz not null default now()
);
alter table public.nt_log_sent enable row level security;

-- 이 캠페인 로그가 갈 곳 (Edge Function 만 부른다 — 주소가 들어 있다)
create or replace function public.nt_log_hook_for(p_camp text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'url', coalesce(nullif(o.url, ''), d.url, ''),
    'thread', case when coalesce(o.url, '') <> '' then o.thread else coalesce(d.thread, '') end,
    'on', coalesce(o."on", d."on", false),
    'own', coalesce(o.url, '') <> '')
  from (select 1) x
  left join nt_log_hook o on o.camp = p_camp and p_camp <> '*'
  left join nt_log_hook d on d.camp = '*';
$$;
revoke all on function public.nt_log_hook_for(text) from public, anon, authenticated;
grant execute on function public.nt_log_hook_for(text) to service_role;

-- GM: 지금 설정 보기 (주소는 끝 4글자만)
-- 12-29 망령 「read-only transaction 라고 뜨네」: stable 을 뺐다. 로그인 확인(nt_who → om_uid)이 접속 시각을 적어서, 읽기 전용이면 10분 넘게 쉬었다 열 때 막힌다
create or replace function public.nt_log_hook_get(p_camp text, p_secret text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare h jsonb;
begin
  if nt_who(p_camp, p_secret) is distinct from 'gm' then raise exception 'GM 만 볼 수 있습니다'; end if;
  h := nt_log_hook_for(p_camp);
  return jsonb_build_object('set', (h->>'url') <> '', 'tail', right(h->>'url', 4), 'thread', h->>'thread', 'on', h->'on', 'own', h->'own');
end $$;

-- GM: 설정 바꾸기. p_url 이 null 이면 주소는 그대로, '' 이면 지운다. p_all = 따로 정하지 않은 다른 캠페인도 이 설정을 쓴다(기본값 줄에 쓴다)
create or replace function public.nt_log_hook_put(p_camp text, p_secret text, p_url text, p_thread text, p_on boolean, p_all boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare u text; t text; k text;
begin
  if nt_who(p_camp, p_secret) is distinct from 'gm' then raise exception 'GM 만 바꿀 수 있습니다'; end if;
  u := btrim(coalesce(p_url, nt_log_hook_for(p_camp)->>'url'));
  if u <> '' and u !~ '^https://((ptb|canary)\.)?discord(app)?\.com/api(/v\d+)?/webhooks/\d+/[A-Za-z0-9_-]+/?$' then
    raise exception '디스코드 웹후크 주소가 아닙니다 (discord.com/api/webhooks/… 꼴이어야 해요)';
  end if;
  t := coalesce(substring(btrim(coalesce(p_thread, '')) from '(\d{15,25})/?$'), '');
  k := case when p_all then '*' else p_camp end;
  insert into nt_log_hook(camp, url, thread, "on", by) values (k, u, t, coalesce(p_on, true), p_camp)
  on conflict (camp) do update set url = excluded.url, thread = excluded.thread, "on" = excluded."on", by = excluded.by, at = now();
  if p_all then delete from nt_log_hook where camp = p_camp; end if;
  return nt_log_hook_get(p_camp, p_secret);
end $$;
grant execute on function public.nt_log_hook_get(text, text) to anon, authenticated;
grant execute on function public.nt_log_hook_put(text, text, text, text, boolean, boolean) to anon, authenticated;
