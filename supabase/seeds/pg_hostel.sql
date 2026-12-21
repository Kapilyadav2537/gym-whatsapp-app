-- Seed: PG, Hostel & Co-Living (StayCollect)
insert into business_settings (id, business_type, business_name)
values (1, 'pg_hostel', 'ComfortStay PG')
on conflict (id) do update set business_type = excluded.business_type;

insert into plans (name, duration_days, price_inr, perks) values
  ('Monthly Mess Add-on', 30, 3500, 'Breakfast, lunch & dinner'),
  ('Triple Sharing Room', 30, 6500, 'Wi-Fi + Housekeeping + Power backup'),
  ('Double Sharing AC', 30, 8500, 'AC + Wi-Fi + Laundry + Meals'),
  ('Single Room AC', 30, 13500, 'Private AC room + All amenities')
on conflict (name) do nothing;
