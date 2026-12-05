alter table public.customer_bookings
  drop constraint if exists customer_bookings_status_check;

alter table public.customer_bookings
  add constraint customer_bookings_status_check
  check (
    status in (
      'pending',
      'reviewing',
      'attending',
      'waiting_approval',
      'waiting_call',
      'confirmed',
      'completed',
      'cancelled'
    )
  );

create or replace function public.update_customer_booking_status(
  p_booking_id uuid,
  p_status text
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
      message = 'Only active staff can update booking status.';
  end if;

  if p_status is null or p_status not in (
    'pending',
    'reviewing',
    'attending',
    'waiting_approval',
    'waiting_call',
    'confirmed',
    'completed',
    'cancelled'
  ) then
    raise exception 'Choose a valid booking status.';
  end if;

  update public.customer_bookings
    set status = p_status
    where id = p_booking_id;

  if not found then
    raise exception 'Booking not found.';
  end if;
end;
$$;

revoke all on function public.update_customer_booking_status(uuid, text)
  from public, anon;
grant execute on function public.update_customer_booking_status(uuid, text)
  to authenticated;

notify pgrst, 'reload schema';
