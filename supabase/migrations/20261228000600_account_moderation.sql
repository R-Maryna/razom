-- Видалення акаунта, збереження скарг, ліміти проти зловживань і закрита модерація.
begin;

-- 1. Скарга переживає видалення акаунта: без імені того, хто скаржився, ще 6 місяців.
alter table public.reports
  add column event_title text,
  add column event_description text,
  add column event_place text,
  add column expires_at timestamptz;
update public.reports r set event_title=e.title, event_description=e.description, event_place=e.place
  from public.events e where e.id=r.event_id;
alter table public.reports alter column reporter_id drop not null, alter column event_id drop not null;
alter table public.reports
  drop constraint reports_reporter_id_fkey,
  drop constraint reports_event_id_fkey,
  add constraint reports_reporter_id_fkey foreign key (reporter_id) references public.profiles(id) on delete set null,
  add constraint reports_event_id_fkey foreign key (event_id) references public.events(id) on delete set null;

create function private.report_keep() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  select e.title,e.description,e.place into new.event_title,new.event_description,new.event_place
   from public.events e where e.id=new.event_id;
 elsif new.reporter_id is null or new.event_id is null then
  new.reporter_id:=null;
  new.expires_at:=coalesce(new.expires_at,now()+interval '6 months');
 end if;
 return new;
end $$;
revoke all on function private.report_keep() from public,anon,authenticated;
create trigger report_keep before insert or update on public.reports for each row execute function private.report_keep();

create function private.purge_expired_reports() returns void language sql security definer set search_path='' as $$
 delete from public.reports where expires_at<now()
$$;
revoke all on function private.purge_expired_reports() from public,anon,authenticated;
create extension if not exists pg_cron;
select cron.schedule('razom-purge-reports','17 3 * * *','select private.purge_expired_reports()');

-- 2. Дані акаунта видаляє лише серверна функція delete-account (ключ service_role).
create function public.delete_account_data(p_user uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 -- Блокування не дає створити зустріч чи записатися на неї під час перевірки.
 perform 1 from public.profiles where id=p_user for update;
 perform 1 from public.events where owner_id=p_user for update;
 if exists(select 1 from public.events e where e.owner_id=p_user and e.status='published'
    and e.starts_at>now() and e.participant_count>1) then raise exception 'HAS_UPCOMING_EVENTS'; end if;
 delete from public.events where owner_id=p_user;
 delete from public.profiles where id=p_user;
end $$;
revoke all on function public.delete_account_data(uuid) from public,anon,authenticated;
grant execute on function public.delete_account_data(uuid) to service_role;

-- 3. Добові ліміти. Змінити: update private.limits set per_day=... where action=...;
create table private.limits(action text primary key, per_day integer not null check (per_day>0));
alter table private.limits enable row level security;
insert into private.limits values ('events',5),('reports',5);

create function private.enforce_limit() returns trigger language plpgsql security definer set search_path='' as $$
declare uid uuid; used bigint;
begin
 uid:=case tg_table_name when 'events' then (to_jsonb(new)->>'owner_id')::uuid else (to_jsonb(new)->>'reporter_id')::uuid end;
 perform pg_advisory_xact_lock(hashtextextended(tg_table_name||uid::text,0));
 if tg_table_name='events' then
  select count(*) into used from public.events where owner_id=uid and created_at>now()-interval '1 day';
 else
  select count(*) into used from public.reports where reporter_id=uid and created_at>now()-interval '1 day';
 end if;
 if used>=(select l.per_day from private.limits l where l.action=tg_table_name) then raise exception 'TOO_MANY'; end if;
 return new;
end $$;
revoke all on function private.enforce_limit() from public,anon,authenticated;
create trigger events_limit before insert on public.events for each row execute function private.enforce_limit();
create trigger reports_limit before insert on public.reports for each row execute function private.enforce_limit();

-- 4. Модерація: лише з SQL-редактора власниці (ролі API не мають доступу до схеми private).
create view private.moderation_queue as
 select r.id as report_id, r.created_at, r.status as report_status, r.reason, r.details,
   r.event_id, r.event_title, r.event_description, r.event_place,
   e.status as event_status, e.starts_at, e.owner_id, p.display_name as organizer,
   count(*) over (partition by r.event_id) as reports_on_event
 from public.reports r
 left join public.events e on e.id=r.event_id
 left join public.profiles p on p.id=e.owner_id
 where r.status='new'
 order by r.created_at;

create function private.hide_event(p_event_id uuid) returns void language plpgsql set search_path='' as $$
begin
 update public.events set status='hidden',updated_at=now() where id=p_event_id;
 if not found then raise exception 'Зустріч не знайдено'; end if;
 update public.reports set status='resolved' where event_id=p_event_id and status in ('new','reviewed');
end $$;
create function private.restore_event(p_event_id uuid) returns void language plpgsql set search_path='' as $$
begin
 update public.events set status='published',updated_at=now() where id=p_event_id and status='hidden';
 if not found then raise exception 'Прихованої зустрічі з таким id немає'; end if;
end $$;
create function private.dismiss_report(p_report_id uuid) returns void language plpgsql set search_path='' as $$
begin
 update public.reports set status='dismissed' where id=p_report_id;
 if not found then raise exception 'Скаргу не знайдено'; end if;
end $$;
revoke all on private.moderation_queue from public,anon,authenticated;
revoke all on function private.hide_event(uuid), private.restore_event(uuid), private.dismiss_report(uuid) from public,anon,authenticated;
commit;
