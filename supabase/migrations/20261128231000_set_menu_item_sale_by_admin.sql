create or replace function public.admin_set_menu_item_sale(
  p_menu_item_id uuid,
  p_old_price numeric,
  p_sale_price numeric
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current_price numeric(10, 2);
begin
  if auth.uid() is null or not public.is_active_staff_admin() then
    raise exception using
      errcode = '42501',
      message = 'Only an active admin can apply a sale price.';
  end if;

  if p_old_price is null
    or p_sale_price is null
    or p_sale_price < 0
    or p_sale_price >= p_old_price
    or p_sale_price <> round(p_sale_price, 2)
  then
    raise exception 'Enter a sale price lower than the current price, to two decimal places.';
  end if;

  select mi.price
    into v_current_price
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

  update public.menu_items as mi
    set price = p_sale_price,
        is_on_sale = true,
        regular_price = case
          when mi.is_on_sale then mi.regular_price
          else mi.price
        end,
        updated_at = pg_catalog.now()
    where mi.id = p_menu_item_id
      and mi.status = 'approved'
      and mi.price = v_current_price;
end;
$$;

revoke all on function public.admin_set_menu_item_sale(uuid, numeric, numeric)
  from public, anon;
grant execute on function public.admin_set_menu_item_sale(uuid, numeric, numeric)
  to authenticated;

notify pgrst, 'reload schema';
