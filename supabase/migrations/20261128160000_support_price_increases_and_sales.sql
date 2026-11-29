alter table public.menu_items
  add column if not exists regular_price numeric(10, 2);

alter table public.menu_items
  add column if not exists is_on_sale boolean not null default false;

update public.menu_items
  set regular_price = price
  where regular_price is null;

alter table public.menu_items
  alter column regular_price set not null;

alter table public.menu_items
  drop constraint if exists menu_items_sale_price_consistency_check;
alter table public.menu_items
  add constraint menu_items_sale_price_consistency_check
  check (
    (is_on_sale and regular_price > price)
    or (not is_on_sale and regular_price = price)
  );

create or replace function public.sync_menu_item_price_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.is_on_sale then
    if new.regular_price is null then
      if tg_op = 'UPDATE' then
        new.regular_price := coalesce(old.regular_price, old.price);
      else
        raise exception 'A regular price is required for sale items.';
      end if;
    end if;

    if new.regular_price <= new.price then
      raise exception 'The sale price must be lower than the regular price.';
    end if;
  else
    new.regular_price := new.price;
  end if;

  return new;
end;
$$;

drop trigger if exists sync_menu_item_price_fields on public.menu_items;
create trigger sync_menu_item_price_fields
  before insert or update on public.menu_items
  for each row
  execute function public.sync_menu_item_price_fields();

alter table public.menu_item_price_requests
  add column if not exists is_sale boolean not null default false;

alter table public.menu_item_price_requests
  drop constraint if exists menu_item_price_requests_requested_price_check;
alter table public.menu_item_price_requests
  drop constraint if exists menu_item_price_requests_price_change_check;
alter table public.menu_item_price_requests
  add constraint menu_item_price_requests_price_change_check
  check (
    requested_price >= 0
    and requested_price <> old_price
    and (not is_sale or requested_price < old_price)
  );

create or replace function public.submit_menu_item_price_request(
  p_menu_item_id uuid,
  p_old_price numeric,
  p_requested_price numeric,
  p_is_sale boolean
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

  if p_is_sale is null
    or p_requested_price is null
    or p_requested_price < 0
    or p_requested_price = v_old_price
    or p_requested_price <> round(p_requested_price, 2)
    or (p_is_sale and p_requested_price >= v_old_price)
  then
    raise exception 'Enter a different price; sale prices must be lower than the current price.';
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
    requested_price,
    is_sale
  )
  values (
    p_menu_item_id,
    auth.uid(),
    v_old_price,
    p_requested_price,
    p_is_sale
  )
  returning id into v_request_id;

  return v_request_id;
end;
$$;

create or replace function public.submit_menu_item_price_request(
  p_menu_item_id uuid,
  p_old_price numeric,
  p_requested_price numeric
)
returns uuid
language sql
security definer
set search_path = ''
as $$
  select public.submit_menu_item_price_request(
    p_menu_item_id,
    p_old_price,
    p_requested_price,
    false
  );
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
          is_on_sale = v_request.is_sale,
          regular_price = case
            when v_request.is_sale then coalesce(mi.regular_price, mi.price)
            else v_request.requested_price
          end,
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

revoke all on function public.sync_menu_item_price_fields() from public, anon;
revoke all on function public.submit_menu_item_price_request(uuid, numeric, numeric)
  from public, anon;
revoke all on function public.submit_menu_item_price_request(uuid, numeric, numeric, boolean)
  from public, anon;
revoke all on function public.review_menu_item_price_request(uuid, boolean)
  from public, anon;
grant execute on function public.submit_menu_item_price_request(uuid, numeric, numeric)
  to authenticated;
grant execute on function public.submit_menu_item_price_request(uuid, numeric, numeric, boolean)
  to authenticated;
grant execute on function public.review_menu_item_price_request(uuid, boolean)
  to authenticated;
grant execute on function public.sync_menu_item_price_fields()
  to authenticated;

notify pgrst, 'reload schema';
