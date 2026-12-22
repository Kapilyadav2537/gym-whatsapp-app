-- Safe, idempotent upgrade migration for existing Supabase projects
-- Run this in Supabase SQL Editor if you already deployed schema.sql v1.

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

alter table business_settings enable row level security;

insert into business_settings (id, business_type, business_name)
values (1, 'gym', 'IronPulse Fitness')
on conflict (id) do nothing;

alter table members add column if not exists custom_field text default '';
alter table members add column if not exists last_reminded_on date;
alter table payments add column if not exists notes text default '';

create index if not exists idx_payments_paid_at on payments(paid_at desc);
create index if not exists idx_message_logs_created_at on message_logs(created_at desc);
