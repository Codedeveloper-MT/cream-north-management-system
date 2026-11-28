create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) > 0),
  category text,
  price numeric(10, 2) not null check (price >= 0),
  is_available boolean not null default false,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'approved' or not is_available)
);

create index if not exists menu_items_status_created_at_idx
  on public.menu_items (status, created_at);
create index if not exists menu_items_created_by_idx
  on public.menu_items (created_by, created_at);

create or replace function public.is_active_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_profiles
    where id = auth.uid()
      and is_active
  );
$$;

create or replace function public.is_active_staff_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_profiles
    where id = auth.uid()
      and is_active
      and role = 'admin'
  );
$$;

revoke all on function public.is_active_staff() from public, anon;
revoke all on function public.is_active_staff_admin() from public, anon;
grant execute on function public.is_active_staff() to authenticated;
grant execute on function public.is_active_staff_admin() to authenticated;

alter table public.menu_items enable row level security;
revoke all on public.menu_items from anon, authenticated;
grant select on public.menu_items to anon, authenticated;
grant insert (name, category, price, created_by, status),
  delete on public.menu_items to authenticated;
grant update (name, category, price, is_available, status, rejection_reason)
  on public.menu_items to authenticated;

drop policy if exists "Anyone can read available menu items" on public.menu_items;
create policy "Anyone can read available menu items"
  on public.menu_items for select
  to anon
  using (status = 'approved' and is_available);

drop policy if exists "Users can read visible menu items" on public.menu_items;
create policy "Users can read visible menu items"
  on public.menu_items for select
  to authenticated
  using (
    (status = 'approved' and is_available)
    or created_by = auth.uid()
    or public.is_active_staff_admin()
  );

drop policy if exists "Active staff can submit pending menu items" on public.menu_items;
create policy "Active staff can submit pending menu items"
  on public.menu_items for insert
  to authenticated
  with check (
    public.is_active_staff()
    and not public.is_active_staff_admin()
    and created_by = auth.uid()
    and status = 'pending'
    and not is_available
  );

drop policy if exists "Active admins can insert menu items" on public.menu_items;
create policy "Active admins can insert menu items"
  on public.menu_items for insert
  to authenticated
  with check (public.is_active_staff_admin());

drop policy if exists "Staff can update own pending menu items" on public.menu_items;
create policy "Staff can update own pending menu items"
  on public.menu_items for update
  to authenticated
  using (
    public.is_active_staff()
    and not public.is_active_staff_admin()
    and created_by = auth.uid()
    and status in ('pending', 'rejected')
  )
  with check (
    public.is_active_staff()
    and not public.is_active_staff_admin()
    and created_by = auth.uid()
    and status = 'pending'
    and not is_available
  );

drop policy if exists "Active admins can update menu items" on public.menu_items;
create policy "Active admins can update menu items"
  on public.menu_items for update
  to authenticated
  using (public.is_active_staff_admin())
  with check (public.is_active_staff_admin());

drop policy if exists "Staff can withdraw own pending menu items" on public.menu_items;
create policy "Staff can withdraw own pending menu items"
  on public.menu_items for delete
  to authenticated
  using (
    public.is_active_staff()
    and not public.is_active_staff_admin()
    and created_by = auth.uid()
    and status in ('pending', 'rejected')
  );

drop policy if exists "Active admins can delete menu items" on public.menu_items;
create policy "Active admins can delete menu items"
  on public.menu_items for delete
  to authenticated
  using (public.is_active_staff_admin());
