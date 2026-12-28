-- Довідник населених пунктів (КАТОТТГ) замість таблиці cities. Наявні профілі й зустрічі переносяться.
-- Повний довідник завантажує scripts/import-settlements.mjs; тут лише чотири міста, потрібні для перенесення.
begin;
create extension if not exists pg_trgm with schema extensions;

-- Єдине правило нормалізації для збереженої назви та запиту: Unicode, апострофи, пробіли, регістр.
create function public.normalize_settlement_text(p_text text) returns text
language sql immutable parallel safe set search_path='' as $$
 select lower(btrim(regexp_replace(translate(normalize(coalesce(p_text,''),NFC),'’ʼ‘′`',$q$'''''$q$),'\s+',' ','g')))
$$;

create table public.settlements (
  id text primary key check (id ~ '^UA[0-9]{17}$'),
  name text not null,
  type text not null check (type in ('city','village','settlement')),
  region_name text,
  district_name text,
  community_name text,
  search_name text not null generated always as (public.normalize_settlement_text(name)) stored,
  -- is_active: чинність у довіднику. is_launched: чи працює тут сервіс.
  is_active boolean not null default true,
  is_launched boolean not null default false,
  popular_rank smallint
);
create index settlements_prefix_idx on public.settlements (search_name text_pattern_ops);
create index settlements_trgm_idx on public.settlements using gin (search_name extensions.gin_trgm_ops);

revoke all on public.settlements from public,anon,authenticated;
grant select on public.settlements to anon,authenticated;
alter table public.settlements enable row level security;
create policy settlements_public on public.settlements for select to anon,authenticated using (true);

insert into public.settlements(id,name,type,region_name,district_name,community_name,is_launched,popular_rank) values
 ('UA56060470010041018','Рівне','city','Рівненська область','Рівненський район','Рівненська громада',true,1),
 ('UA80000000000093317','Київ','city',null,null,null,false,2),
 ('UA46060250010015970','Львів','city','Львівська область','Львівський район','Львівська громада',false,3),
 ('UA07080170010083384','Луцьк','city','Волинська область','Луцький район','Луцька громада',false,4);

create temporary table city_codes(old_id text primary key, new_id text not null) on commit drop;
insert into city_codes values
 ('rivne','UA56060470010041018'),('kyiv','UA80000000000093317'),('lviv','UA46060250010015970'),('lutsk','UA07080170010083384');

alter table public.profiles drop constraint profiles_city_id_fkey;
alter table public.events drop constraint events_city_id_fkey;
alter table public.profiles rename column city_id to settlement_id;
alter table public.events rename column city_id to settlement_id;
update public.profiles p set settlement_id=m.new_id from city_codes m where p.settlement_id=m.old_id;
update public.events e set settlement_id=m.new_id from city_codes m where e.settlement_id=m.old_id;
alter table public.profiles add constraint profiles_settlement_id_fkey foreign key (settlement_id) references public.settlements(id);
alter table public.events add constraint events_settlement_id_fkey foreign key (settlement_id) references public.settlements(id);
drop table public.cities;

-- Пошук: «назва» або «назва, область чи район» (однакових назв бувають десятки).
create function public.search_settlements(p_query text, p_limit integer default 15)
returns setof public.settlements language plpgsql stable set search_path='' as $$
declare
 q text:=public.normalize_settlement_text(split_part(coalesce(p_query,''),',',1));
 area text:=public.normalize_settlement_text(split_part(coalesce(p_query,''),',',2));
 pattern text;
begin
 if char_length(q) not between 2 and 60 then return; end if;
 pattern:=replace(replace(replace(q,'\','\\'),'%','\%'),'_','\_');
 return query
  select s.* from public.settlements s
  where s.is_active
   and (s.search_name like pattern||'%'
     or (char_length(q)>=3 and (s.search_name like '%'||pattern||'%' or s.search_name operator(extensions.%) q)))
   and (area='' or strpos(public.normalize_settlement_text(concat_ws(' ',s.region_name,s.district_name,s.community_name)),area)>0)
  order by case when s.search_name=q then 0 when s.search_name like pattern||'%' then 1
      when s.search_name like '%'||pattern||'%' then 2 else 3 end,
    s.is_launched desc, s.popular_rank nulls last, extensions.similarity(s.search_name,q) desc,
    case s.type when 'city' then 0 when 'settlement' then 1 else 2 end,
    s.name, s.region_name nulls first, s.district_name, s.community_name, s.id
  limit least(greatest(coalesce(p_limit,15),1),16);
end $$;
revoke all on function public.search_settlements(text,integer), public.normalize_settlement_text(text) from public;
grant execute on function public.search_settlements(text,integer), public.normalize_settlement_text(text) to anon,authenticated;

-- Імена параметрів змінилися, тому функції створюються заново з тими самими перевірками.
drop function public.complete_profile(text,text,text,text);
drop function public.create_event(text,text,text,text,text,timestamptz,integer,text);
drop function public.update_event(uuid,text,text,text,text,text,timestamptz,integer,text);

create function public.complete_profile(p_display_name text,p_settlement_id text,p_terms_version text,p_privacy_version text)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_verified_user();
begin
 if p_display_name is null or char_length(trim(p_display_name)) not between 2 and 40 then raise exception 'INVALID_NAME'; end if;
 -- Профіль може бути з будь-якого чинного населеного пункту, навіть де сервіс ще не запущено.
 if not exists(select 1 from public.settlements s where s.id=p_settlement_id and s.is_active) then raise exception 'INVALID_SETTLEMENT'; end if;
 if not exists(select 1 from public.app_policy_versions v where v.terms_version=p_terms_version and v.privacy_version=p_privacy_version) then raise exception 'INVALID_POLICY_VERSION'; end if;
 insert into public.profiles(id,display_name,settlement_id) values(uid,trim(p_display_name),p_settlement_id)
 on conflict(id) do update set display_name=excluded.display_name,settlement_id=excluded.settlement_id;
 insert into public.profile_consents(user_id,terms_version,privacy_version) values(uid,p_terms_version,p_privacy_version)
 on conflict do nothing;
end $$;

create function public.create_event(p_settlement_id text,p_category_id text,p_title text,p_description text,p_place text,
 p_starts_at timestamptz,p_capacity integer,p_accessibility_note text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_member(); eid uuid;
begin
 if p_starts_at is null or p_starts_at<=now() then raise exception 'INVALID_DATE'; end if;
 if not exists(select 1 from public.settlements s where s.id=p_settlement_id and s.is_active and s.is_launched) then raise exception 'INVALID_SETTLEMENT'; end if;
 insert into public.events(owner_id,settlement_id,category_id,title,description,place,starts_at,capacity,accessibility_note)
 values(uid,p_settlement_id,p_category_id,trim(p_title),trim(p_description),trim(p_place),p_starts_at,p_capacity,nullif(trim(p_accessibility_note),''))
 returning id into eid;
 return eid;
end $$;

create function public.update_event(p_event_id uuid,p_settlement_id text,p_category_id text,p_title text,p_description text,p_place text,
 p_starts_at timestamptz,p_capacity integer,p_accessibility_note text default null)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_member(); e public.events%rowtype;
begin
 select * into e from public.events where id=p_event_id for update;
 if not found or e.owner_id<>uid then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if e.status not in ('draft','published') or (e.status='published' and e.starts_at<=now()) then raise exception 'EVENT_NOT_AVAILABLE'; end if;
 if p_starts_at is null or p_starts_at<=now() then raise exception 'INVALID_DATE'; end if;
 if not exists(select 1 from public.settlements s where s.id=p_settlement_id and s.is_active and s.is_launched) then raise exception 'INVALID_SETTLEMENT'; end if;
 if p_capacity is null or p_capacity<e.participant_count then raise exception 'INVALID_CAPACITY'; end if;
 if e.participant_count>1 and (e.settlement_id is distinct from p_settlement_id or e.category_id is distinct from p_category_id
   or e.place is distinct from trim(p_place) or e.starts_at is distinct from p_starts_at) then
   raise exception 'EVENT_HAS_PARTICIPANTS'; end if;
 update public.events set settlement_id=p_settlement_id,category_id=p_category_id,title=trim(p_title),description=trim(p_description),
  place=trim(p_place),starts_at=p_starts_at,capacity=p_capacity,accessibility_note=nullif(trim(p_accessibility_note),''),updated_at=now()
 where id=p_event_id;
end $$;

create or replace function public.publish_event(p_event_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_member(); e public.events%rowtype;
begin
 select * into e from public.events where id=p_event_id for update;
 if not found or e.owner_id<>uid then raise exception 'FORBIDDEN' using errcode='42501'; end if;
 if e.status='published' then return; end if;
 if e.status<>'draft' or e.starts_at<=now() or not exists(select 1 from public.settlements s where s.id=e.settlement_id and s.is_active and s.is_launched)
 then raise exception 'EVENT_NOT_AVAILABLE'; end if;
 if e.cover_path is not null and not exists(select 1 from storage.objects o where o.bucket_id='event-covers' and o.name=e.cover_path)
 then raise exception 'INVALID_COVER'; end if;
 update public.events set status='published',updated_at=now() where id=p_event_id;
end $$;

revoke all on function public.complete_profile(text,text,text,text),
 public.create_event(text,text,text,text,text,timestamptz,integer,text),
 public.update_event(uuid,text,text,text,text,text,timestamptz,integer,text)
 from public,anon,authenticated;
grant execute on function public.complete_profile(text,text,text,text),
 public.create_event(text,text,text,text,text,timestamptz,integer,text),
 public.update_event(uuid,text,text,text,text,text,timestamptz,integer,text)
 to authenticated;
commit;
