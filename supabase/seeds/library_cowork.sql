-- Seed: Study Library & Co-Working (SeatSync)
insert into business_settings (id, business_type, business_name)
values (1, 'library_cowork', 'FocusZone Study Library')
on conflict (id) do update set business_type = excluded.business_type;

insert into plans (name, duration_days, price_inr, perks) values
  ('Half-Day Shift', 30, 900, '6 hours AC hall + Wi-Fi'),
  ('Night Shift Pass', 30, 1000, '8 PM - 6 AM quiet zone'),
  ('Full-Day AC Seat', 30, 1400, '12 hours + Locker + Charging'),
  ('Quarterly Reserved Desk', 90, 3800, 'Fixed seat + 24x7 access + Wi-Fi')
on conflict (name) do nothing;
