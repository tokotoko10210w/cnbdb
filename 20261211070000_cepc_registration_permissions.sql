-- CEPCOM registration table + least-privilege access.
-- Safe to run when public.registrations already exists.

create table if not exists public.registrations (
  id bigint generated always as identity primary key,
  first_name text not null,
  last_name text not null,
  email text not null unique,
  created_at timestamptz not null default now()
);

alter table public.registrations enable row level security;

grant usage on schema public to anon, authenticated;

-- Visitors may insert registration data, but may not read/update/delete it.
revoke all on table public.registrations from public, anon, authenticated;
grant insert on table public.registrations to anon, authenticated;

-- Authenticated users have SELECT at the SQL privilege level, but RLS below
-- limits returned rows to the CEPCOM admin account only.
grant select on table public.registrations to authenticated;

drop policy if exists "Visitors can register" on public.registrations;
drop policy if exists "Anyone can register" on public.registrations;
drop policy if exists "Public can create registrations" on public.registrations;
create policy "Public can create registrations"
on public.registrations
for insert
to anon, authenticated
with check (
  char_length(btrim(first_name)) between 1 and 60
  and char_length(btrim(last_name)) between 1 and 60
  and char_length(btrim(email)) between 3 and 254
  and email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
);

drop policy if exists "Only CEPCOM admin can view registrations" on public.registrations;
create policy "Only CEPCOM admin can view registrations"
on public.registrations
for select
to authenticated
using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'cepcom00@gmail.com');
