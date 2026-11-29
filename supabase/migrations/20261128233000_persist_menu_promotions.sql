alter table public.menu_items
  add column if not exists promotion_type text,
  add column if not exists promotion_note text,
  add column if not exists promotion_start_date date,
  add column if not exists promotion_end_date date;

alter table public.menu_items
  drop constraint if exists menu_items_promotion_type_check;
alter table public.menu_items
  add constraint menu_items_promotion_type_check
  check (
    promotion_type is null
    or promotion_type in (
      'Special Offer',
      'Limited-Time Offer',
      'Weekend Special',
      'Daily Special',
      'Seasonal Promotion',
      'Clearance Sale',
      'Happy Hour',
      'Other'
    )
  );

alter table public.menu_items
  drop constraint if exists menu_items_promotion_dates_check;
alter table public.menu_items
  add constraint menu_items_promotion_dates_check
  check (
    (promotion_start_date is null and promotion_end_date is null)
    or (
      promotion_start_date is not null
      and promotion_end_date is not null
      and promotion_end_date >= promotion_start_date
    )
  );

alter table public.menu_item_price_requests
  add column if not exists original_price numeric(10, 2),
  add column if not exists promotion_type text,
  add column if not exists promotion_note text,
  add column if not exists promotion_start_date date,
  add column if not exists promotion_end_date date;

alter table public.menu_item_price_requests
  drop constraint if exists menu_item_price_requests_requested_price_check;
alter table public.menu_item_price_requests
  drop constraint if exists menu_item_price_requests_price_change_check;
alter table public.menu_item_price_requests
  add constraint menu_item_price_requests_price_change_check
  check (
    requested_price >= 0
    and requested_price <> old_price
    and (
      not is_sale
      or original_price is null
      or (
        original_price >= 0
        and requested_price < original_price
      )
    )
  );

alter table public.menu_item_price_requests
  drop constraint if exists menu_item_price_requests_promotion_type_check;
alter table public.menu_item_price_requests
  add constraint menu_item_price_requests_promotion_type_check
  check (
    promotion_type is null
    or promotion_type in (
      'Special Offer',
      'Limited-Time Offer',
      'Weekend Special',
      'Daily Special',
      'Seasonal Promotion',
      'Clearance Sale',
      'Happy Hour',
      'Other'
    )
  );

alter table public.menu_item_price_requests
  drop constraint if exists menu_item_price_requests_promotion_dates_check;
alter table public.menu_item_price_requests
  add constraint menu_item_price_requests_promotion_dates_check
  check (
    (promotion_start_date is null and promotion_end_date is null)
    or (
      promotion_start_date is not null
      and promotion_end_date is not null
      and promotion_end_date >= promotion_start_date
    )
  );

create or replace function public.submit_menu_item_price_request(
  p_menu_item_id uuid,
  p_old_price numeric,
  p_requested_price numeric,
  p_is_sale boolean,
  p_promotion_type text,
  p_promotion_note text,
  p_promotion_start_date date,
  p_promotion_end_date date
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
  if auth.uid() is null
    or not public.is_active_staff()
    or public.is_active_staff_admin()
  then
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
    is_sale,
    original_price,
    promotion_type,
    promotion_note,
    promotion_start_date,
    promotion_end_date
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
    p_promotion_end_date
  )
  returning id into v_request_id;

  return v_request_id;
end;
$$;

create or replace function public.submit_menu_item_price_request(
  p_menu_item_id uuid,
  p_old_price numeric,
  p_requested_price numeric,
  p_is_sale boolean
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
    p_is_sale,
    null,
    null,
    null,
    null
  );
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
    false,
    null,
    null,
    null,
    null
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
          promotion_type = case when v_request.is_sale then v_request.promotion_type else null end,
          promotion_note = case when v_request.is_sale then v_request.promotion_note else null end,
          promotion_start_date = case
            when v_request.is_sale then v_request.promotion_start_date
            else null
          end,
          promotion_end_date = case
            when v_request.is_sale then v_request.promotion_end_date
            else null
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

create or replace function public.admin_set_menu_item_sale(
  p_menu_item_id uuid,
  p_old_price numeric,
  p_sale_price numeric,
  p_promotion_type text,
  p_promotion_note text,
  p_promotion_start_date date,
  p_promotion_end_date date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current_price numeric(10, 2);
  v_regular_price numeric(10, 2);
  v_is_on_sale boolean;
  v_original_price numeric(10, 2);
begin
  if auth.uid() is null or not public.is_active_staff_admin() then
    raise exception using
      errcode = '42501',
      message = 'Only an active admin can apply a sale price.';
  end if;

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

  select mi.price, mi.regular_price, mi.is_on_sale
    into v_current_price, v_regular_price, v_is_on_sale
    from public.menu_items as mi
    where mi.id = p_menu_item_id
      and mi.status = 'approved'
    for update;

  if not found or v_current_price is distinct from p_old_price then
    raise exception 'The product is not approved or its price changed. Refresh and try again.';
  end if;

  if exists (
    select 1
      from public.menu_item_price_requests as r
      where r.menu_item_id = p_menu_item_id
        and r.status = 'pending'
  ) then
    raise exception 'A price-change request is awaiting admin review.';
  end if;

  v_original_price := case
    when v_is_on_sale then coalesce(v_regular_price, v_current_price)
    else v_current_price
  end;

  if p_sale_price is null
    or p_sale_price < 0
    or p_sale_price = v_current_price
    or p_sale_price >= v_original_price
    or p_sale_price <> round(p_sale_price, 2)
  then
    raise exception 'Enter a sale price lower than the original price, to two decimal places.';
  end if;

  update public.menu_items as mi
    set price = p_sale_price,
        is_on_sale = true,
        regular_price = v_original_price,
        promotion_type = p_promotion_type,
        promotion_note = nullif(pg_catalog.btrim(p_promotion_note), ''),
        promotion_start_date = p_promotion_start_date,
        promotion_end_date = p_promotion_end_date,
        updated_at = pg_catalog.now()
    where mi.id = p_menu_item_id
      and mi.status = 'approved'
      and mi.price = v_current_price;
end;
$$;

create or replace function public.admin_set_menu_item_sale(
  p_menu_item_id uuid,
  p_old_price numeric,
  p_sale_price numeric
)
returns void
language sql
security definer
set search_path = ''
as $$
  select public.admin_set_menu_item_sale(
    p_menu_item_id,
    p_old_price,
    p_sale_price,
    'Special Offer',
    null,
    current_date,
    current_date
  );
$$;

revoke all on function public.submit_menu_item_price_request(uuid, numeric, numeric)
  from public, anon;
revoke all on function public.submit_menu_item_price_request(uuid, numeric, numeric, boolean)
  from public, anon;
revoke all on function public.submit_menu_item_price_request(uuid, numeric, numeric, boolean, text, text, date, date)
  from public, anon;
revoke all on function public.review_menu_item_price_request(uuid, boolean)
  from public, anon;
revoke all on function public.admin_set_menu_item_sale(uuid, numeric, numeric)
  from public, anon;
revoke all on function public.admin_set_menu_item_sale(uuid, numeric, numeric, text, text, date, date)
  from public, anon;

grant execute on function public.submit_menu_item_price_request(uuid, numeric, numeric)
  to authenticated;
grant execute on function public.submit_menu_item_price_request(uuid, numeric, numeric, boolean)
  to authenticated;
grant execute on function public.submit_menu_item_price_request(uuid, numeric, numeric, boolean, text, text, date, date)
  to authenticated;
grant execute on function public.review_menu_item_price_request(uuid, boolean)
  to authenticated;
grant execute on function public.admin_set_menu_item_sale(uuid, numeric, numeric)
  to authenticated;
grant execute on function public.admin_set_menu_item_sale(uuid, numeric, numeric, text, text, date, date)
  to authenticated;

notify pgrst, 'reload schema';
