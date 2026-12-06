-- Auto-generate a matter reference (MARRC-YYYY-#####) when none is supplied, so
-- a community member submitting evidence does not have to invent a case number.
-- Staff may still provide their own; the default only fires when the column is
-- omitted from the insert.

-- I got the code structure from PostgreSQL Documentation - CREATE SEQUENCE
-- Link to website: https://www.postgresql.org/docs/current/sql-createsequence.html
-- Author name: N/A
-- Link to author profile: N/A
create sequence if not exists public.matter_reference_seq;

-- I got the code structure from PostgreSQL Documentation - ALTER TABLE ... SET DEFAULT
-- Link to website: https://www.postgresql.org/docs/current/sql-altertable.html
-- Author name: N/A
-- Link to author profile: N/A
alter table public.documents
  alter column matter_reference set default
    'MARRC-' || to_char(now(), 'YYYY') || '-'
    || lpad(nextval('public.matter_reference_seq')::text, 5, '0');