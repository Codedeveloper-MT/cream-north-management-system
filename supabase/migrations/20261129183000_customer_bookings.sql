create table if not exists public.customer_bookings (
  id uuid primary key default gen_random_uuid(),
  booking_reference text not null unique,
  customer_id uuid not null references auth.users (id) on delete cascade,
  customer_name text not null,
  customer_phone text not null,
  customer_email text not null,
  event_type text not null,
  event_date date not null,
  start_time time not null,
  end_time time not null,
  guest_count integer not null check (guest_count >= 1),
  venue text not null,
  description text not null,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  check (start_time < end_time)
);

create index if not exists customer_bookings_customer_created_at_idx
  on public.customer_bookings (customer_id, created_at desc);
create index if not exists customer_bookings_created_at_idx
  on public.customer_bookings (created_at desc);

create or replace function public.generate_customer_booking_reference()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  generated_reference text;
begin
  perform pg_catalog.pg_advisory_xact_lock(823317, 44218);

  loop
    generated_reference :=
      'CN-B' || pg_catalog.lpad(
        pg_catalog.floor(pg_catalog.random() * 1000000000)::bigint::text,
        9,
        '0'
      );
    exit when not exists (
      select 1
      from public.customer_bookings
      where booking_reference = generated_reference
    );
  end loop;

  return generated_reference;
end;
$$;

alter table public.customer_bookings
  alter column booking_reference
  set default public.generate_customer_booking_reference();

create or replace function public.submit_customer_booking(
  p_event_type text,
  p_event_date date,
  p_start_time time,
  p_end_time time,
  p_guest_count integer,
  p_venue text,
  p_description text
)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  current_customer_id uuid := auth.uid();
  current_customer_name text;
  current_customer_phone text;
  current_customer_email text;
  created_reference text;
begin
  if current_customer_id is null then
    raise exception 'Sign in before submitting a booking request.';
  end if;

  select
    coalesce(
      nullif(pg_catalog.btrim(customer.full_name), ''),
      nullif(pg_catalog.btrim(auth_user.raw_user_meta_data ->> 'full_name'), ''),
      nullif(pg_catalog.btrim(auth_user.raw_user_meta_data ->> 'name'), ''),
      ''
    ),
    coalesce(
      nullif(pg_catalog.btrim(customer.phone_number), ''),
      nullif(pg_catalog.btrim(auth_user.raw_user_meta_data ->> 'phone'), ''),
      nullif(pg_catalog.btrim(auth_user.phone), ''),
      ''
    ),
    coalesce(
      nullif(pg_catalog.btrim(auth_user.email), ''),
      nullif(pg_catalog.btrim(customer.email), ''),
      ''
    )
  into current_customer_name, current_customer_phone, current_customer_email
  from auth.users as auth_user
  left join public.customer_profiles as customer on customer.id = auth_user.id
  where auth_user.id = current_customer_id;

  if current_customer_name = ''
    or current_customer_phone = ''
    or current_customer_email = '' then
    raise exception 'Add your name, phone number, and email to your customer profile before booking.';
  end if;

  if p_event_type is null or p_event_type not in (
    'Birthday',
    'Wedding',
    'Corporate',
    'School function',
    'Community event',
    'Other'
  ) then
    raise exception 'Select a valid event type.';
  end if;
  if p_event_date is null or p_event_date < current_date then
    raise exception 'Choose a valid event date.';
  end if;
  if p_start_time is null or p_end_time is null or p_end_time <= p_start_time then
    raise exception 'End time must be after the start time.';
  end if;
  if p_guest_count is null or p_guest_count < 1 then
    raise exception 'Enter at least one guest.';
  end if;
  if p_venue is null
    or pg_catalog.length(pg_catalog.btrim(p_venue)) < 5
    or pg_catalog.length(pg_catalog.btrim(p_venue)) > 250 then
    raise exception 'Enter a venue or address between 5 and 250 characters.';
  end if;
  if p_description is null
    or pg_catalog.length(pg_catalog.btrim(p_description)) < 10
    or pg_catalog.length(pg_catalog.btrim(p_description)) > 1000 then
    raise exception 'Describe your event in 10 to 1000 characters.';
  end if;

  insert into public.customer_bookings (
    customer_id,
    customer_name,
    customer_phone,
    customer_email,
    event_type,
    event_date,
    start_time,
    end_time,
    guest_count,
    venue,
    description
  )
  values (
    current_customer_id,
    current_customer_name,
    current_customer_phone,
    current_customer_email,
    p_event_type,
    p_event_date,
    p_start_time,
    p_end_time,
    p_guest_count,
    pg_catalog.btrim(p_venue),
    pg_catalog.btrim(p_description)
  )
  returning booking_reference into created_reference;

  return created_reference;
end;
$$;

alter table public.customer_bookings enable row level security;
revoke all on public.customer_bookings from anon, authenticated;
grant select on public.customer_bookings to authenticated;

drop policy if exists "Customers and active staff can read bookings"
  on public.customer_bookings;
create policy "Customers and active staff can read bookings"
  on public.customer_bookings for select
  to authenticated
  using (
    customer_id = auth.uid()
    or public.is_active_staff()
  );

revoke all on function public.generate_customer_booking_reference()
  from public, anon, authenticated;
revoke all on function public.submit_customer_booking(
  text, date, time, time, integer, text, text
) from public, anon, authenticated;
grant execute on function public.submit_customer_booking(
  text, date, time, time, integer, text, text
) to authenticated;
