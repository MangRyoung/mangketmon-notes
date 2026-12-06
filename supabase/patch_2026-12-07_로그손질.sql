-- 2026-12-07 망령 「손질은 PL 들도 할 수 있게 해 둬. 관리만 GM 용으로 두고」
-- 세션 노트 로그 탭의 보관소 로그 손질(제목 · 요약 · 회차 · 태그 덮어쓰기 = nt_docs kind 'logs', id 'mt_<보관소 로그 id>')을 PL 도 쓰고 지울(「원본대로」) 수 있게 한다.
-- 세션에 잇기 · PL 에게 숨기기 · 목록에서 빼기(캠페인 설정)는 그대로 GM 만. 직접 쓴 기록(id 'lg_…')도 GM 만.
-- Supabase SQL Editor 에서 이 파일을 통째로 한 번 실행한다. 앞 패치(2026-11-22 자리시트)의 nt_put 을 바탕으로 PL 조건 한 줄만 늘었다.

create or replace function public.nt_pl_logfix(p_kind text, p_id text) returns boolean
language sql immutable as $$ select p_kind = 'logs' and p_id like 'mt\_%' $$;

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
    --     · 12-07 보관소 로그 손질(kind logs, id 가 'mt_' 로 시작 — 공개로만)
    if not ((p_kind in ('pc','pcp') and p_id = w) or (p_kind = 'avail' and p_id like '%\_' || w) or nt_pl_logfix(p_kind, p_id)) then raise exception 'PL 은 자기 PC 시트 · 자기 일정 · 로그 손질만 고칠 수 있습니다'; end if;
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
declare w text;
begin
  w := nt_who(p_camp, p_secret);
  if w is null then raise exception '비밀구가 맞지 않습니다'; end if;
  if w <> 'gm' and not ((p_kind in ('pc','pcp') and p_id = w) or (p_kind = 'avail' and p_id like '%\_' || w) or nt_pl_logfix(p_kind, p_id)) then raise exception 'PL 은 자기 PC 시트 · 자기 일정 · 로그 손질만 지울 수 있습니다'; end if;
  delete from nt_docs where camp = p_camp and kind = p_kind and id = p_id;
  update nt_camp set updated_at = now() where id = p_camp;
  return true;
end $$;

grant execute on function public.nt_pl_logfix(text, text) to anon, authenticated;
