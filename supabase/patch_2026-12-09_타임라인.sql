-- 2026-12-09 망령 「시나리오 탭에 타임라인을 만들고 이걸 PL들이 볼 수 있고 수정할 수 있게」
-- 세션 노트 시나리오 탭 「타임라인」(nt_docs kind 'tl')을 PL 도 쓰고 지울 수 있게 한다.
-- PL 은 제 눈에 보이는 줄만 고치고, 공개 또는 본인 전용으로만 둔다(GM만 줄은 PL 에게 보이지도 않는다).
-- Supabase SQL Editor 에서 이 파일을 통째로 한 번 실행한다. 앞 패치(2026-12-07 로그손질)의 nt_put · nt_del 을 바탕으로 PL 조건에 kind 'tl' 만 늘었다.

-- 12-09 02:20: 12-07 로그손질 패치가 실행되지 않은 DB 에서도 돌도록 nt_pl_logfix 를 여기서도 만든다 (없으면 PL 저장이 전부 막힌다)
create or replace function public.nt_pl_logfix(p_kind text, p_id text) returns boolean
language sql immutable as $$ select p_kind = 'logs' and p_id like 'mt\_%' $$;
grant execute on function public.nt_pl_logfix(text, text) to anon, authenticated;

create or replace function public.nt_put(p_camp text, p_secret text, p_kind text, p_id text, p_data jsonb, p_vis text default null)
returns timestamptz language plpgsql security definer set search_path = public as $$
declare w text; v text; cur nt_docs%rowtype; t timestamptz;
begin
  w := nt_who(p_camp, p_secret);
  if w is null then raise exception '비밀구가 맞지 않습니다'; end if;
  if p_kind is null or p_kind = '' or p_id is null or p_id = '' then raise exception '문서 이름이 비었습니다'; end if;
  if length(p_data::text) > 400000 then raise exception '문서가 너무 큽니다 (그림은 저장소에 올리고 주소만)'; end if;
  select * into cur from nt_docs where camp = p_camp and kind = p_kind and id = p_id;
  if w <> 'gm' then
    -- PL: 제 PC 시트(kind pc, id = 좌석) · 제 PC 비공개 칸(kind pcp, id = 좌석) · 제 일정 표(kind avail, id 가 '_좌석' 으로 끝남)
    --     · 12-07 보관소 로그 손질(kind logs, id 가 'mt_' 로 시작 — 공개로만) · 12-09 타임라인(kind tl)
    if not ((p_kind in ('pc','pcp') and p_id = w) or (p_kind = 'avail' and p_id like '%\_' || w) or nt_pl_logfix(p_kind, p_id) or p_kind = 'tl') then raise exception 'PL 은 자기 PC 시트 · 자기 일정 · 로그 손질 · 타임라인만 고칠 수 있습니다'; end if;
    if found and not nt_can_see2(w, cur.vis, p_kind, p_id) then raise exception '이 문서는 고칠 수 없습니다'; end if;
    v := coalesce(p_vis, case when found then cur.vis else 'pub' end);
    -- 11-22: GM 이 「GM만」으로 둔 자기 시트는 그대로 「GM만」으로 저장할 수 있다 (바꾸는 건 안 됨)
    if v not in ('pub', 'pl:' || w) and not (found and v = cur.vis) then raise exception 'PL 은 공개 또는 본인 전용으로만 둘 수 있습니다'; end if;
    if nt_pl_logfix(p_kind, p_id) and v <> 'pub' then raise exception '로그 손질은 공개로만 저장합니다'; end if;
  else
    v := coalesce(p_vis, case when found then cur.vis else 'pub' end);
    if v <> 'pub' and v <> 'gm' and v not like 'pl:%' then raise exception '공개 설정 값이 잘못되었습니다'; end if;
  end if;
  t := now();
  insert into nt_docs(camp, kind, id, data, vis, updated_at) values (p_camp, p_kind, p_id, coalesce(p_data,'{}'::jsonb), v, t)
    on conflict (camp, kind, id) do update set data = excluded.data, vis = excluded.vis, updated_at = excluded.updated_at;
  update nt_camp set updated_at = t where id = p_camp;
  return t;
end $$;

create or replace function public.nt_del(p_camp text, p_secret text, p_kind text, p_id text)
returns boolean language plpgsql security definer set search_path = public as $$
declare w text; cv text;
begin
  w := nt_who(p_camp, p_secret);
  if w is null then raise exception '비밀구가 맞지 않습니다'; end if;
  if w <> 'gm' and not ((p_kind in ('pc','pcp') and p_id = w) or (p_kind = 'avail' and p_id like '%\_' || w) or nt_pl_logfix(p_kind, p_id) or p_kind = 'tl') then raise exception 'PL 은 자기 PC 시트 · 자기 일정 · 로그 손질 · 타임라인만 지울 수 있습니다'; end if;
  -- 12-09: 타임라인은 PL 눈에 보이는 줄만 지운다 (GM만 · 남의 전용 줄은 못 지움)
  if w <> 'gm' and p_kind = 'tl' then
    select vis into cv from nt_docs where camp = p_camp and kind = p_kind and id = p_id;
    if found and not nt_can_see2(w, cv, p_kind, p_id) then raise exception '이 문서는 지울 수 없습니다'; end if;
  end if;
  delete from nt_docs where camp = p_camp and kind = p_kind and id = p_id;
  update nt_camp set updated_at = now() where id = p_camp;
  return true;
end $$;
