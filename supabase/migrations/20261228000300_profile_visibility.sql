-- Замість «усі профілі видно всім» (рішення власниці, 2026-12-28): гості бачать лише організаторів
-- публічних зустрічей; учасник також себе, а організатор — тих, хто записався на його зустрічі.
begin;

drop policy profiles_public on public.profiles;

-- Скасована зустріч лишається публічною, тому імʼя її організатора теж видно.
create policy profiles_anon on public.profiles for select to anon using (
 exists(select 1 from public.events e where e.owner_id = profiles.id and e.status in ('published','cancelled'))
);

create policy profiles_member on public.profiles for select to authenticated using (
 id = (select auth.uid())
 or exists(select 1 from public.events e where e.owner_id = profiles.id and e.status in ('published','cancelled'))
 or exists(select 1 from public.event_participants p join public.events e on e.id = p.event_id
   where p.user_id = profiles.id and e.owner_id = (select auth.uid()))
);

commit;
