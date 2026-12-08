-- Migration 0017 — resident billing complaints register (class action evidence).
--
-- Why: MARRC is preparing a class action against Msunduzi Municipality over
-- billing failures since 2020 and currently asks residents to email evidence to
-- info@marrc.org.za (marrc.org.za home page). That leaves complaints scattered
-- in an inbox, impossible to count by issue or ward, and with no POPIA consent
-- record. This gives each complaint a reference, a structured issue checklist
-- (the exact problems MARRC lists publicly), explicit consent to be used in the
-- legal action, and staff workflow status.
--
-- Access follows the community-member model of 0012/0014:
--   * any signed-in user (resident) may log a complaint and sees only their own
--   * admin/coordinator see and manage all
--   * only admin may delete; a complaint linked to legal-hold evidence cannot be
--     deleted (see guard below)
-- Additive only.

create sequence if not exists public.billing_complaint_ref_seq;

create table public.billing_complaints (
  id                    uuid primary key default gen_random_uuid(),
  reference             text not null unique
    default 'BILL-' || to_char(now(), 'YYYY') || '-'
            || lpad(nextval('public.billing_complaint_ref_seq')::text, 5, '0'),
  submitted_by          uuid not null default auth.uid() references auth.users (id),

  -- Who is affected (minimal: what the legal team needs to contact and verify)
  resident_name         text not null check (length(trim(resident_name)) > 0),
  contact_phone         text,
  contact_email         text,
  suburb                text not null,
  ward                  smallint check (ward between 1 and 50),
  rra_name              text,          -- their resident & ratepayer association, if any
  municipal_account_no  text,

  -- What went wrong (values mirror the problems listed on marrc.org.za)
  issues                text[] not null check (
    cardinality(issues) > 0 and issues <@ array[
      'estimated_readings',           -- estimated for longer than three months
      'incorrect_reading',            -- incorrect billing / meter reading
      'disconnected_while_paid',      -- disconnected despite paying on time
      'reconnection_fees',            -- reconnection fees charged unfairly
      'disconnected_during_dispute',  -- disconnected despite an open dispute
      'disconnected_without_notice',
      'interest_on_disputed_amount',
      'multiple_billing_cycle',       -- forced into arrears by the billing cycle change
      'no_statement_received',        -- accounts not received despite requests
      'query_unresolved',             -- query / dispute never resolved
      'other'
    ]::text[]
  ),
  description           text,
  amount_disputed       numeric(12, 2) check (amount_disputed is null or amount_disputed >= 0),
  problem_since         date,
  dispute_lodged_on     date,          -- when the resident disputed it with the municipality
  municipal_reference   text,          -- the municipality's query / ticket number

  -- POPIA: explicit, timestamped consent for this specific purpose
  consent_legal_action  boolean not null default false,
  consent_contact       boolean not null default false,
  consent_at            timestamptz,

  -- Staff workflow
  status                text not null default 'new'
    check (status in ('new', 'verified', 'escalated', 'resolved', 'withdrawn')),
  staff_notes           text,
  reviewed_by           uuid references auth.users (id),
  reviewed_at           timestamptz,

  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),

  check (contact_phone is not null or contact_email is not null)
);

create index billing_complaints_submitted_by_idx on public.billing_complaints (submitted_by);
create index billing_complaints_status_idx on public.billing_complaints (status);
create index billing_complaints_ward_idx on public.billing_complaints (ward);
create index billing_complaints_issues_idx on public.billing_complaints using gin (issues);

alter table public.billing_complaints enable row level security;

create policy billing_complaints_select on public.billing_complaints
  for select to authenticated
  using (
    public.current_user_role() = any (array['admin', 'coordinator'])
    or submitted_by = auth.uid()
  );

create policy billing_complaints_insert on public.billing_complaints
  for insert to authenticated
  with check (submitted_by = auth.uid());

create policy billing_complaints_update on public.billing_complaints
  for update to authenticated
  using (public.current_user_role() = any (array['admin', 'coordinator']))
  with check (public.current_user_role() = any (array['admin', 'coordinator']));

create policy billing_complaints_delete on public.billing_complaints
  for delete to authenticated
  using (public.current_user_role() = 'admin');

-- 2. Server-side stamping ----------------------------------------------------
-- Consent time, review stamp and updated_at are set here, not by the client, so
-- they cannot be back-dated. Consent cannot be silently switched on by staff for
-- a resident: once given it is recorded; staff may only record a withdrawal.

create function public.stamp_billing_complaint()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();

  if tg_op = 'INSERT' then
    new.status := 'new';
    new.reviewed_by := null;
    new.reviewed_at := null;
    new.staff_notes := null;
    new.consent_at := case when new.consent_legal_action or new.consent_contact then now() end;
    return new;
  end if;

  -- UPDATE (staff only, per RLS)
  new.submitted_by := old.submitted_by;
  new.reference := old.reference;
  new.created_at := old.created_at;

  if (new.consent_legal_action and not old.consent_legal_action)
     or (new.consent_contact and not old.consent_contact) then
    raise exception 'Consent can only be given by the resident who logged the complaint';
  end if;
  new.consent_at := old.consent_at;

  if new.status is distinct from old.status then
    new.reviewed_by := auth.uid();
    new.reviewed_at := now();
  else
    new.reviewed_by := old.reviewed_by;
    new.reviewed_at := old.reviewed_at;
  end if;

  return new;
end;
$$;

create trigger billing_complaints_stamp
before insert or update on public.billing_complaints
for each row execute function public.stamp_billing_complaint();

create trigger audit_billing_complaints
after insert or update or delete on public.billing_complaints
for each row execute function public.log_audit();

-- 3. Link evidence (bills, statements, photos) to a complaint ----------------

alter table public.documents
  add column billing_complaint_id uuid references public.billing_complaints (id) on delete restrict;

create index documents_billing_complaint_id_idx on public.documents (billing_complaint_id);

-- 4. Aggregate statistics (no personal information) --------------------------
-- For MANCO reports, press statements and the legal team: how many residents,
-- which problems, which wards, how much is in dispute. Counts only, so it is
-- safe to show any signed-in user; personal rows stay behind RLS.

create function public.billing_complaint_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select case when auth.uid() is null then null else jsonb_build_object(
    'total',                (select count(*) from billing_complaints where status <> 'withdrawn'),
    'consented_for_action', (select count(*) from billing_complaints
                             where status <> 'withdrawn' and consent_legal_action),
    'total_disputed',       (select coalesce(sum(amount_disputed), 0) from billing_complaints
                             where status <> 'withdrawn'),
    'by_status',            (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
                             from (select status, count(*) n from billing_complaints group by status) s),
    'by_issue',             (select coalesce(jsonb_object_agg(issue, n), '{}'::jsonb)
                             from (select unnest(issues) issue, count(*) n
                                   from billing_complaints where status <> 'withdrawn'
                                   group by 1) i),
    'by_ward',              (select coalesce(jsonb_object_agg(coalesce(ward::text, 'unknown'), n), '{}'::jsonb)
                             from (select ward, count(*) n
                                   from billing_complaints where status <> 'withdrawn'
                                   group by ward) w)
  ) end;
$$;

revoke execute on function public.billing_complaint_stats() from public, anon;
grant execute on function public.billing_complaint_stats() to authenticated;
