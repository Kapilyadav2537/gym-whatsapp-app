-- Seed: Gym & Fitness Center (IronPulse)
insert into business_settings (id, business_type, business_name)
values (1, 'gym', 'IronPulse Fitness')
on conflict (id) do update set business_type = excluded.business_type;

insert into plans (name, duration_days, price_inr, perks) values
  ('Monthly Basic', 30, 1499, 'Gym floor + Locker access'),
  ('Quarterly Pro', 90, 3999, 'Gym + Group classes + 1 PT session'),
  ('Half-Yearly Elite', 180, 6999, 'All access + Steam & Diet plan'),
  ('Annual VIP', 365, 11999, 'All access + 4 PT sessions + Guest pass')
on conflict (name) do nothing;
