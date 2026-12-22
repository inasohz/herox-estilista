-- Panel privado Herox Estilista
-- Ejecutar una vez en Supabase Dashboard -> SQL Editor -> Run

create table if not exists public.site_visits (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  path text not null default '/',
  referrer text,
  session_id text
);

create table if not exists public.service_clicks (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  service text not null,
  category text not null default 'General',
  session_id text
);

create index if not exists site_visits_created_at_idx on public.site_visits (created_at desc);
create index if not exists service_clicks_created_at_idx on public.service_clicks (created_at desc);
create index if not exists service_clicks_service_idx on public.service_clicks (service);

alter table public.site_visits enable row level security;
alter table public.service_clicks enable row level security;

revoke all on table public.site_visits from anon, authenticated;
revoke all on table public.service_clicks from anon, authenticated;

grant usage on schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

grant insert on table public.site_visits to anon, authenticated;
grant insert on table public.service_clicks to anon, authenticated;
grant select on table public.site_visits to authenticated;
grant select on table public.service_clicks to authenticated;

drop policy if exists "site_visits_insert_public" on public.site_visits;
drop policy if exists "site_visits_select_admin" on public.site_visits;
drop policy if exists "service_clicks_insert_public" on public.service_clicks;
drop policy if exists "service_clicks_select_admin" on public.service_clicks;

create policy "site_visits_insert_public"
on public.site_visits
for insert
to anon, authenticated
with check (true);

create policy "site_visits_select_admin"
on public.site_visits
for select
to authenticated
using ((auth.jwt() ->> 'email') = 'aronivansoto@protonmail.com');

create policy "service_clicks_insert_public"
on public.service_clicks
for insert
to anon, authenticated
with check (true);

create policy "service_clicks_select_admin"
on public.service_clicks
for select
to authenticated
using ((auth.jwt() ->> 'email') = 'aronivansoto@protonmail.com');

create or replace function public.admin_visits_summary()
returns json
language sql
stable
security invoker
set search_path = public
as $$
  with local_today as (
    select (date_trunc('day', now() at time zone 'America/Santiago') at time zone 'America/Santiago') as start_at
  )
  select json_build_object(
    'total', (select count(*) from public.site_visits),
    'today', (select count(*) from public.site_visits, local_today where created_at >= local_today.start_at),
    'last_7_days', (select count(*) from public.site_visits where created_at >= now() - interval '7 days'),
    'last_30_days', (select count(*) from public.site_visits where created_at >= now() - interval '30 days')
  );
$$;

create or replace function public.admin_service_clicks(p_range text default 'all')
returns table (service text, category text, clicks bigint)
language sql
stable
security invoker
set search_path = public
as $$
  with local_today as (
    select (date_trunc('day', now() at time zone 'America/Santiago') at time zone 'America/Santiago') as start_at
  )
  select
    sc.service,
    coalesce(sc.category, 'General') as category,
    count(*)::bigint as clicks
  from public.service_clicks sc
  cross join local_today lt
  where case p_range
    when 'today' then sc.created_at >= lt.start_at
    when '7d' then sc.created_at >= now() - interval '7 days'
    when '30d' then sc.created_at >= now() - interval '30 days'
    else true
  end
  group by sc.service, coalesce(sc.category, 'General')
  order by clicks desc, sc.service asc;
$$;

revoke all on function public.admin_visits_summary() from public, anon;
revoke all on function public.admin_service_clicks(text) from public, anon;
grant execute on function public.admin_visits_summary() to authenticated;
grant execute on function public.admin_service_clicks(text) to authenticated;
