drop function if exists public.set_customer_order_delivery_fee(uuid, numeric);
revoke all on function public.place_customer_order(jsonb, text, text, text)
  from public, anon, authenticated;

create function public.place_customer_order_with_delivery_estimate(
  p_items jsonb,
  p_fulfillment text,
  p_whatsapp text,
  p_delivery_address text,
  p_delivery_distance_km numeric
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order_id uuid;
  v_delivery_fee numeric(10, 2);
begin
  if auth.uid() is null then
    raise exception using
      errcode = '42501',
      message = 'Sign in before placing an order.';
  end if;

  if p_fulfillment is null or p_fulfillment not in ('delivery', 'collection') then
    raise exception 'Choose delivery or collection.';
  end if;

  if p_fulfillment = 'delivery' then
    if p_delivery_distance_km is null
      or p_delivery_distance_km < 0
      or p_delivery_distance_km > 999999.99
      or p_delivery_distance_km <> pg_catalog.round(p_delivery_distance_km, 2)
    then
      raise exception 'Allow location access to calculate your delivery fee.';
    end if;

    v_delivery_fee := greatest(
      10::numeric,
      pg_catalog.round(5 + (p_delivery_distance_km * 5), 2)
    );
  elsif p_delivery_distance_km is not null then
    raise exception 'A delivery distance must not be sent for collection orders.';
  end if;

  v_order_id := public.place_customer_order(
    p_items,
    p_fulfillment,
    p_whatsapp,
    p_delivery_address
  );

  if p_fulfillment = 'delivery' then
    update public.customer_orders
      set delivery_distance_km = p_delivery_distance_km,
          delivery_fee = v_delivery_fee
      where id = v_order_id;
  end if;

  return v_order_id;
end;
$$;

revoke all on function public.place_customer_order_with_delivery_estimate(
  jsonb,
  text,
  text,
  text,
  numeric
) from public, anon;
grant execute on function public.place_customer_order_with_delivery_estimate(
  jsonb,
  text,
  text,
  text,
  numeric
) to authenticated;

notify pgrst, 'reload schema';
