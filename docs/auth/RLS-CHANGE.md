# Required access migration — phone-only
Початкова міграція Razom має private.require_verified_user() і private.has_current_profile(uid), обидві перевіряють auth.users.email_confirmed_at. Це помилково заблокує phone-only користувача, навіть якщо SMS verified.
 
## Порядок
1. Аудитувати фактичну local schema, імена, grants, SECURITY DEFINER functions, policies, generated types, auth.users verification columns (read schema, не дані). Не редагувати вже застосовану міграцію. Створити нову timestamped migration після згоди. Якщо схеми інші, адаптувати; не застосовувати зразок сліпо.
2. Verification predicate: authenticated uid, не anonymous, не banned/deleted; email непорожній і email_confirmed_at not null АБО phone непорожній і phone_confirmed_at not null. Використати trusted auth.users columns (не user_metadata та не client-provided boolean). Retain current authorization checks, consent and profile. Установити search_path='' та schema-qualified references. No new public arbitrary-UID RPC. Preserve grants/owners. Заборонити direct writes.
3. Змінити обидві функції одночасно; ensure all require_member(), policies, set_event_cover etc і leave_event працюють за тією самою verified policy. Не вимагати email у complete_profile. Не змінювати event capacity/lock/RLS. 
4. QA: confirmed email only, Google verified, phone-only, unverified, anonymous, banned, stale consent, spoof client; anon cannot RPC, cannot read other private data, verify current profile only; join race unchanged. DB tests локально, no remote reset.

## Draft SQL (відповідає попередній схематичній міграції, не готова до запуску)
Перевір is_anonymous та banned_until columns, owner/visibility, correct role grants, актуальну назву всіх таблиць перед перетворенням на нову migration.
```sql
begin;
create or replace function private.is_verified_identity(p_uid uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select p_uid is not null and exists (
   select 1 from auth.users u where u.id=p_uid
   and not coalesce(u.is_anonymous,false)
   and (u.banned_until is null or u.banned_until <= now())
   and ((nullif(trim(u.email),'') is not null and u.email_confirmed_at is not null)
     or (nullif(trim(u.phone),'') is not null and u.phone_confirmed_at is not null))
 );
$$;
revoke all on function private.is_verified_identity(uuid) from public,anon,authenticated;

create or replace function private.require_verified_user() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if not private.is_verified_identity(uid) then
  raise exception 'AUTH_REQUIRED' using errcode='42501';
 end if;
 return uid;
end $$;
revoke all on function private.require_verified_user() from public,anon,authenticated;

create or replace function private.has_current_profile(uid uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select private.is_verified_identity(uid)
  and exists(select 1 from public.profiles p where p.id=uid)
  and exists(
    select 1 from public.profile_consents c cross join public.app_policy_versions v
    where c.user_id=uid and c.terms_version=v.terms_version and c.privacy_version=v.privacy_version
  );
$$;
revoke all on function private.has_current_profile(uuid) from public,anon,authenticated;
commit;
```
Важливо: public.has_current_profile() існує як caller-only wrapper. Не надавай execute приватній функції з uid-параметром authenticated/anon. Не видаляй існуючі RLS policies. Draft не виконано в PostgreSQL; перевір і адаптуй перед міграцією. 
