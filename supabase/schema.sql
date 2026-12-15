-- Προσωπική Εφαρμογή Ποτίσματος Φυτών — Βάση Δεδομένων Supabase
-- Εκτελέστε αυτό το script στο Supabase SQL Editor.

create extension if not exists pgcrypto;

-- 1. Ρυθμίσεις εφαρμογής (κωδικός PIN, ειδοποιήσεις)
create table if not exists public.app_settings (
  id smallint primary key default 1 check (id = 1),
  pin_hash text not null,
  last_reminder_sent_date date,
  push_subscriptions jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Φυτά χρήστη
create table if not exists public.plants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  notes text,
  photo_path text,
  pot_size text not null check (pot_size in ('xs', 'sm', 'md', 'lg', 'xl')),
  has_drainage boolean not null default true,
  pot_material text not null check (pot_material in ('plastic', 'terracotta', 'ceramic')),
  location text not null check (location in ('indoor', 'balcony')),
  care_profile jsonb,
  interval_adjustment_days integer not null default 0,
  last_watered_at timestamptz,
  next_check_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Ιστορικό ποτισμάτων & ελέγχων
create table if not exists public.watering_logs (
  id uuid primary key default gen_random_uuid(),
  plant_id uuid not null references public.plants(id) on delete cascade,
  action text not null check (action in ('watered', 'manual_watered', 'still_moist')),
  amount_ml integer,
  watered_at timestamptz not null default now(),
  notes text
);

create index if not exists watering_logs_plant_watered_idx
  on public.watering_logs (plant_id, watered_at desc);

-- Ασφάλεια: ενεργοποίηση RLS χωρίς δημόσια δικαιώματα (πρόσβαση μόνο από τον server με secret key)
alter table public.app_settings enable row level security;
alter table public.plants enable row level security;
alter table public.watering_logs enable row level security;

grant usage on schema public to service_role;
grant all privileges on table public.app_settings, public.plants, public.watering_logs to service_role;
revoke all on table public.app_settings, public.plants, public.watering_logs from anon, authenticated;

-- Ιδιωτικός φάκελος αποθήκευσης φωτογραφιών
insert into storage.buckets (id, name, public)
values ('plant-photos', 'plant-photos', false)
on conflict (id) do nothing;

alter table public.plants add column if not exists care_profile jsonb;
alter table public.app_settings add column if not exists last_reminder_sent_date date;
alter table public.app_settings add column if not exists push_subscriptions jsonb not null default '[]'::jsonb;

notify pgrst, 'reload schema';
