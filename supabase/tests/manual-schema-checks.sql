-- Run against local database only. Throws on failed assertion.
begin;
do $$
declare t text;
begin
 foreach t in array array['settlements','categories','app_policy_versions','profiles','profile_consents','events','event_participants','bookmarks','blocked_users','reports'] loop
   if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace
     where n.nspname='public' and c.relname=t and c.relrowsecurity) then
     raise exception 'missing RLS: %',t;
   end if;
 end loop;
 if has_table_privilege('anon','public.events','INSERT')
    or has_table_privilege('authenticated','public.events','UPDATE')
    or has_table_privilege('authenticated','public.event_participants','INSERT')
    or has_table_privilege('anon','public.profile_consents','SELECT')
    or has_table_privilege('authenticated','public.reports','UPDATE') then raise exception 'unsafe grants'; end if;
 if has_function_privilege('anon','public.join_event(uuid)','EXECUTE')
    or not has_function_privilege('authenticated','public.join_event(uuid)','EXECUTE')
    or has_function_privilege('authenticated','private.require_member()','EXECUTE') then raise exception 'unsafe RPC grants'; end if;
 if not exists(select 1 from storage.buckets where id='event-covers' and public and file_size_limit=1048576) then raise exception 'bucket mismatch'; end if;
 if not exists(select 1 from public.settlements where id='UA56060470010041018' and is_active and is_launched) then raise exception 'pilot city missing'; end if;
 if (select count(*) from public.categories)<>8 then raise exception 'category count mismatch'; end if;
 if not exists(select 1 from pg_trigger where tgrelid='public.event_participants'::regclass
   and tgname='participant_count_trigger' and not tgisinternal) then raise exception 'counter trigger missing'; end if;
end $$;
rollback;
