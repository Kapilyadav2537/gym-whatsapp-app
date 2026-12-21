-- Seed: Coaching & Tuition Center (ScholarPing)
insert into business_settings (id, business_type, business_name)
values (1, 'coaching', 'Apex Scholars Academy')
on conflict (id) do update set business_type = excluded.business_type;

insert into plans (name, duration_days, price_inr, perks) values
  ('Monthly Tuition', 30, 2000, 'Regular classes + Weekly test'),
  ('Quarterly Batch', 90, 5500, 'All classes + Printed notes + Doubts'),
  ('Half-Yearly Test Series', 180, 9999, 'Full syllabus + Mock tests + Mentoring'),
  ('Annual Foundation', 365, 18000, 'Complete year + Parent progress reports')
on conflict (name) do nothing;
