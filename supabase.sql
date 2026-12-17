-- JaryqOff: table outages + RLS + policies for anon (SELECT, INSERT)
-- Run in Supabase -> SQL Editor -> New query -> Run

create table if not exists public.outages (
  id          bigint generated always as identity primary key,
  district    text        not null,
  type        text        not null check (type in ('Electricity', 'Water', 'Heating')),
  hours       numeric     not null check (hours >= 0),
  created_at  timestamptz not null default now()
);

alter table public.outages enable row level security;

grant usage on schema public to anon;
grant select, insert on table public.outages to anon;

drop policy if exists "anon can read outages" on public.outages;
create policy "anon can read outages"
  on public.outages
  for select
  to anon
  using (true);

drop policy if exists "anon can insert outages" on public.outages;
create policy "anon can insert outages"
  on public.outages
  for insert
  to anon
  with check (
    hours >= 0
    and type in ('Electricity', 'Water', 'Heating')
    and length(trim(district)) > 0
  );
