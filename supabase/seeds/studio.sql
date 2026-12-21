-- Seed: Yoga, Dance & Martial Arts Studio (RhythmDesk)
insert into business_settings (id, business_type, business_name)
values (1, 'studio', 'Prana Flow Studio')
on conflict (id) do update set business_type = excluded.business_type;

insert into plans (name, duration_days, price_inr, perks) values
  ('Flex Monthly Pass', 30, 1800, '12 sessions per month'),
  ('Unlimited Monthly', 30, 2499, 'Unlimited group classes'),
  ('Quarterly Flow', 90, 6499, 'Unlimited classes + 1 workshop'),
  ('Annual Studio VIP', 365, 19999, 'All access + Guest passes')
on conflict (name) do nothing;
