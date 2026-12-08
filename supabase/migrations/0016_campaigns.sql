-- Migration 0016 — fundraising campaigns with targets and live progress.
--
-- Why: MARRC runs named fundraising drives (e.g. the R250,000 legal fund for the
-- class action over the Msunduzi billing crisis — marrc.org.za/you-can-help).
-- Today the "raised so far" figure is updated by hand on the website and
-- donations.campaign is free text, so totals cannot be trusted.
--
-- Adds:
--   * campaigns table (name, target, opening balance for money raised before
--     the platform existed, active window)
--   * donations.campaign_id FK, auto-filled from the existing free-text
--     donations.campaign so the current Donations page keeps working unchanged
--   * campaign_progress() — aggregate totals only (no donor PII), readable by
--     any signed-in user so the figure can be shown everywhere, including to
--     community members who can only see their own donations.
-- Additive only.

-- 1. Campaigns ---------------------------------------------------------------

create table public.campaigns (
  id              uuid primary key default gen_random_uuid(),
  name            text not null unique,
  description     text,
  target_amount   numeric(12, 2) check (target_amount is null or target_amount > 0),
  -- Money raised before donations were captured in this platform (EFT, SnapScan,
  -- PayFast history). Lets the progress figure match the public website from day one.
  opening_balance numeric(12, 2) not null default 0 check (opening_balance >= 0),
  starts_on       date,
  ends_on         date,
  is_active       boolean not null default true,
  created_by      uuid default auth.uid() references auth.users (id),
  created_at      timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);

alter table public.campaigns enable row level security;

create policy campaigns_select on public.campaigns
  for select to authenticated using (true);
create policy campaigns_insert on public.campaigns
  for insert to authenticated
  with check (public.current_user_role() = any (array['admin', 'coordinator']));
create policy campaigns_update on public.campaigns
  for update to authenticated
  using (public.current_user_role() = any (array['admin', 'coordinator']))
  with check (public.current_user_role() = any (array['admin', 'coordinator']));
create policy campaigns_delete on public.campaigns
  for delete to authenticated using (public.current_user_role() = 'admin');

create trigger audit_campaigns
after insert or update or delete on public.campaigns
for each row execute function public.log_audit();

-- 2. Link donations to campaigns --------------------------------------------

alter table public.donations
  add column campaign_id uuid references public.campaigns (id) on delete set null;

create index donations_campaign_id_idx on public.donations (campaign_id);

-- Bring existing free-text campaign names under the new table, then link them.
insert into public.campaigns (name, created_by)
select distinct trim(campaign), null::uuid
from public.donations
where campaign is not null and trim(campaign) <> ''
on conflict (name) do nothing;

update public.donations d
set campaign_id = c.id
from public.campaigns c
where d.campaign_id is null
  and lower(trim(d.campaign)) = lower(c.name);

-- Keep campaign_id and the free-text name in step on every insert/update, so
-- the existing frontend (which only sends `campaign` text) links automatically,
-- and a newer frontend can send campaign_id alone.
create function public.sync_donation_campaign()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  match public.campaigns%rowtype;
begin
  -- Edit of the text only (old frontend): drop the old link, re-resolve below.
  if tg_op = 'UPDATE'
     and new.campaign is distinct from old.campaign
     and new.campaign_id is not distinct from old.campaign_id then
    new.campaign_id := null;
  end if;

  if new.campaign_id is not null then
    select * into match from public.campaigns where id = new.campaign_id;
  elsif new.campaign is not null and trim(new.campaign) <> '' then
    select * into match from public.campaigns
    where lower(name) = lower(trim(new.campaign));
  end if;

  if match.id is not null then
    -- Known campaign: link it and use its exact spelling so reports group cleanly.
    new.campaign_id := match.id;
    new.campaign := match.name;
  else
    -- Unknown name: keep the text (tidied), unlinked, so nothing typed is lost.
    new.campaign := nullif(trim(new.campaign), '');
  end if;
  return new;
end;
$$;

create trigger donations_sync_campaign
before insert or update of campaign, campaign_id on public.donations
for each row execute function public.sync_donation_campaign();

-- 3. Progress (aggregates only) ---------------------------------------------

create function public.campaign_progress()
returns table (
  id              uuid,
  name            text,
  description     text,
  target_amount   numeric,
  opening_balance numeric,
  captured_amount numeric,
  raised_amount   numeric,
  donation_count  bigint,
  percent         numeric,
  is_active       boolean,
  starts_on       date,
  ends_on         date
)
language sql
stable
security definer
set search_path = public
as $$
  select
    c.id,
    c.name,
    c.description,
    c.target_amount,
    c.opening_balance,
    coalesce(sum(d.amount), 0)                       as captured_amount,
    c.opening_balance + coalesce(sum(d.amount), 0)   as raised_amount,
    count(d.id)                                      as donation_count,
    case when c.target_amount is null then null
         else round(100 * (c.opening_balance + coalesce(sum(d.amount), 0)) / c.target_amount, 1)
    end                                              as percent,
    c.is_active,
    c.starts_on,
    c.ends_on
  from public.campaigns c
  left join public.donations d on d.campaign_id = c.id
  where auth.uid() is not null
  group by c.id
  order by c.is_active desc, c.created_at desc;
$$;

revoke execute on function public.campaign_progress() from public, anon;
grant execute on function public.campaign_progress() to authenticated;

-- 4. MARRC's live campaign ---------------------------------------------------
-- Figures from marrc.org.za (Dec 2026): R26,000 raised of R250,000. Adjust the
-- opening balance in the app once the treasurer confirms the current total.

insert into public.campaigns (name, description, target_amount, opening_balance, created_by)
values (
  'Billing class action legal fund',
  'Funds a class action against Msunduzi Municipality over the billing crisis '
  '(estimated readings, disconnections while paid, multiple billing cycle).',
  250000,
  26000,
  null
)
on conflict (name) do nothing;
