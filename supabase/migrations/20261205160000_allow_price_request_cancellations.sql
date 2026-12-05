alter table public.menu_item_price_requests
  drop constraint if exists menu_item_price_requests_check,
  drop constraint if exists menu_item_price_requests_requested_price_check,
  drop constraint if exists menu_item_price_requests_price_change_check;

alter table public.menu_item_price_requests
  add constraint menu_item_price_requests_price_change_check
  check (
    requested_price >= 0
    and requested_price <> old_price
    and (
      not is_sale
      or requested_price < coalesce(original_price, old_price)
    )
  );
