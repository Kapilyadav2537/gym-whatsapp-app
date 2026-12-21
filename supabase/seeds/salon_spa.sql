-- Seed: Salon, Spa & Grooming (GlowLoop)
insert into business_settings (id, business_type, business_name)
values (1, 'salon_spa', 'Velvet Glow Studio')
on conflict (id) do update set business_type = excluded.business_type;

insert into plans (name, duration_days, price_inr, perks) values
  ('Monthly Grooming', 30, 1299, 'Haircut + Beard/Cleanup + Head massage'),
  ('Quarterly Glow Club', 90, 3499, 'Monthly sessions + 15% off products'),
  ('Event Prep Bundle', 60, 7999, '3 Facials + Hair spa + Styling'),
  ('Annual VIP Lounge', 365, 11999, 'Priority slots + Monthly grooming')
on conflict (name) do nothing;
