-- Seed data for local/dev use, translated from src/data/fixtures/*.ts to match the real
-- schema in supabase/migrations/0001_init.sql. Only contacts, documents, and donations have
-- real tables today; matters/donors/interactions/tasks fixtures stay TS-only until those
-- tables exist. profiles isn't seeded here since each row must reference a real auth.users id.

insert into public.contacts (name, role, organisation) values
  ('Naledi Sithole', 'Community Liaison', 'Claremont Community Forum'),
  ('David Adams', 'Ward Councillor', 'City of Cape Town'),
  ('Fatima Cassim', 'Paralegal', 'Legal Resources Centre'),
  ('Michael Booysen', 'Journalist', 'GroundUp');

insert into public.documents (title, matter_reference) values
  ('Eviction notice — Claremont property', 'MARRC-2026-014'),
  ('Tenant affidavit — Claremont property', 'MARRC-2026-014'),
  ('Municipal correspondence — water access', 'MARRC-2026-021'),
  ('Tribunal ruling — Mitchells Plain housing', 'MARRC-2025-098'),
  ('School placement appeal letter', 'MARRC-2026-005');

insert into public.donations (donor_name, amount, method, campaign) values
  ('Thandiwe Mokoena', 500, 'EFT', 'Winter Legal Aid Drive'),
  ('Cape Legal Trust', 15000, 'EFT', 'Tenant Rights Programme'),
  ('Anonymous Supporter', 250, 'Card', 'Winter Legal Aid Drive'),
  ('Johan van der Merwe', 1000, 'Card', 'General Fund'),
  ('Thandiwe Mokoena', 500, 'Cash', 'General Fund');
