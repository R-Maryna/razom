-- Гонка «прикріпити / видалити обкладинку»: перевірка наявності файлу в set_event_cover і перевірка
-- «файл не використовується» в delete policy не бачили незавершених транзакцій одна одної.
-- Обидві сторони тепер беруть той самий advisory lock на шлях і перевіряють стан після нього.
begin;

create function private.lock_cover(p_path text) returns void
language sql volatile security definer set search_path='' as $$
 select pg_advisory_xact_lock(hashtextextended('event-cover:' || p_path, 0))
$$;
revoke all on function private.lock_cover(text) from public, anon, authenticated;

-- VOLATILE обов'язково: запит після lock отримує новий знімок даних.
create function private.cover_is_unused(p_path text) returns boolean
language plpgsql volatile security definer set search_path='' as $$
begin
 perform private.lock_cover(p_path);
 return not exists(select 1 from public.events e where e.cover_path = p_path);
end $$;
revoke all on function private.cover_is_unused(text) from public, anon, authenticated;
-- Policy виконується з правами користувача. Схема private лишається без USAGE і не входить до API.
grant execute on function private.cover_is_unused(text) to authenticated;

drop policy cover_owner_delete_unused on storage.objects;
create policy cover_owner_delete_unused on storage.objects for delete to authenticated using(
 bucket_id='event-covers' and (storage.foldername(name))[1]=(select auth.uid())::text
 and private.cover_is_unused(name)
);

create or replace function public.set_event_cover(p_event_id uuid, p_path text) returns void
language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_member(); e public.events%rowtype;
begin
 select * into e from public.events where id=p_event_id for update;
 if not found or e.owner_id<>uid then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if e.status not in ('draft','published') then raise exception 'EVENT_NOT_AVAILABLE'; end if;
 if p_path is not null then
  if p_path !~ ('^'||uid::text||'/'||p_event_id::text||'/[0-9a-fA-F-]{36}\.jpg$') then raise exception 'INVALID_COVER'; end if;
  perform private.lock_cover(p_path);
  if not exists(select 1 from storage.objects o where o.bucket_id='event-covers' and o.name=p_path
      and o.owner_id=uid::text) then raise exception 'INVALID_COVER'; end if;
 end if;
 update public.events set cover_path=p_path, updated_at=now() where id=p_event_id;
end $$;

commit;
