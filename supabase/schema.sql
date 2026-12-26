-- FLIGHT 2027 • Production Supabase Schema (AX-2027A / AX-2027B / AX-2027C)
-- Idempotent: safe to run on a fresh project or an existing deployment.
-- Run inside the Supabase SQL Editor.

create extension if not exists pgcrypto;

-- 1. Flights catalog (supports dynamic overflow unlock for AX-2027C)
create table if not exists public.flights (
  flight_code text primary key,
  label text not null,
  gate text not null,
  accent_hex text not null,
  capacity int not null default 48 check (capacity > 0),
  is_overflow boolean not null default false,
  unlock_threshold numeric not null default 0.85 check (unlock_threshold > 0 and unlock_threshold <= 1)
);

insert into public.flights (flight_code, label, gate, accent_hex, capacity, is_overflow, unlock_threshold)
values
  ('AX-2027A', 'MAIN CHARACTER AIR', 'A1', '#0284C7', 48, false, 0.85),
  ('AX-2027B', 'OVERBOOKED & UNBOTHERED', 'B2', '#4F46E5', 48, false, 0.85),
  ('AX-2027C', 'BACKUP PLAN EXPRESS', 'C3', '#0D9488', 48, true, 0.85)
on conflict (flight_code) do update
set
  label = excluded.label,
  gate = excluded.gate,
  accent_hex = excluded.accent_hex,
  capacity = excluded.capacity,
  is_overflow = excluded.is_overflow,
  unlock_threshold = excluded.unlock_threshold;

-- 2. Seats table (passenger bookings + locked CAPT / 00 captain seat per plane)
create table if not exists public.seats (
  id uuid primary key default gen_random_uuid(),
  flight_code text not null default 'AX-2027A' references public.flights(flight_code) on delete cascade,
  seat_code text not null,
  name text not null default '',
  handle text not null,
  gender text not null default 'M' check (gender in ('M', 'F', 'CAPT')),
  avatar_gender text check (avatar_gender in ('male', 'female')),
  destination text not null default '',
  vibe text default 'Locked In',
  destinations jsonb not null default '[]'::jsonb,
  goals jsonb not null default '[]'::jsonb,
  is_captain boolean not null default false,
  device_hash text,
  created_at timestamptz not null default now(),
  constraint seats_flight_seat_unique unique (flight_code, seat_code)
);

-- 3. Idempotent migration block for pre-existing deployments
alter table public.seats
  add column if not exists flight_code text not null default 'AX-2027A';
alter table public.seats
  add column if not exists name text not null default '';
alter table public.seats
  add column if not exists gender text not null default 'M';
alter table public.seats
  add column if not exists avatar_gender text;
alter table public.seats
  add column if not exists destination text not null default '';
alter table public.seats
  add column if not exists vibe text default 'Locked In';
alter table public.seats
  add column if not exists destinations jsonb not null default '[]'::jsonb;
alter table public.seats
  add column if not exists goals jsonb not null default '[]'::jsonb;
alter table public.seats
  add column if not exists is_captain boolean not null default false;
alter table public.seats
  add column if not exists device_hash text;

-- Relax legacy NOT NULL on avatar_gender / destination / name if present
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'seats'
      and column_name = 'avatar_gender' and is_nullable = 'NO'
  ) then
    alter table public.seats alter column avatar_gender drop not null;
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'seats'
      and column_name = 'name' and is_nullable = 'NO'
  ) then
    alter table public.seats alter column name set default '';
  end if;

  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'seats'
      and column_name = 'destination' and is_nullable = 'NO'
  ) then
    alter table public.seats alter column destination set default '';
  end if;
end $$;

-- Backfill gender, captain flag, and multi-destination array for existing rows
update public.seats
set
  seat_code = upper(trim(seat_code)),
  gender = case
    when upper(trim(seat_code)) = '00' or is_captain = true then 'CAPT'
    when lower(coalesce(avatar_gender, '')) = 'female' then 'F'
    when gender in ('M', 'F', 'CAPT') then gender
    else 'M'
  end,
  is_captain = case
    when upper(trim(seat_code)) = '00' then true
    else is_captain
  end,
  destinations = case
    when (destinations is null or destinations = '[]'::jsonb) and nullif(trim(destination), '') is not null
      then jsonb_build_array(trim(destination))
    else coalesce(destinations, '[]'::jsonb)
  end;

-- Ensure constraints & FK exist idempotently
do $$
begin
  if exists (select 1 from pg_constraint where conname = 'seats_seat_code_key') then
    alter table public.seats drop constraint seats_seat_code_key;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'seats_flight_seat_unique') then
    alter table public.seats
      add constraint seats_flight_seat_unique unique (flight_code, seat_code);
  end if;

  if not exists (select 1 from pg_constraint where conname = 'seats_gender_check') then
    alter table public.seats
      add constraint seats_gender_check check (gender in ('M', 'F', 'CAPT'));
  end if;

  if not exists (select 1 from pg_constraint where conname = 'seats_flight_code_fkey') then
    alter table public.seats
      add constraint seats_flight_code_fkey
      foreign key (flight_code) references public.flights(flight_code) on delete cascade;
  end if;
end $$;

-- 4. Indexes (fast lookup, realtime, and DB-enforced 1-seat-per-device guard)
create index if not exists idx_seats_flight_seat on public.seats (flight_code, seat_code);
create index if not exists idx_seats_flight_created on public.seats (flight_code, created_at desc);
create index if not exists idx_seats_destination on public.seats (destination);

-- Guarantees a single device_hash can only hold 1 non-captain seat across the entire fleet
create unique index if not exists idx_seats_one_seat_per_device
  on public.seats (device_hash)
  where device_hash is not null and is_captain = false;

-- 5. Server-side trigger guard (normalizes seat_code & protects CAPT / 00)
create or replace function public.guard_seat_booking()
returns trigger
language plpgsql
as $$
begin
  new.seat_code := upper(trim(new.seat_code));
  new.handle := trim(new.handle);

  -- Block client roles from ever inserting or mutating CAPT / 00
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'UPDATE' or tg_op = 'DELETE' then
      raise exception 'Passenger seat records are immutable.';
    end if;

    if new.seat_code = '00' or new.is_captain = true or new.gender = 'CAPT' then
      raise exception 'CAPT / 00 is permanently reserved for @aryan.saxena05.';
    end if;

    if new.gender not in ('M', 'F') then
      raise exception 'Invalid passenger gender value.';
    end if;

    if jsonb_typeof(new.destinations) <> 'array' or jsonb_array_length(new.destinations) > 3 then
      raise exception 'Select up to 3 destinations.';
    end if;

    if jsonb_typeof(new.goals) <> 'array' or jsonb_array_length(new.goals) > 4 then
      raise exception 'Select up to 4 goals.';
    end if;

    -- Keep legacy avatar_gender & destination in sync for older clients
    new.avatar_gender := case when new.gender = 'F' then 'female' else 'male' end;
    if nullif(trim(coalesce(new.destination, '')), '') is null
       and jsonb_array_length(new.destinations) > 0 then
      new.destination := new.destinations ->> 0;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_seat_booking on public.seats;
create trigger trg_guard_seat_booking
  before insert or update on public.seats
  for each row execute function public.guard_seat_booking();

-- 6. Row Level Security (RLS)
alter table public.flights enable row level security;
alter table public.seats enable row level security;

-- Flights: public read-only
drop policy if exists "Public can read flights" on public.flights;
create policy "Public can read flights"
  on public.flights for select using (true);

-- Seats: public read
drop policy if exists "Public can read booked seats" on public.seats;
create policy "Public can read booked seats"
  on public.seats for select using (true);

-- Seats: public insert strictly for non-captain seats
drop policy if exists "Public can book an empty seat" on public.seats;
create policy "Public can book an empty seat"
  on public.seats for insert
  with check (
    is_captain = false
    and upper(trim(seat_code)) <> '00'
    and gender in ('M', 'F')
    and char_length(trim(seat_code)) between 2 and 4
    and char_length(trim(handle)) between 1 and 32
    and (device_hash is null or char_length(trim(device_hash)) between 8 and 128)
    and exists (
      select 1 from public.flights f where f.flight_code = seats.flight_code
    )
  );

-- Seats: explicitly block client updates and deletes
drop policy if exists "Deny client updates on seats" on public.seats;
create policy "Deny client updates on seats"
  on public.seats for update using (false) with check (false);

drop policy if exists "Deny client deletes on seats" on public.seats;
create policy "Deny client deletes on seats"
  on public.seats for delete using (false);

-- 7. Realtime publication (idempotent)
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'seats'
  ) then
    alter publication supabase_realtime add table public.seats;
  end if;
end $$;

-- 8. Seed locked CAPT / 00 seats for every plane + initial sample passengers
insert into public.seats (
  flight_code, seat_code, name, handle, gender, avatar_gender,
  destination, destinations, goals, vibe, is_captain, device_hash
)
values
  ('AX-2027A', '00', 'Aryan Saxena', '@aryan.saxena05', 'CAPT', 'male', '2027', '["2027"]'::jsonb, '["Ship Flight 2027","Build Wild Things"]'::jsonb, 'Main Character', true, null),
  ('AX-2027B', '00', 'Aryan Saxena', '@aryan.saxena05', 'CAPT', 'male', '2027', '["2027"]'::jsonb, '["Ship Flight 2027","Build Wild Things"]'::jsonb, 'Main Character', true, null),
  ('AX-2027C', '00', 'Aryan Saxena', '@aryan.saxena05', 'CAPT', 'male', '2027', '["2027"]'::jsonb, '["Ship Flight 2027","Build Wild Things"]'::jsonb, 'Main Character', true, null),
  ('AX-2027A', '1A', 'Rohit Sharma', '@rohit_s', 'M', 'male', 'Tokyo', '["Tokyo","Goa"]'::jsonb, '["Ship SaaS","Read 12 Books"]'::jsonb, 'Locked In', false, null),
  ('AX-2027A', '1B', 'Sneha Mishra', '@sneha.m', 'F', 'female', 'Paris', '["Paris","Peace"]'::jsonb, '["Travel Solo","Zero Burnout"]'::jsonb, 'Main Character', false, null),
  ('AX-2027A', '3B', 'Tanya Verma', '@tanya_v', 'F', 'female', 'Peace', '["Peace"]'::jsonb, '["Zero Burnout","Read 12 Books"]'::jsonb, 'Peaceful', false, null),
  ('AX-2027A', '3C', 'Ayush Kapoor', '@ayush.k', 'M', 'male', 'Goa', '["Goa","Dubai"]'::jsonb, '["Sub-12% BF","Build Wealth"]'::jsonb, 'Chaos', false, null),
  ('AX-2027A', '6A', 'Kabir Mehta', '@kabir.m', 'M', 'male', 'Ladakh', '["Ladakh","Success"]'::jsonb, '["Run 10K","Travel Solo"]'::jsonb, 'Locked In', false, null),
  ('AX-2027A', '7D', 'Ananya Roy', '@ananya.r', 'F', 'female', 'Dubai', '["Dubai"]'::jsonb, '["Build Wealth","Learn Guitar"]'::jsonb, 'Delulu', false, null),
  ('AX-2027B', '1C', 'Aarav Patel', '@aarav.p', 'M', 'male', 'Dubai', '["Dubai","Tokyo"]'::jsonb, '["Ship SaaS","Build Wealth"]'::jsonb, 'Main Character', false, null),
  ('AX-2027B', '2A', 'Diya Singh', '@diya.s', 'F', 'female', 'Paris', '["Paris","Peace"]'::jsonb, '["Travel Solo","Zero Burnout"]'::jsonb, 'Peaceful', false, null)
on conflict (flight_code, seat_code) do nothing;
