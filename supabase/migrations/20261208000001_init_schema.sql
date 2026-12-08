-- Phase 1: core schema. Every business table carries org_id (multi-tenant).

-- Enums
create type user_role as enum ('owner','dispatcher','driver');
create type load_status as enum ('unassigned','assigned','at_pickup','in_transit','at_delivery','delivered','invoiced');
create type equipment as enum ('dry_van','reefer','flatbed');
create type stop_kind as enum ('pickup','delivery','fuel');
create type doc_kind as enum ('rate_con','bol','pod','lumper','photo');

-- Tenants
create table organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz default now()
);

-- One row per signed-in user, linked to Supabase Auth
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  org_id uuid not null references organizations,
  full_name text not null,
  role user_role not null default 'dispatcher',
  avatar_url text
);

create table trucks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations,
  unit_number text not null,            -- e.g. T-214
  trailer_number text,                  -- e.g. V-53-08
  equipment equipment not null,
  odometer_mi int default 0,
  next_service_mi int,
  service_note text,
  fuel_pct int default 100
);

create table drivers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations,
  profile_id uuid references profiles on delete set null, -- set when the driver has an app login
  full_name text not null,
  phone text,
  truck_id uuid references trucks on delete set null,
  drive_minutes_left int default 660,   -- hours of service, simplified
  shift_minutes_left int default 840,
  cycle_minutes_left int default 4200,
  last_lat double precision,
  last_lng double precision,
  last_speed_mph int,
  last_ping_at timestamptz
);

create table customers (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations,
  name text not null,
  billing_email text
);

create table loads (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations,
  ref text not null,                    -- CV-10482
  customer_id uuid not null references customers,
  driver_id uuid references drivers on delete set null,
  status load_status not null default 'unassigned',
  equipment equipment not null,
  weight_lb int,
  miles int,
  rate_cents int not null,
  eta timestamptz,
  tracking_token text unique default replace(gen_random_uuid()::text,'-',''),
  created_at timestamptz default now()
);

create table stops (
  id uuid primary key default gen_random_uuid(),
  load_id uuid not null references loads on delete cascade,
  org_id uuid not null references organizations,
  seq int not null,
  kind stop_kind not null,
  name text not null,
  city text,                            -- "Dallas, TX", used for lanes
  address text,
  lat double precision, lng double precision,
  window_start timestamptz, window_end timestamptz,
  arrived_at timestamptz, departed_at timestamptz
);

create table documents (
  id uuid primary key default gen_random_uuid(),
  load_id uuid not null references loads on delete cascade,
  org_id uuid not null references organizations,
  kind doc_kind not null,
  storage_path text not null,
  signed_by text,
  uploaded_by uuid references profiles on delete set null,
  created_at timestamptz default now()
);

create table location_pings (
  id bigint generated always as identity primary key,
  org_id uuid not null references organizations,
  driver_id uuid not null references drivers on delete cascade,
  load_id uuid references loads on delete set null,
  lat double precision not null, lng double precision not null,
  speed_mph int,
  recorded_at timestamptz default now()
);

create table charges (
  id uuid primary key default gen_random_uuid(),
  load_id uuid not null references loads on delete cascade,
  org_id uuid not null references organizations,
  label text not null,                  -- Linehaul, Fuel surcharge, Detention
  amount_cents int not null
);

create table invoices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references organizations,
  load_id uuid not null unique references loads on delete cascade,
  number text not null,
  total_cents int not null,
  status text not null default 'sent' check (status in ('sent','paid')),
  issued_at timestamptz default now(),
  paid_at timestamptz
);

-- Activity log shown on the load page
create table load_events (
  id bigint generated always as identity primary key,
  org_id uuid not null references organizations,
  load_id uuid not null references loads on delete cascade,
  actor_id uuid references profiles on delete set null,
  message text not null,
  created_at timestamptz default now()
);

create index on loads (org_id, status);
create index on loads (driver_id);
create index on stops (load_id, seq);
create index on documents (load_id);
create index on charges (load_id);
create index on load_events (load_id, created_at desc);
create index on location_pings (driver_id, recorded_at desc);
create index on drivers (org_id);
create index on drivers (profile_id);
create index on trucks (org_id);
