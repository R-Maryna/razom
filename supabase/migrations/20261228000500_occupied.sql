-- Тимчасово окуповані населені пункти поки недоступні для вибору.
-- Ознаку проставляє scripts/import-settlements.mjs за data/occupied-settlements.txt.
begin;
alter table public.settlements add column is_occupied boolean not null default false;

create or replace function public.search_settlements(p_query text, p_limit integer default 15)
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
  where s.is_active and not s.is_occupied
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

create or replace function public.complete_profile(p_display_name text,p_settlement_id text,p_terms_version text,p_privacy_version text)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=private.require_verified_user();
begin
 if p_display_name is null or char_length(trim(p_display_name)) not between 2 and 40 then raise exception 'INVALID_NAME'; end if;
 -- Профіль може бути з будь-якого чинного населеного пункту, навіть де сервіс ще не запущено.
 if not exists(select 1 from public.settlements s where s.id=p_settlement_id and s.is_active and not s.is_occupied) then raise exception 'INVALID_SETTLEMENT'; end if;
 if not exists(select 1 from public.app_policy_versions v where v.terms_version=p_terms_version and v.privacy_version=p_privacy_version) then raise exception 'INVALID_POLICY_VERSION'; end if;
 insert into public.profiles(id,display_name,settlement_id) values(uid,trim(p_display_name),p_settlement_id)
 on conflict(id) do update set display_name=excluded.display_name,settlement_id=excluded.settlement_id;
 insert into public.profile_consents(user_id,terms_version,privacy_version) values(uid,p_terms_version,p_privacy_version)
 on conflict do nothing;
end $$;
commit;
