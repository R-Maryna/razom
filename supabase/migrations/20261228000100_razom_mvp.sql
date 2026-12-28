-- RAZOM MVP / draft migration for a NEW isolated Supabase project.
-- Do not apply to production until local integration tests and policy documents are approved.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.cities (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  name text not null unique,
  active boolean not null default false
);
insert into public.cities (id,name,active) values
 ('rivne','Рівне',true),('kyiv','Київ',false),('lviv','Львів',false),('lutsk','Луцьк',false);
create table public.categories (
  id text primary key, name text not null unique, icon text not null, sort_order smallint not null unique
);
insert into public.categories values
 ('sport','Спорт','🏃',1),('walk','Прогулянки','🌿',2),('games','Ігри','♟',3),
 ('coffee','Кава','☕',4),('culture','Культура','📚',5),('creative','Творчість','🎨',6),
 ('pets','З тваринами','🐾',7),('other','Інше','✨',8);
-- Replace draft versions with approved policy versions in a later migration before public launch.
create table public.app_policy_versions (
  singleton boolean primary key default true check (singleton),
  terms_version text not null, privacy_version text not null
);
insert into public.app_policy_versions values (true,'v1-draft','v1-draft');
-- Only intentionally public profile fields. Never store email or phone here.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 2 and 40),
  city_id text not null references public.cities(id),
  created_at timestamptz not null default now()
);
create table public.profile_consents (
  user_id uuid not null references auth.users(id) on delete cascade,
  terms_version text not null, privacy_version text not null,
  accepted_at timestamptz not null default now(),
  primary key(user_id,terms_version,privacy_version)
);
create type public.event_status as enum ('draft','published','cancelled','hidden');
create table public.events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  city_id text not null references public.cities(id),
  category_id text not null references public.categories(id),
  title text not null check (char_length(trim(title)) between 3 and 100),
  description text not null check (char_length(trim(description)) between 10 and 1000),
  place text not null check (char_length(trim(place)) between 2 and 160),
  starts_at timestamptz not null,
  accessibility_note text check (char_length(accessibility_note)<=300),
  capacity integer not null check (capacity between 2 and 50),
  participant_count integer not null default 1 check (participant_count between 1 and capacity),
  cover_path text,
  status public.event_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cover_path is null or char_length(cover_path)<=180)
);
create index events_browse_idx on public.events (city_id,starts_at,id) where status='published';
create index events_category_idx on public.events (category_id,starts_at,id) where status='published';
create index events_owner_idx on public.events(owner_id,starts_at);
create table public.event_participants (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key(event_id,user_id)
);
create index participants_user_idx on public.event_participants(user_id,event_id);
create table public.bookmarks (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,event_id)
);
create table public.blocked_users (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (user_id<>blocked_id), primary key(user_id,blocked_id)
);
create type public.report_reason as enum ('spam','fraud','unsafe','other');
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  reason public.report_reason not null,
  details text check(char_length(details)<=1000),
  created_at timestamptz not null default now(),
  status text not null default 'new' check(status in ('new','reviewed','dismissed','resolved')),
  unique(reporter_id,event_id)
);

-- Revoke direct writes even if platform defaults grant them. Grant minimal select and scoped CRUD.
revoke all on public.cities,public.categories,public.app_policy_versions,public.profiles,
 public.profile_consents,public.events,public.event_participants,public.bookmarks,public.blocked_users,public.reports
 from public,anon,authenticated;
grant select on public.cities,public.categories,public.app_policy_versions,public.profiles,public.events to anon,authenticated;
grant select on public.profile_consents,public.event_participants,public.reports to authenticated;
grant select,insert,delete on public.bookmarks,public.blocked_users to authenticated;

alter table public.cities enable row level security;
alter table public.categories enable row level security;
alter table public.app_policy_versions enable row level security;
alter table public.profiles enable row level security;
alter table public.profile_consents enable row level security;
alter table public.events enable row level security;
alter table public.event_participants enable row level security;
alter table public.bookmarks enable row level security;
alter table public.blocked_users enable row level security;
alter table public.reports enable row level security;

-- Definer helpers with no public execute. Set explicit empty search_path and fully qualify relations.
create function private.require_verified_user() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if uid is null or not exists(select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null) then
  raise exception 'AUTH_REQUIRED' using errcode='42501';
 end if;
 return uid;
end $$;
revoke all on function private.require_verified_user() from public,anon,authenticated;
create function private.has_current_profile(uid uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select uid is not null and exists(select 1 from public.profiles p where p.id=uid)
  and exists(
    select 1 from public.profile_consents c cross join public.app_policy_versions v
    where c.user_id=uid and c.terms_version=v.terms_version and c.privacy_version=v.privacy_version
  )
  and exists(select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null);
$$;
revoke all on function private.has_current_profile(uuid) from public,anon,authenticated;
-- Expose only a boolean about the caller to policies; no arbitrary uid parameter.
create function public.has_current_profile() returns boolean
language sql stable security definer set search_path='' as $$
 select private.has_current_profile(auth.uid())
$$;
revoke all on function public.has_current_profile() from public,anon,authenticated;
grant execute on function public.has_current_profile() to authenticated;
create function private.require_member() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=private.require_verified_user();
begin
 if not private.has_current_profile(uid) then raise exception 'PROFILE_REQUIRED' using errcode='42501'; end if;
 return uid;
end $$;
revoke all on function private.require_member() from public,anon,authenticated;

create policy cities_public on public.cities for select to anon,authenticated using (true);
create policy categories_public on public.categories for select to anon,authenticated using (true);
create policy versions_public on public.app_policy_versions for select to anon,authenticated using (true);
create policy profiles_public on public.profiles for select to anon,authenticated using (true);
create policy own_consents on public.profile_consents for select to authenticated using(user_id=(select auth.uid()));
-- Public event content intentionally readable. Client filters blocks in catalog; server denies joining blocked organizer.
create policy public_events on public.events for select to anon,authenticated using(status in ('published','cancelled'));
create policy own_events on public.events for select to authenticated using(owner_id=(select auth.uid()));
create policy participants_read on public.event_participants for select to authenticated
 using(user_id=(select auth.uid()) or exists(select 1 from public.events e where e.id=event_id and e.owner_id=(select auth.uid())));
create policy bookmarks_read on public.bookmarks for select to authenticated using(user_id=(select auth.uid()));
create policy bookmarks_insert on public.bookmarks for insert to authenticated
 with check(user_id=(select auth.uid()) and (select public.has_current_profile())
  and exists(select 1 from public.events e where e.id=event_id and e.status='published'));
create policy bookmarks_delete on public.bookmarks for delete to authenticated using(user_id=(select auth.uid()));
create policy blocks_read on public.blocked_users for select to authenticated using(user_id=(select auth.uid()));
create policy blocks_insert on public.blocked_users for insert to authenticated with check(user_id=(select auth.uid()) and (select public.has_current_profile()));
create policy blocks_delete on public.blocked_users for delete to authenticated using(user_id=(select auth.uid()));
create policy reports_own on public.reports for select to authenticated using(reporter_id=(select auth.uid()));

create function public.complete_profile(p_display_name text,p_city_id text,p_terms_version text,p_privacy_version text)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_verified_user();
begin
 if p_display_name is null or char_length(trim(p_display_name)) not between 2 and 40 then raise exception 'INVALID_NAME'; end if;
 if not exists(select 1 from public.cities c where c.id=p_city_id and c.active) then raise exception 'INVALID_CITY'; end if;
 if not exists(select 1 from public.app_policy_versions v where v.terms_version=p_terms_version and v.privacy_version=p_privacy_version) then raise exception 'INVALID_POLICY_VERSION'; end if;
 insert into public.profiles(id,display_name,city_id) values(uid,trim(p_display_name),p_city_id)
 on conflict(id) do update set display_name=excluded.display_name,city_id=excluded.city_id;
 insert into public.profile_consents(user_id,terms_version,privacy_version) values(uid,p_terms_version,p_privacy_version)
 on conflict do nothing;
end $$;

create function public.create_event(p_city_id text,p_category_id text,p_title text,p_description text,p_place text,
 p_starts_at timestamptz,p_capacity integer,p_accessibility_note text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_member(); eid uuid;
begin
 if p_starts_at is null or p_starts_at<=now() then raise exception 'INVALID_DATE'; end if;
 if not exists(select 1 from public.cities c where c.id=p_city_id and c.active) then raise exception 'INVALID_CITY'; end if;
 insert into public.events(owner_id,city_id,category_id,title,description,place,starts_at,capacity,accessibility_note)
 values(uid,p_city_id,p_category_id,trim(p_title),trim(p_description),trim(p_place),p_starts_at,p_capacity,nullif(trim(p_accessibility_note),''))
 returning id into eid;
 return eid;
end $$;

create function public.update_event(p_event_id uuid,p_city_id text,p_category_id text,p_title text,p_description text,p_place text,
 p_starts_at timestamptz,p_capacity integer,p_accessibility_note text default null)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_member(); e public.events%rowtype;
begin
 select * into e from public.events where id=p_event_id for update;
 if not found or e.owner_id<>uid then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if e.status not in ('draft','published') or (e.status='published' and e.starts_at<=now()) then raise exception 'EVENT_NOT_AVAILABLE'; end if;
 if p_starts_at is null or p_starts_at<=now() then raise exception 'INVALID_DATE'; end if;
 if not exists(select 1 from public.cities c where c.id=p_city_id and c.active) then raise exception 'INVALID_CITY'; end if;
 if p_capacity is null or p_capacity<e.participant_count then raise exception 'INVALID_CAPACITY'; end if;
 if e.participant_count>1 and (e.city_id is distinct from p_city_id or e.category_id is distinct from p_category_id
   or e.place is distinct from trim(p_place) or e.starts_at is distinct from p_starts_at) then
   raise exception 'EVENT_HAS_PARTICIPANTS'; end if;
 update public.events set city_id=p_city_id,category_id=p_category_id,title=trim(p_title),description=trim(p_description),
  place=trim(p_place),starts_at=p_starts_at,capacity=p_capacity,accessibility_note=nullif(trim(p_accessibility_note),''),updated_at=now()
 where id=p_event_id;
end $$;

-- Public bucket: media is public by URL even for drafts; do not upload sensitive photos.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('event-covers','event-covers',true,1048576,array['image/jpeg']);
create policy cover_upload_own_event on storage.objects for insert to authenticated with check(
 bucket_id='event-covers' and (select public.has_current_profile())
 and (storage.foldername(name))[1]=(select auth.uid())::text
 and array_length(storage.foldername(name),1)=2
 and storage.filename(name) ~ '^[0-9a-fA-F-]{36}\.jpg$'
 and exists(select 1 from public.events e where e.id::text=(storage.foldername(name))[2] and e.owner_id=(select auth.uid())
    and e.status in ('draft','published'))
);
-- Scoped read required for delete operations; public downloads by URL do not require SELECT.
create policy cover_owner_read on storage.objects for select to authenticated using(
 bucket_id='event-covers' and (storage.foldername(name))[1]=(select auth.uid())::text
);
create policy cover_owner_delete_unused on storage.objects for delete to authenticated using(
 bucket_id='event-covers' and (storage.foldername(name))[1]=(select auth.uid())::text
 and not exists(select 1 from public.events e where e.cover_path=name and e.owner_id=(select auth.uid()))
);
-- No UPDATE policy / no upsert: replace using a new UUID.
create function public.set_event_cover(p_event_id uuid,p_path text) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_member(); e public.events%rowtype;
begin
 select * into e from public.events where id=p_event_id for update;
 if not found or e.owner_id<>uid then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if e.status not in ('draft','published') then raise exception 'EVENT_NOT_AVAILABLE'; end if;
 if p_path is not null then
  if p_path !~ ('^'||uid::text||'/'||p_event_id::text||'/[0-9a-fA-F-]{36}\.jpg$')
    or not exists(select 1 from storage.objects o where o.bucket_id='event-covers' and o.name=p_path
      and o.owner_id=uid::text) then raise exception 'INVALID_COVER'; end if;
 end if;
 update public.events set cover_path=p_path,updated_at=now() where id=p_event_id;
end $$;

create function public.publish_event(p_event_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_member(); e public.events%rowtype;
begin
 select * into e from public.events where id=p_event_id for update;
 if not found or e.owner_id<>uid then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if e.status='published' then return; end if;
 if e.status<>'draft' or e.starts_at<=now() or not exists(select 1 from public.cities c where c.id=e.city_id and c.active)
 then raise exception 'EVENT_NOT_AVAILABLE'; end if;
 if e.cover_path is not null and not exists(select 1 from storage.objects o where o.bucket_id='event-covers' and o.name=e.cover_path)
 then raise exception 'INVALID_COVER'; end if;
 update public.events set status='published',updated_at=now() where id=p_event_id;
end $$;

create function public.discard_draft(p_event_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_member(); e public.events%rowtype;
begin
 select * into e from public.events where id=p_event_id for update;
 if not found or e.owner_id<>uid then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if e.status<>'draft' then raise exception 'EVENT_NOT_AVAILABLE'; end if;
 if e.cover_path is not null or exists(select 1 from storage.objects o where o.bucket_id='event-covers'
  and o.name like uid::text||'/'||p_event_id::text||'/%') then raise exception 'REMOVE_COVER_FIRST'; end if;
 delete from public.events where id=p_event_id;
end $$;

create function public.cancel_event(p_event_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_member(); e public.events%rowtype;
begin
 select * into e from public.events where id=p_event_id for update;
 if not found or e.owner_id<>uid then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if e.status='cancelled' then return; end if;
 if e.status<>'published' or e.starts_at<=now() then raise exception 'EVENT_NOT_AVAILABLE'; end if;
 update public.events set status='cancelled',updated_at=now() where id=p_event_id;
end $$;

-- Counter trigger also handles cascading participant deletion when a user account is removed.
create function private.participant_delta() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='INSERT' then
  update public.events set participant_count=participant_count+1 where id=new.event_id;
  return new;
 else
  update public.events set participant_count=participant_count-1 where id=old.event_id;
  return old;
 end if;
end $$;
revoke all on function private.participant_delta() from public,anon,authenticated;
create trigger participant_count_trigger after insert or delete on public.event_participants
for each row execute function private.participant_delta();

create function public.join_event(p_event_id uuid) returns integer language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_member(); e public.events%rowtype; new_count integer;
begin
 -- All join/leave operations lock the same event row, avoiding last-place races.
 select * into e from public.events where id=p_event_id for update;
 if not found or e.status<>'published' or e.starts_at<=now() then raise exception 'EVENT_NOT_AVAILABLE'; end if;
 if e.owner_id=uid then raise exception 'IS_ORGANIZER'; end if;
 if exists(select 1 from public.event_participants p where p.event_id=p_event_id and p.user_id=uid) then return e.participant_count; end if;
 if exists(select 1 from public.blocked_users b where (b.user_id=uid and b.blocked_id=e.owner_id)
    or (b.user_id=e.owner_id and b.blocked_id=uid)) then raise exception 'EVENT_NOT_AVAILABLE'; end if;
 if e.participant_count>=e.capacity then raise exception 'EVENT_FULL'; end if;
 insert into public.event_participants(event_id,user_id) values(p_event_id,uid);
 select participant_count into new_count from public.events where id=p_event_id;
 return new_count;
end $$;

create function public.leave_event(p_event_id uuid) returns integer language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_verified_user(); e public.events%rowtype; new_count integer;
begin
 select * into e from public.events where id=p_event_id for update;
 if not found then raise exception 'EVENT_NOT_AVAILABLE'; end if;
 if e.owner_id=uid then raise exception 'IS_ORGANIZER'; end if;
 delete from public.event_participants where event_id=p_event_id and user_id=uid;
 select participant_count into new_count from public.events where id=p_event_id;
 return new_count;
end $$;

create function public.report_event(p_event_id uuid,p_reason public.report_reason,p_details text default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_member(); rid uuid;
begin
 if not exists(select 1 from public.events e where e.id=p_event_id and e.status in ('published','cancelled') and e.owner_id<>uid)
 then raise exception 'EVENT_NOT_AVAILABLE'; end if;
 insert into public.reports(reporter_id,event_id,reason,details) values(uid,p_event_id,p_reason,nullif(trim(p_details),''))
 on conflict(reporter_id,event_id) do nothing returning id into rid;
 if rid is null then select r.id into rid from public.reports r where r.reporter_id=uid and r.event_id=p_event_id; end if;
 return rid;
end $$;

-- Postgres functions are executable by PUBLIC by default. Lock every exposed mutation explicitly.
revoke all on function public.complete_profile(text,text,text,text),
 public.create_event(text,text,text,text,text,timestamptz,integer,text),
 public.update_event(uuid,text,text,text,text,text,timestamptz,integer,text),
 public.set_event_cover(uuid,text),public.publish_event(uuid),public.discard_draft(uuid),public.cancel_event(uuid),
 public.join_event(uuid),public.leave_event(uuid),public.report_event(uuid,public.report_reason,text)
 from public,anon,authenticated;
grant execute on function public.complete_profile(text,text,text,text),
 public.create_event(text,text,text,text,text,timestamptz,integer,text),
 public.update_event(uuid,text,text,text,text,text,timestamptz,integer,text),
 public.set_event_cover(uuid,text),public.publish_event(uuid),public.discard_draft(uuid),public.cancel_event(uuid),
 public.join_event(uuid),public.leave_event(uuid),public.report_event(uuid,public.report_reason,text)
 to authenticated;
commit;
