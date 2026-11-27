-- Run in Supabase SQL Editor for projects not applying migrations.
-- Safe to run again after the profile tables have been created.

do $$
begin
  if to_regclass('public.staff_profiles') is null
    and to_regclass('public.staff') is not null then
    alter table public.staff rename to staff_profiles;
  end if;
end;
$$;

create table if not exists public.staff_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  staff_number text not null unique,
  full_name text not null default '',
  email text,
  phone_number text,
  address text not null default '',
  role text not null default 'staff',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'staff_profiles'
      and column_name = 'active'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public'
      and table_name = 'staff_profiles'
      and column_name = 'is_active'
  ) then
    alter table public.staff_profiles rename column active to is_active;
  end if;
end;
$$;

alter table public.staff_profiles
  add column if not exists email text,
  add column if not exists phone_number text,
  add column if not exists address text not null default '',
  add column if not exists role text not null default 'staff',
  add column if not exists is_active boolean not null default true;

update public.staff_profiles as staff
set
  email = coalesce(staff.email, auth_user.email),
  phone_number = coalesce(staff.phone_number, auth_user.phone),
  full_name = case
    when staff.full_name = '' then
      coalesce(auth_user.raw_user_meta_data ->> 'full_name', staff.full_name)
    else staff.full_name
  end
from auth.users as auth_user
where auth_user.id = staff.id;

alter table public.staff_profiles enable row level security;
revoke all on public.staff_profiles from anon, authenticated;
grant select on public.staff_profiles to authenticated;

drop policy if exists "Staff can read own record" on public.staff_profiles;
drop policy if exists "Staff can read own profile" on public.staff_profiles;
create policy "Staff can read own profile"
  on public.staff_profiles for select
  to authenticated
  using (auth.uid() = id);

create table if not exists public.customer_profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text,
  phone_number text,
  address text not null default '',
  created_at timestamptz not null default now()
);

alter table public.customer_profiles enable row level security;
revoke all on public.customer_profiles from anon, authenticated;
grant select on public.customer_profiles to authenticated;
grant update (full_name, phone_number, address)
  on public.customer_profiles to authenticated;

drop policy if exists "Customers read own profile" on public.customer_profiles;
create policy "Customers read own profile"
  on public.customer_profiles for select
  to authenticated
  using (auth.uid() = id);

drop policy if exists "Customers update own profile" on public.customer_profiles;
create policy "Customers update own profile"
  on public.customer_profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

do $$
begin
  if to_regclass('public.profiles') is not null then
    execute $migration$
      insert into public.customer_profiles (id, full_name, email, phone_number)
      select profile.id, profile.full_name, profile.email, profile.phone
      from public.profiles as profile
      where coalesce(profile.role, 'customer') = 'customer'
        and not exists (
          select 1 from public.staff_profiles as staff where staff.id = profile.id
        )
      on conflict (id) do nothing
    $migration$;
  end if;
end;
$$;

insert into public.customer_profiles (id, full_name, email, phone_number)
select
  auth_user.id,
  coalesce(auth_user.raw_user_meta_data ->> 'full_name', ''),
  coalesce(auth_user.raw_user_meta_data ->> 'email', auth_user.email),
  coalesce(auth_user.raw_user_meta_data ->> 'phone', auth_user.phone)
from auth.users as auth_user
where not exists (
  select 1 from public.staff_profiles as staff where staff.id = auth_user.id
)
on conflict (id) do nothing;

delete from public.customer_profiles as customer
using public.staff_profiles as staff
where customer.id = staff.id;

create or replace function public.remove_customer_profile_for_staff()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.customer_profiles where id = new.id;
  return new;
end;
$$;

drop trigger if exists remove_customer_profile_for_staff on public.staff_profiles;
create trigger remove_customer_profile_for_staff
  after insert on public.staff_profiles
  for each row execute function public.remove_customer_profile_for_staff();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.customer_profiles (id, full_name, email, phone_number)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'email', new.email),
    coalesce(new.raw_user_meta_data ->> 'phone', new.phone)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.customer_profiles (id, full_name, email, phone_number)
select
  auth_user.id,
  coalesce(auth_user.raw_user_meta_data ->> 'full_name', ''),
  coalesce(auth_user.raw_user_meta_data ->> 'email', auth_user.email),
  coalesce(auth_user.raw_user_meta_data ->> 'phone', auth_user.phone)
from auth.users as auth_user
where not exists (
  select 1 from public.staff_profiles as staff where staff.id = auth_user.id
)
on conflict (id) do nothing;
