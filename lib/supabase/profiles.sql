-- Run this once in Supabase: SQL Editor -> New query -> paste everything -> Run.
-- It is safe to run again.

-- 1. Profiles table: one row per account, linked to Supabase Auth.
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null default '',
  email      text,
  phone      text,
  created_at timestamptz not null default now()
);

-- Keep email optional so profiles also support phone-only users.
alter table public.profiles
  alter column email drop not null;
alter table public.profiles
  add column if not exists phone text;

-- Role column (also added if the table already existed without it).
alter table public.profiles
  add column if not exists role text not null default 'customer'
  check (role in ('customer', 'staff', 'admin'));

-- 2. Row Level Security: people can only see and change their own row.
alter table public.profiles enable row level security;

drop policy if exists "Users read own profile" on public.profiles;
create policy "Users read own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users update own profile" on public.profiles;
create policy "Users update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Only the name can be edited from the app (not role, email, phone, id or created_at).
revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

-- 3. Trigger: create the profile automatically whenever an account is created.
-- The role is NOT read from the sign-up data, because anyone can send any
-- value there. Everyone starts as 'customer'; change a role yourself in SQL.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'email', new.email),
    coalesce(new.raw_user_meta_data ->> 'phone', new.phone)
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4. Give profiles to accounts that were created before this trigger existed.
insert into public.profiles as profiles (id, full_name, email, phone)
select
  id,
  coalesce(raw_user_meta_data ->> 'full_name', ''),
  coalesce(raw_user_meta_data ->> 'email', email),
  coalesce(raw_user_meta_data ->> 'phone', phone)
from auth.users
on conflict (id) do update
set
  full_name = case
    when profiles.full_name = '' then excluded.full_name
    else profiles.full_name
  end,
  email = coalesce(profiles.email, excluded.email),
  phone = coalesce(profiles.phone, excluded.phone);

-- Normalize phone numbers so registration and phone sign-in use the same value.
with cleaned_phones as (
  select id, regexp_replace(phone, '[^0-9]', '', 'g') as digits
  from public.profiles
  where phone is not null
)
update public.profiles as profiles
set phone = case
  when cleaned_phones.digits = '' then null
  when cleaned_phones.digits like '00%' then '+' || substring(cleaned_phones.digits from 3)
  when cleaned_phones.digits like '0%' then '+27' || substring(cleaned_phones.digits from 2)
  else '+' || cleaned_phones.digits
end
from cleaned_phones
where profiles.id = cleaned_phones.id;
