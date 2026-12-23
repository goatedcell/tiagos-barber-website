-- Tiago's am Keller Haircuts
-- Run this file in Supabase SQL Editor.
-- 1) Create the first admin user in Supabase Authentication.
-- 2) Copy that user's UUID and run the INSERT at the bottom.

create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.availability_slots (
  id uuid primary key default gen_random_uuid(),
  slot_date date not null,
  start_time time not null,
  end_time time not null,
  is_booked boolean not null default false,
  created_at timestamptz not null default now(),
  constraint valid_slot_time check (end_time > start_time),
  constraint unique_slot_start unique (slot_date, start_time)
);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  slot_id uuid not null unique references public.availability_slots(id),
  customer_name text not null,
  customer_email text not null,
  service text not null,
  created_at timestamptz not null default now(),
  constraint valid_customer_name check (char_length(customer_name) between 2 and 100),
  constraint valid_customer_email check (char_length(customer_email) between 5 and 254)
);

alter table public.admin_users enable row level security;
alter table public.availability_slots enable row level security;
alter table public.bookings enable row level security;

create or replace function public.is_tiago_admin()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid());
$$;

drop policy if exists "Public can see free future slots" on public.availability_slots;
create policy "Public can see free future slots"
on public.availability_slots for select
to anon, authenticated
using (is_booked = false and slot_date >= current_date);

drop policy if exists "Admins can manage slots" on public.availability_slots;
create policy "Admins can manage slots"
on public.availability_slots for all
to authenticated
using (public.is_tiago_admin())
with check (public.is_tiago_admin());

drop policy if exists "Admins can read bookings" on public.bookings;
create policy "Admins can read bookings"
on public.bookings for select
to authenticated
using (public.is_tiago_admin());

-- Atomic booking: two people cannot take the same slot at the same time.
create or replace function public.book_slot(
  p_slot_id uuid,
  p_customer_name text,
  p_customer_email text,
  p_service text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_booking_id uuid;
begin
  if length(trim(p_customer_name)) < 2 or length(trim(p_customer_name)) > 100 then
    raise exception 'Invalid customer name';
  end if;
  if length(trim(p_customer_email)) < 5 or length(trim(p_customer_email)) > 254
     or position('@' in p_customer_email) = 0 then
    raise exception 'Invalid email';
  end if;
  if p_service not in ('Coupe homme', 'Dégradé / Fade', 'Taper', 'Coupe + barbe') then
    raise exception 'Invalid service';
  end if;

  update public.availability_slots
  set is_booked = true
  where id = p_slot_id
    and is_booked = false
    and slot_date >= current_date;

  if not found then
    raise exception 'Slot already booked or unavailable';
  end if;

  insert into public.bookings(slot_id, customer_name, customer_email, service)
  values (p_slot_id, trim(p_customer_name), lower(trim(p_customer_email)), p_service)
  returning id into new_booking_id;

  return new_booking_id;
end;
$$;

revoke all on function public.book_slot(uuid,text,text,text) from public;
grant execute on function public.book_slot(uuid,text,text,text) to anon, authenticated;

-- After creating Tiago's account in Authentication > Users, replace UUID below:
-- insert into public.admin_users(user_id) values ('PASTE-TIAGO-USER-UUID-HERE');
