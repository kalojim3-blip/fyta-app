-- Εφαρμογή Ποτίσματος Φυτών — Βάση Δεδομένων Supabase
-- Εκτελέστε αυτό το script στο Supabase SQL Editor.

create extension if not exists pgcrypto;

-- 1. Ρυθμίσεις εφαρμογής (legacy / γενικές ρυθμίσεις)
create table if not exists public.app_settings (
  id smallint primary key default 1 check (id = 1),
  pin_hash text not null,
  last_reminder_sent_date date,
  last_invite_full_alert_date date,
  push_subscriptions jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. Προφίλ χρηστών (έως 10 προφίλ)
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  pin_hash text not null,
  email text,
  avatar_color text not null default 'emerald',
  avatar_icon text not null default 'sprout',
  reminder_hour smallint not null default 18 check (reminder_hour >= 0 and reminder_hour <= 23),
  weather_city text not null default 'thessaloniki',
  is_owner boolean not null default false,
  push_subscriptions jsonb not null default '[]'::jsonb,
  last_reminder_sent_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Φυτά χρήστη
create table if not exists public.plants (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete cascade,
  name text not null,
  notes text,
  photo_path text,
  pot_size text not null check (pot_size in ('xs', 'sm', 'md', 'lg', 'xl')),
  has_drainage boolean not null default true,
  pot_material text not null check (pot_material in ('plastic', 'terracotta', 'ceramic')),
  location text not null check (location in ('indoor', 'balcony')),
  room text,
  care_profile jsonb,
  interval_adjustment_days integer not null default 0,
  last_watered_at timestamptz,
  next_check_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Ιστορικό ποτισμάτων & ελέγχων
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
alter table public.profiles enable row level security;
alter table public.plants enable row level security;
alter table public.watering_logs enable row level security;

grant usage on schema public to service_role;
grant all privileges on table public.app_settings, public.profiles, public.plants, public.watering_logs to service_role;
revoke all on table public.app_settings, public.profiles, public.plants, public.watering_logs from anon, authenticated;

-- Ιδιωτικός φάκελος αποθήκευσης φωτογραφιών
insert into storage.buckets (id, name, public)
values ('plant-photos', 'plant-photos', false)
on conflict (id) do nothing;

alter table public.plants add column if not exists care_profile jsonb;
alter table public.plants add column if not exists profile_id uuid references public.profiles(id) on delete cascade;
alter table public.plants add column if not exists room text;
alter table public.app_settings add column if not exists last_reminder_sent_date date;
alter table public.app_settings add column if not exists last_invite_full_alert_date date;
alter table public.app_settings add column if not exists push_subscriptions jsonb not null default '[]'::jsonb;
alter table public.app_settings add column if not exists cron_secret text;
alter table public.profiles add column if not exists avatar_icon text not null default 'sprout';
alter table public.profiles add column if not exists reminder_hour smallint not null default 18;
alter table public.profiles add column if not exists weather_city text not null default 'thessaloniki';

create index if not exists plants_profile_next_check_idx
  on public.plants (profile_id, next_check_date);

-- Αυτόματη μεταφορά υπαρχόντων φυτών & PIN στο αρχικό κύριο προφίλ
do $$
declare
  v_owner_id uuid;
  v_pin_hash text;
  v_push jsonb;
  v_last_sent date;
begin
  if not exists (select 1 from public.profiles) then
    select pin_hash, push_subscriptions, last_reminder_sent_date
      into v_pin_hash, v_push, v_last_sent
      from public.app_settings
     where id = 1;

    if v_pin_hash is not null then
      insert into public.profiles (name, pin_hash, avatar_color, is_owner, push_subscriptions, last_reminder_sent_date)
      values (
        'Κύριο Προφίλ',
        v_pin_hash,
        'emerald',
        true,
        coalesce(v_push, '[]'::jsonb),
        v_last_sent
      )
      returning id into v_owner_id;
    end if;
  else
    select id into v_owner_id
      from public.profiles
     order by is_owner desc, created_at asc
     limit 1;
  end if;

  if v_owner_id is not null then
    update public.plants
       set profile_id = v_owner_id
     where profile_id is null;
  end if;
end $$;

notify pgrst, 'reload schema';
