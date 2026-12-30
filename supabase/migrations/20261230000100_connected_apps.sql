-- Застосунки ШІ, які людина підключила через OAuth-сервер Supabase (docs/11-mcp.md).
-- Їхній токен діє від імені людини і має claim client_id; у токенах сайту його немає.
-- Тут межа для такого токена: вона діє, навіть якщо застосунок звертається до API напряму, повз /mcp.
-- Для сайту нічого не змінюється. Застосувати ДО ввімкнення OAuth Server у Supabase.
begin;

create function public.is_connected_app() returns boolean
language sql stable set search_path='' as $$
 select (auth.jwt()->>'client_id') is not null
$$;
revoke all on function public.is_connected_app() from public,anon,authenticated;
grant execute on function public.is_connected_app() to authenticated;

-- Читання: без згод, скарг та імен учасників (видно лише власну участь).
create policy apps_no_consents on public.profile_consents as restrictive for select to authenticated
 using (not (select public.is_connected_app()));
create policy apps_no_reports on public.reports as restrictive for select to authenticated
 using (not (select public.is_connected_app()));
create policy apps_own_participation on public.event_participants as restrictive for select to authenticated
 using (not (select public.is_connected_app()) or user_id=(select auth.uid()));

-- Прямі записи: без збережених, блокувань і файлів.
create policy apps_no_bookmark_insert on public.bookmarks as restrictive for insert to authenticated
 with check (not (select public.is_connected_app()));
create policy apps_no_bookmark_delete on public.bookmarks as restrictive for delete to authenticated
 using (not (select public.is_connected_app()));
create policy apps_no_block_insert on public.blocked_users as restrictive for insert to authenticated
 with check (not (select public.is_connected_app()));
create policy apps_no_block_delete on public.blocked_users as restrictive for delete to authenticated
 using (not (select public.is_connected_app()));
create policy apps_no_file_insert on storage.objects as restrictive for insert to authenticated
 with check (not (select public.is_connected_app()));
create policy apps_no_file_delete on storage.objects as restrictive for delete to authenticated
 using (not (select public.is_connected_app()));

-- RPC, що змінюють профіль, згоди, скарги чи вміст зустрічі, зупиняє тригер: тіла функцій не дублюємо.
-- Дозволеними лишаються create_event, publish_event, discard_draft, cancel_event, join_event, leave_event.
create function private.refuse_connected_app() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.jwt()->>'client_id' is not null then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 return new;
end $$;
revoke all on function private.refuse_connected_app() from public,anon,authenticated;
create trigger apps_refuse before insert or update on public.profiles
 for each row execute function private.refuse_connected_app();
create trigger apps_refuse before insert on public.profile_consents
 for each row execute function private.refuse_connected_app();
create trigger apps_refuse before insert on public.reports
 for each row execute function private.refuse_connected_app();
create trigger apps_refuse before update of settlement_id,category_id,title,description,place,starts_at,capacity,
 accessibility_note,cover_path on public.events
 for each row execute function private.refuse_connected_app();

-- Відключення зупиняє дії одразу, а не наприкінці строку вже виданого токена. Для токенів сайту перевірка та сама.
create or replace function private.require_verified_user() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if uid is null or not exists(select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null) then
  raise exception 'AUTH_REQUIRED' using errcode='42501';
 end if;
 if auth.jwt()->>'client_id' is not null
   and not exists(select 1 from auth.sessions s where s.id=(auth.jwt()->>'session_id')::uuid and s.user_id=uid) then
  raise exception 'AUTH_REQUIRED' using errcode='42501';
 end if;
 return uid;
end $$;

commit;
