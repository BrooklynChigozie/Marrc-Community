-- Opt-in Section 18A receipt details. Donor PII lives here, kept separate from
-- donations so it has its own access control and retention. A donation with no
-- row here is anonymous for POPIA purposes and gets no 18A certificate.
-- Deliberately NOT audited (no log_audit trigger) so donor PII does not spread
-- into audit_log; delete the row to erase the PII independently of the donation.

-- I got the code structure from PostgreSQL Documentation - CREATE SEQUENCE
-- Link to website: https://www.postgresql.org/docs/current/sql-createsequence.html
-- Author name: N/A
-- Link to author profile: N/A
create sequence if not exists public.receipt_number_seq;

create table public.donation_receipt_details (
  donation_id     uuid primary key references public.donations (id) on delete cascade,
  receipt_number  text not null unique
    default 'MARRC-18A-' || to_char(now(), 'YYYY') || '-'
            || lpad(nextval('public.receipt_number_seq')::text, 5, '0'),
  donor_type      text not null check (donor_type in ('natural_person', 'company', 'trust')),
  donor_id_number text not null,
  donor_tax_ref   text,
  donor_email     text not null,
  donor_phone     text,
  donor_address   text not null,
  consent_at      timestamptz not null default now(),
  created_at      timestamptz not null default now()
);

alter table public.donation_receipt_details enable row level security;

-- I got the code structure from Supabase Docs - Row Level Security
-- Link to website: https://supabase.com/docs/guides/database/postgres/row-level-security
-- Author name: N/A
-- Link to author profile: N/A
-- I got the code structure from PostgreSQL Documentation - CREATE POLICY
-- Link to website: https://www.postgresql.org/docs/current/sql-createpolicy.html
-- Author name: N/A
-- Link to author profile: N/A
create policy receipt_details_select on public.donation_receipt_details
  for select using (public.current_user_role() = any (array['admin', 'coordinator']));

create policy receipt_details_insert on public.donation_receipt_details
  for insert with check (public.current_user_role() = any (array['admin', 'coordinator']));

create policy receipt_details_update on public.donation_receipt_details
  for update using (public.current_user_role() = 'admin')
  with check (public.current_user_role() = 'admin');

create policy receipt_details_delete on public.donation_receipt_details
  for delete using (public.current_user_role() = 'admin');