create or replace function public.place_customer_order(
  p_items jsonb,
  p_fulfillment text,
  p_whatsapp text,
  p_delivery_address text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer_id uuid := auth.uid();
  v_customer_name text;
  v_customer_email text;
  v_customer_phone text;
  v_order_id uuid;
  v_cart_item jsonb;
  v_menu_item_id uuid;
  v_item_name text;
  v_quantity integer;
  v_unit_price numeric(10, 2);
  v_expected_price numeric(10, 2);
  v_subtotal numeric(12, 2) := 0;
  v_item_count integer;
begin
  if v_customer_id is null then
    raise exception using errcode = '42501', message = 'Sign in before placing an order.';
  end if;

  if p_fulfillment is null or p_fulfillment not in ('delivery', 'collection') then
    raise exception 'Choose delivery or collection.';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'The basket is invalid. Refresh it and try again.';
  end if;

  if jsonb_array_length(p_items) = 0 then
    raise exception 'Add at least one menu item before placing an order.';
  end if;

  select count(*) into v_item_count from jsonb_array_elements(p_items);
  if v_item_count > 100 then
    raise exception 'An order cannot contain more than 100 different items.';
  end if;

  select
    coalesce(
      nullif(pg_catalog.btrim(customer.full_name), ''),
      nullif(pg_catalog.btrim(user_record.raw_user_meta_data ->> 'full_name'), ''),
      ''
    ),
    coalesce(
      nullif(pg_catalog.btrim(customer.email), ''),
      user_record.email,
      ''
    ),
    coalesce(
      nullif(pg_catalog.btrim(customer.phone_number), ''),
      user_record.phone,
      user_record.raw_user_meta_data ->> 'phone',
      ''
    )
  into v_customer_name, v_customer_email, v_customer_phone
  from auth.users as user_record
  left join public.customer_profiles as customer on customer.id = user_record.id
  where user_record.id = v_customer_id;

  if not found or v_customer_name = '' or v_customer_email = '' or v_customer_phone = '' then
    raise exception 'Your account is missing name, email, or phone details. Update your account before ordering.';
  end if;

  insert into public.customer_orders (
    customer_id,
    customer_name,
    customer_email,
    customer_phone,
    whatsapp,
    fulfillment_method,
    delivery_address,
    delivery_fee
  )
  values (
    v_customer_id,
    v_customer_name,
    v_customer_email,
    v_customer_phone,
    nullif(pg_catalog.btrim(p_whatsapp), ''),
    p_fulfillment,
    nullif(pg_catalog.btrim(p_delivery_address), ''),
    case when p_fulfillment = 'collection' then 0 else null end
  )
  returning id into v_order_id;

  for v_cart_item in select value from jsonb_array_elements(p_items)
  loop
    if jsonb_typeof(v_cart_item -> 'id') is distinct from 'string'
      or jsonb_typeof(v_cart_item -> 'quantity') is distinct from 'number'
      or jsonb_typeof(v_cart_item -> 'price') is distinct from 'number'
      or (v_cart_item ->> 'quantity') !~ '^[1-9][0-9]*$'
    then
      raise exception 'The basket contains an invalid menu item or quantity.';
    end if;

    v_menu_item_id := (v_cart_item ->> 'id')::uuid;
    v_quantity := (v_cart_item ->> 'quantity')::integer;
    v_expected_price := (v_cart_item ->> 'price')::numeric;
    if v_quantity > 999 then
      raise exception 'An item quantity cannot exceed 999.';
    end if;

    select item.name, item.price
      into v_item_name, v_unit_price
      from public.menu_items as item
      where item.id = v_menu_item_id
        and item.status = 'approved'
        and item.is_available
      for key share;

    if not found then
      raise exception 'A menu item in your basket is no longer available. Refresh the menu and try again.';
    end if;
    if v_unit_price is distinct from v_expected_price then
      raise exception 'The price for % has changed. Remove it from your basket and add it again before ordering.',
        v_item_name;
    end if;

    insert into public.customer_order_items (
      order_id,
      menu_item_id,
      item_name,
      quantity,
      unit_price,
      line_total
    )
    values (
      v_order_id,
      v_menu_item_id,
      v_item_name,
      v_quantity,
      v_unit_price,
      v_unit_price * v_quantity
    );

    v_subtotal := v_subtotal + (v_unit_price * v_quantity);
  end loop;

  update public.customer_orders
    set subtotal = v_subtotal
    where id = v_order_id;

  return v_order_id;
end;
$$;

notify pgrst, 'reload schema';
