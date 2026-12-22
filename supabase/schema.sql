-- Master schema for fresh deployments (works for ALL industry variants)
-- Run this in Supabase SQL Editor.

create extension if not exists "pgcrypto";

-- Business profile & active vertical configuration (single row, id = 1)
create table if not exists business_settings (
  id integer primary key check (id = 1),
  business_type text not null default 'gym',
  business_name text not null default 'IronPulse Fitness',
  phone text default '',
  whatsapp_number text default '',
  email text default '',
  address text default '',
  hours text default 'Mon–Sat: 6:00 AM – 10:00 PM',
  maps_url text default '',
  reminder_offsets integer[] default array[3, 0, -3],
  updated_at timestamptz default now()
);

insert into business_settings (id, business_type, business_name)
values (1, 'gym', 'IronPulse Fitness')
on conflict (id) do nothing;

create table if not exists plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  duration_days integer not null check (duration_days > 0),
  price_inr integer not null check (price_inr > 0),
  perks text default '',
  active boolean default true,
  created_at timestamptz default now()
);

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique, -- E.164 digits without +, e.g. 919811245890
  plan_id uuid references plans(id) on delete set null,
  start_date date,
  end_date date,
  auto_renew boolean default true,
  cancelled boolean default false,
  custom_field text default '', -- Vertical-specific: Batch/Trainer, Room/Bed, Seat/Shift, etc.
  notes text default '',
  reminders_sent integer default 0,
  last_reminded_on date,
  created_at timestamptz default now()
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  razorpay_payment_id text unique,
  razorpay_link_id text,
  member_id uuid references members(id) on delete cascade,
  plan_id uuid references plans(id) on delete set null,
  amount_inr integer not null,
  method text default 'UPI',
  status text default 'paid',
  notes text default '',
  paid_at timestamptz default now()
);

create table if not exists message_logs (
  id uuid primary key default gen_random_uuid(),
  member_id uuid references members(id) on delete cascade,
  direction text not null check (direction in ('inbound', 'outbound')),
  message_type text default 'text',
  body text not null,
  created_at timestamptz default now()
);

create index if not exists idx_members_phone on members(phone);
create index if not exists idx_members_end_date on members(end_date);
create index if not exists idx_payments_member on payments(member_id);
create index if not exists idx_payments_paid_at on payments(paid_at desc);
create index if not exists idx_message_logs_created_at on message_logs(created_at desc);

-- Default seed plans (Gym). For other variants, run supabase/seeds/<variant>.sql
insert into plans (name, duration_days, price_inr, perks) values
  ('Monthly Basic', 30, 1499, 'Gym floor + Locker access'),
  ('Quarterly Pro', 90, 3999, 'Gym + Group classes + 1 PT session'),
  ('Half-Yearly Elite', 180, 6999, 'All access + Steam & Diet plan'),
  ('Annual VIP', 365, 11999, 'All access + 4 PT sessions + Guest pass')
on conflict (name) do nothing;

-- Enable RLS on all tables (Express backend uses service_role key exclusively)
alter table business_settings enable row level security;
alter table plans enable row level security;
alter table members enable row level security;
alter table payments enable row level security;
alter table message_logs enable row level security;
