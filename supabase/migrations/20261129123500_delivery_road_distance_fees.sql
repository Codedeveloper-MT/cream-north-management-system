alter table public.customer_orders
  add column if not exists delivery_distance_km numeric(8, 2)
    check (delivery_distance_km is null or delivery_distance_km >= 0);

do $$
begin
  if not exists (
    select 1
    from pg_catalog.pg_constraint
    where conname = 'customer_orders_delivery_address_required'
      and conrelid = 'public.customer_orders'::regclass
  ) then
    alter table public.customer_orders
      add constraint customer_orders_delivery_address_required
      check (
        fulfillment_method <> 'delivery'
        or nullif(pg_catalog.btrim(delivery_address), '') is not null
      ) not valid;
  end if;
end;
$$;

drop function if exists public.set_customer_order_delivery_fee(uuid, numeric);

create function public.set_customer_order_delivery_fee(
  p_order_id uuid,
  p_road_distance_km numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fulfillment text;
begin
  if auth.uid() is null or not public.is_active_staff() then
    raise exception using
      errcode = '42501',
      message = 'Only active staff can calculate an order delivery fee.';
  end if;

  if p_road_distance_km is null
    or p_road_distance_km < 0
    or p_road_distance_km <> pg_catalog.round(p_road_distance_km, 2)
  then
    raise exception 'Enter a road distance with no more than two decimal places.';
  end if;

  select fulfillment_method
    into v_fulfillment
    from public.customer_orders
    where id = p_order_id
    for update;

  if not found then
    raise exception 'Customer order not found.';
  end if;
  if v_fulfillment <> 'delivery' then
    raise exception 'A delivery fee can only be calculated for delivery orders.';
  end if;

  update public.customer_orders
    set delivery_distance_km = p_road_distance_km,
        delivery_fee = greatest(
          10::numeric,
          pg_catalog.round(5 + (p_road_distance_km * 5), 2)
        ),
        delivery_fee_set_by = auth.uid(),
        delivery_fee_set_at = pg_catalog.now()
    where id = p_order_id;
end;
$$;

revoke all on function public.set_customer_order_delivery_fee(uuid, numeric)
  from public, anon;
grant execute on function public.set_customer_order_delivery_fee(uuid, numeric)
  to authenticated;

notify pgrst, 'reload schema';
