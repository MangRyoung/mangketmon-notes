-- 2026-12-15 망령 「(아컴호러 세션 노트 — 자리 새로 파기) PL도 보이게 해줘」 · 「파티를 여러개 만들어서 관리할 수 있게 하자고」
-- Supabase SQL Editor 에서 이 파일을 통째로 한 번 실행한다. 여러 번 실행해도 된다.
-- 먼저 들어가 있어야 하는 것: patch_2026-11-04_여러자리.sql · patch_2026-12-11_관계_PL.sql (그 nt_put · nt_del 이 아래 nt_pl_mkh 를 부른다).
--
-- 1) nt_seat_new: 룰 시스템이 아컴호러(nt_camp.data.sys = 'mkh')인 캠페인에서, 계정으로 로그인한 PL 이 제 PC 시트(자리)를 새로 만들고 바로 앉는다.
--    다 같이 하는 게임이라 「자리 앉기」 설정이 GM 승인이어도 제 자리는 스스로 만든다. 한 계정이 한 캠페인에 만들 수 있는 자리는 8개까지.
--    자리 수는 지금 있는 PC 시트만 센다(12-15 16:41 — 지운 시트가 seats 에 남아 4개만 만들었는데 막히던 것). 이 파일을 다시 실행하면 고쳐진다.
--    새 자리 문서는 GM 이 만들 때와 같다 — PC 시트(kind pc, 공개)와 비공개 칸(kind pcp, 본인 전용).
-- 2) nt_pl_mkh: 파티 문서(kind 'mkhp')도 자리에 앉은 PL 이 쓰고 지운다(시나리오 메모 · 진행과 같은 규칙).

create or replace function public.nt_seat_new(p_camp text, p_secret text, p_seat text, p_data jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare u text; mem record; sys text; t timestamptz; mine text[];
begin
  if left(coalesce(p_secret, ''), 2) <> 'u:' then raise exception '계정으로 로그인해야 자리를 만들 수 있습니다'; end if;
  u := om_uid(substr(p_secret, 3));
  if u is null then raise exception '로그인이 끝났습니다 — 다시 로그인해 주세요'; end if;
  select coalesce(data->>'sys', '') into sys from nt_camp where id = p_camp;
  if not found then raise exception '그런 캠페인이 없습니다'; end if;
  if sys <> 'mkh' then raise exception '이 캠페인에서는 GM 이 자리를 만듭니다'; end if;
  select role, seat, seats into mem from nt_members where camp = p_camp and uid = u;
  if not found then raise exception '이 캠페인 권한이 없습니다 — 캠페인을 다시 열어 주세요'; end if;
  if mem.role <> 'pl' then raise exception 'GM 계정은 시트 탭의 「새 시트」로 자리를 만듭니다'; end if;
  if p_seat is null or p_seat !~ '^[a-z0-9]{6,32}$' or lower(p_seat) = 'gm' then raise exception '좌석 id 가 잘못되었습니다'; end if;
  if length(coalesce(p_data, '{}'::jsonb)::text) > 400000 then raise exception '문서가 너무 큽니다 (그림은 저장소에 올리고 주소만)'; end if;
  if exists (select 1 from nt_docs where camp = p_camp and kind in ('pc', 'pcp') and id = p_seat) then raise exception '이미 있는 자리입니다'; end if;
  mine := coalesce(mem.seats, '{}');
  if mem.seat <> '' and not (mem.seat = any(mine)) then mine := array_append(mine, mem.seat); end if;
  -- 12-15 16:41 망령 「8개 까지라면서 … 아직 4개 밖에 안 만들었는데」: 지운 시트의 id 가 seats 에 남아 8칸을 채우고 있었다.
  -- 지금 있는 PC 시트만 센다 — 없어진 자리는 여기서 seats 에서도 걷어 낸다.
  select coalesce(array_agg(s order by o), '{}') into mine
    from unnest(mine) with ordinality as x(s, o)
    where exists (select 1 from nt_docs d where d.camp = p_camp and d.kind = 'pc' and d.id = x.s);
  if cardinality(mine) >= 8 then raise exception '한 사람이 만들 수 있는 자리는 8개까지입니다 (지금 %개)', cardinality(mine); end if;
  t := now();
  insert into nt_docs(camp, kind, id, data, vis, updated_at) values (p_camp, 'pc', p_seat, coalesce(p_data, '{}'::jsonb), 'pub', t);
  insert into nt_docs(camp, kind, id, data, vis, updated_at) values (p_camp, 'pcp', p_seat, '{}'::jsonb, 'pl:' || p_seat, t);
  update nt_members set seat = p_seat, seats = array_append(mine, p_seat) where camp = p_camp and uid = u;
  update nt_camp set updated_at = t where id = p_camp;
  return p_seat;
end $$;
grant execute on function public.nt_seat_new(text, text, text, jsonb) to anon, authenticated;

create or replace function public.nt_pl_mkh(p_kind text) returns boolean
language sql immutable as $$ select p_kind in ('mkhs', 'mkhr', 'mkhp') $$;
grant execute on function public.nt_pl_mkh(text) to anon, authenticated;
