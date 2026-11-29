create table if not exists public.menu_item_price_requests (
  id uuid primary key default gen_random_uuid(),
  menu_item_id uuid not null references public.menu_items (id) on delete cascade,
  requested_by uuid not null references auth.users (id) on delete cascade,
  old_price numeric(10, 2) not null check (old_price >= 0),
  requested_price numeric(10, 2) not null
    check (requested_price >= 0 and requested_price < old_price),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists menu_item_price_requests_menu_item_created_idx
  on public.menu_item_price_requests (menu_item_id, created_at desc);
create index if not exists menu_item_price_requests_status_created_idx
  on public.menu_item_price_requests (status, created_at desc);
create unique index if not exists menu_item_price_requests_one_pending_per_item_idx
  on public.menu_item_price_requests (menu_item_id)
  where status = 'pending';

alter table public.menu_item_price_requests enable row level security;
revoke all on public.menu_item_price_requests from public, anon, authenticated;
grant select on public.menu_item_price_requests to authenticated;

drop policy if exists "Active staff can read relevant price requests"
  on public.menu_item_price_requests;
create policy "Active staff can read relevant price requests"
  on public.menu_item_price_requests for select
  to authenticated
  using (
    public.is_active_staff()
    and (
      requested_by = auth.uid()
      or status = 'pending'
      or public.is_active_staff_admin()
    )
  );

create or replace function public.submit_menu_item_price_request(
  p_menu_item_id uuid,
  p_old_price numeric,
  p_requested_price numeric
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_price numeric(10, 2);
  v_request_id uuid;
begin
  if auth.uid() is null
    or not public.is_active_staff()
    or public.is_active_staff_admin()
  then
    raise exception using
      errcode = '42501',
      message = 'Only active staff can request a menu price change.';
  end if;

  select mi.price
    into v_old_price
    from public.menu_items as mi
    where mi.id = p_menu_item_id
      and mi.status = 'approved'
    for update;

  if not found then
    raise exception 'This menu item is not currently approved.';
  end if;

  if p_old_price is distinct from v_old_price then
    raise exception 'The current price has changed. Refresh and try again.';
  end if;

  if p_requested_price is null
    or p_requested_price < 0
    or p_requested_price >= v_old_price
    or p_requested_price <> round(p_requested_price, 2)
  then
    raise exception 'Enter a new price lower than the current price, to two decimal places.';
  end if;

  if exists (
    select 1
      from public.menu_item_price_requests as r
      where r.menu_item_id = p_menu_item_id
        and r.status = 'pending'
  ) then
    raise exception 'A price-change request is already awaiting admin approval.';
  end if;

  insert into public.menu_item_price_requests (
    menu_item_id,
    requested_by,
    old_price,
    requested_price
  )
  values (
    p_menu_item_id,
    auth.uid(),
    v_old_price,
    p_requested_price
  )
  returning id into v_request_id;

  return v_request_id;
end;
$$;

create or replace function public.review_menu_item_price_request(
  p_request_id uuid,
  p_approve boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.menu_item_price_requests%rowtype;
begin
  if auth.uid() is null or not public.is_active_staff_admin() then
    raise exception using
      errcode = '42501',
      message = 'Only an active admin can review price-change requests.';
  end if;

  if p_approve is null then
    raise exception 'Choose whether to approve or reject the request.';
  end if;

  select r.*
    into v_request
    from public.menu_item_price_requests as r
    where r.id = p_request_id
    for update;

  if not found then
    raise exception 'Price-change request not found.';
  end if;

  if v_request.status <> 'pending' then
    raise exception 'This price-change request has already been reviewed.';
  end if;

  if p_approve then
    update public.menu_items as mi
      set price = v_request.requested_price,
          updated_at = pg_catalog.now()
      where mi.id = v_request.menu_item_id
        and mi.price = v_request.old_price
        and mi.status = 'approved';

    if not found then
      raise exception 'The product price changed after this request. Review the current price before approving.';
    end if;
  end if;

  update public.menu_item_price_requests
    set status = case when p_approve then 'approved' else 'rejected' end,
        reviewed_by = auth.uid(),
        reviewed_at = pg_catalog.now()
    where id = p_request_id;
end;
$$;

revoke all on function public.submit_menu_item_price_request(uuid, numeric, numeric)
  from public, anon;
revoke all on function public.review_menu_item_price_request(uuid, boolean)
  from public, anon;
grant execute on function public.submit_menu_item_price_request(uuid, numeric, numeric)
  to authenticated;
grant execute on function public.review_menu_item_price_request(uuid, boolean)
  to authenticated;

notify pgrst, 'reload schema';
