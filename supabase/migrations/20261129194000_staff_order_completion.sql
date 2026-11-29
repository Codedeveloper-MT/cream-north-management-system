create or replace function public.complete_staff_managed_order(
  p_order_id uuid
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
      message = 'Only active staff can complete orders.';
  end if;

  update public.customer_orders
    set status = 'completed'
    where id = p_order_id
      and status in ('pending', 'confirmed');

  if not found then
    raise exception 'This order is not currently in progress.';
  end if;
end;
$$;

revoke all on function public.complete_staff_managed_order(uuid)
  from public, anon;
grant execute on function public.complete_staff_managed_order(uuid)
  to authenticated;
