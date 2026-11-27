create table if not exists public.staff (
  id uuid primary key references auth.users (id) on delete cascade,
  staff_number text not null unique
    check (
      staff_number = upper(regexp_replace(btrim(staff_number), '\s+', '', 'g'))
      and length(staff_number) between 2 and 32
    ),
  full_name text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.staff enable row level security;

revoke all on public.staff from anon, authenticated;
grant select on public.staff to authenticated;

drop policy if exists "Staff can read own record" on public.staff;
create policy "Staff can read own record"
  on public.staff for select
  to authenticated
  using (auth.uid() = id);
