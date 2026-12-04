create or replace function public.submit_menu_item_price_request(
  p_menu_item_id uuid,
  p_old_price numeric,
  p_requested_price numeric,
  p_is_sale boolean,
  p_promotion_type text default null,
  p_promotion_note text default null,
  p_promotion_start_date date default null,
  p_promotion_end_date date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_price numeric(10, 2);
  v_regular_price numeric(10, 2);
  v_is_on_sale boolean;
  v_original_price numeric(10, 2);
  v_request_id uuid;
begin
  if auth.uid() is null or not public.is_active_staff() then
    raise exception using
      errcode = '42501',
      message = 'Only active staff can request a menu price change.';
  end if;

  select mi.price, mi.regular_price, mi.is_on_sale
    into v_old_price, v_regular_price, v_is_on_sale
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

  v_original_price := case
    when v_is_on_sale then coalesce(v_regular_price, v_old_price)
    else v_old_price
  end;

  if p_is_sale is null
    or p_requested_price is null
    or p_requested_price < 0
    or p_requested_price = v_old_price
    or p_requested_price <> round(p_requested_price, 2)
    or (p_is_sale and p_requested_price >= v_original_price)
  then
    raise exception 'Enter a different price; sale prices must be lower than the original price.';
  end if;

  if p_is_sale then
    if p_promotion_type is null
      or p_promotion_type not in (
        'Special Offer',
        'Limited-Time Offer',
        'Weekend Special',
        'Daily Special',
        'Seasonal Promotion',
        'Clearance Sale',
        'Happy Hour',
        'Other'
      )
      or p_promotion_start_date is null
      or p_promotion_end_date is null
      or p_promotion_end_date < p_promotion_start_date
    then
      raise exception 'Choose a promotion type and valid start and end dates.';
    end if;
  elsif p_promotion_type is not null
    or p_promotion_note is not null
    or p_promotion_start_date is not null
    or p_promotion_end_date is not null
  then
    raise exception 'Promotion details can only be included with a sale request.';
  end if;

  if exists (
    select 1
      from public.menu_item_price_requests as request
      where request.menu_item_id = p_menu_item_id
        and request.status = 'pending'
  ) then
    raise exception 'A price-change request is already awaiting owner approval.';
  end if;

  insert into public.menu_item_price_requests (
    menu_item_id,
    requested_by,
    old_price,
    requested_price,
    is_sale,
    original_price,
    promotion_type,
    promotion_note,
    promotion_start_date,
    promotion_end_date,
    status
  )
  values (
    p_menu_item_id,
    auth.uid(),
    v_old_price,
    p_requested_price,
    p_is_sale,
    case when p_is_sale then v_original_price else null end,
    p_promotion_type,
    nullif(pg_catalog.btrim(p_promotion_note), ''),
    p_promotion_start_date,
    p_promotion_end_date,
    'pending'
  )
  returning id into v_request_id;

  return v_request_id;
end;
$$;

drop function if exists public.submit_menu_item_price_request(uuid, numeric, numeric);
drop function if exists public.submit_menu_item_price_request(uuid, numeric, numeric, boolean);

revoke all on function public.submit_menu_item_price_request(
  uuid,
  numeric,
  numeric,
  boolean,
  text,
  text,
  date,
  date
) from public, anon;
grant execute on function public.submit_menu_item_price_request(
  uuid,
  numeric,
  numeric,
  boolean,
  text,
  text,
  date,
  date
) to authenticated;

create or replace function public.resubmit_own_menu_item_for_approval(
  p_menu_item_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_active_staff() then
    raise exception using
      errcode = '42501',
      message = 'Only active staff can resubmit menu items.';
  end if;

  update public.menu_items
    set status = 'pending',
        is_available = false,
        rejection_reason = null,
        updated_at = pg_catalog.now()
    where id = p_menu_item_id
      and created_by = auth.uid()
      and status = 'approved';

  if not found then
    raise exception 'Only your own approved menu items can be resubmitted.';
  end if;
end;
$$;

revoke all on function public.resubmit_own_menu_item_for_approval(uuid)
  from public, anon;
grant execute on function public.resubmit_own_menu_item_for_approval(uuid)
  to authenticated;

notify pgrst, 'reload schema';
