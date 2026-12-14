# MARRC Community Platform — Deployment Runbook

## Architecture

```
Users
  │
  ▼
marrc-live.vercel.app   ← Vercel project: marrc-live  (the "router")
  │                        router/vercel.json controls which slot gets traffic
  │
  ├─► marrc-blue.vercel.app   ← Vercel project: marrc-blue   (slot A)
  │
  └─► marrc-green.vercel.app  ← Vercel project: marrc-green  (slot B)
```

The router is a plain Vercel project that does nothing but rewrite all traffic to whichever slot is currently active. Switching between blue and green takes about 30 seconds and runs through whoever owns the `marrc` Vercel team — no downtime, no Git push required.

Supabase project: `hbypxtzdmxaxtfncamqf` (region: eu-central-1, Frankfurt).

---

## Account ownership

**TODO — not done yet.** All three services are currently tied to a personal account. Before this platform goes live with real users, transfer ownership to a MARRC-controlled email (e.g. `it@marrc.org.za`). If you leave MARRC before doing this, the association loses access to its own system.

| Service | Team / org | Target owner (action required) |
| --- | --- | --- |
| Vercel | marrc | Move team owner to `it@marrc.org.za` |
| Supabase | jedzdatbbjiqtosnodic | Add `it@marrc.org.za` as org owner, remove personal account |
| GitHub | — | Transfer repo to a MARRC org, add `it@marrc.org.za` as owner |

---

## Normal release (code change)

There is **no Git integration on Vercel**. Pushing to GitHub deploys nothing. All deploys are done from a laptop with the Vercel CLI.

1. Find the idle slot: `cat router/vercel.json` — the destination tells you which slot is live. The other one is idle.
2. Link the CLI to the idle slot (answer **n** when asked to connect a Git repo):
   ```
   vercel link --project marrc-blue   # or marrc-green, whichever is idle
   ```
3. Deploy your build to that slot:
   ```
   vercel --prod
   ```
4. Smoke-test the idle slot directly at its URL (e.g. `https://marrc-blue.vercel.app` or `https://marrc-green.vercel.app`). Log in, check a page or two. Note: edge functions tested at this URL will fail CORS — see **Edge functions** below.
5. If the smoke test passes, switch traffic to the new slot with `./switch.sh` (see **Blue/green switch** below).
6. If the smoke test fails, do nothing — the broken build is on the idle slot and users are unaffected. Fix, repeat from step 3.

---

## Blue/green switch

Use `switch.sh` in the repo root — it rewrites both rewrites in `router/vercel.json` and redeploys the router in one step:

```
./switch.sh blue    # send traffic to marrc-blue.vercel.app
./switch.sh green   # send traffic to marrc-green.vercel.app
```

After it completes, commit the updated `router/vercel.json` so the repo reflects which slot is live.

**Manual fallback** (if `switch.sh` fails):
1. Edit `router/vercel.json` — update both `destination` values to point to the target slot.
2. `cd router && vercel --prod`

**Instant Rollback:** The `marrc-live` Vercel project keeps its deployment history. If `switch.sh` deploys a broken router config, go to the Vercel dashboard > marrc-live > Deployments, find the previous deployment, and click "Promote to Production" — no CLI needed.

**The whole switch takes under a minute. There is no downtime.**

---

## Rollback

Switch back to the previous slot immediately:

```
./switch.sh blue   # or green, whichever was live before
```

If `switch.sh` itself fails, use Vercel Instant Rollback: Vercel dashboard > marrc-live > Deployments > promote the last good deployment. Users are still reaching the last-good slot while you fix it.

---

## Environment variables

Each slot (blue and green) has its own Vercel environment variables. Set them in the Vercel dashboard under the project settings for `marrc-blue` and `marrc-green` separately. New variables must be added to **both** slots.

| Variable | Where to find it | Vercel type |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Supabase > Project Settings > API | Config (not "Keep private") |
| `VITE_SUPABASE_ANON_KEY` | Supabase > Project Settings > API | Config (not "Keep private") |

Both slots point to the **same** Supabase project — there is one database, shared between blue and green. Only the frontend code differs between slots.

**Never** add `SUPABASE_SERVICE_ROLE_KEY` or any service-role secret to Vercel environment variables. The service role key bypasses all RLS and must stay server-side only (Supabase Edge Function secrets).

---

## Database migrations

Migrations live in `supabase/migrations/`. They run against the **shared** Supabase project, so apply them **before** switching the router to the new slot (expand/contract pattern — additive changes first, then deploy the code that uses them).

**Apply a migration:**
```
# Paste the SQL file in the Supabase SQL Editor (dashboard.supabase.com)
# OR use the CLI if it is set up locally:
supabase db push
```

**Never** edit the live database schema by hand in the dashboard without also writing a migration file. The drift this creates is what caused the critical security vulnerabilities documented in migration 0016.

---

## Edge functions

Edge functions are in `supabase/functions/`. They are deployed independently of the frontend.

```
supabase functions deploy generate-receipt
supabase functions deploy verify-evidence
```

After deploying to production, set the `SITE_ORIGIN` secret. The edge functions use this for CORS — they will only accept requests from this origin:
```
supabase secrets set SITE_ORIGIN=https://marrc-live.vercel.app
```

**CORS limitation during smoke testing:** When testing the idle slot directly at `marrc-blue.vercel.app` or `marrc-green.vercel.app`, any action that calls an edge function (generating a receipt, verifying evidence) will fail with a CORS error because the slot URL is not `marrc-live.vercel.app`. This is expected. Test those features after switching traffic to the slot, or temporarily add the slot URL to `SITE_ORIGIN` as a comma-separated value if your edge function supports it.

---

## Database backups

A GitHub Action (`/.github/workflows/backup.yml`) runs every Sunday at 02:00 UTC and dumps the full database schema + data as a compressed artifact (90-day retention).

**Setup required (one time) — two GitHub Actions secrets to add:**
1. Go to Supabase > Project Settings > Database > Connection string > **Session pooler** (port 5432, not the direct connection — the direct connection is IPv6-only and GitHub-hosted runners cannot reach it).
2. Copy the connection string and add it as a GitHub Actions secret named `SUPABASE_DB_URL`.
3. Choose a strong passphrase and add it as a GitHub Actions secret named `BACKUP_PASSPHRASE`. Store this passphrase somewhere safe (a password manager) — without it, the encrypted backups cannot be restored.
4. Only a repo admin can add GitHub Actions secrets (Settings > Secrets and variables > Actions).

The scheduled workflow only runs from the **default branch** (`main`). If `backup.yml` is on another branch it will not trigger automatically.

**To trigger a manual backup:**
GitHub > Actions > "Weekly database backup" > Run workflow.

**To download and restore a backup:**
```
# Download the .sql.gz.gpg artifact from the GitHub Actions run, then:
gpg -d backup.sql.gz.gpg | gunzip | psql "$SUPABASE_DB_URL"
```
Test a restore into a **spare free Supabase project** first — restoring into a live project will conflict with Supabase's own `auth` and `storage` schemas.

**What is NOT in this backup:** Evidence files uploaded to Supabase Storage are not included — `pg_dump` only covers database rows. If Storage files need to be backed up, that requires a separate process (e.g. `supabase storage ls` and download via the CLI).

**Supabase Free plan warning:** The Free plan has no automatic backups and no point-in-time recovery. The weekly GitHub Action backup is the only safety net for database rows, and there is no backup at all for Storage files. Upgrade to Supabase Pro ($25/month) for daily backups and 7-day PITR before this platform holds significant donor or evidence data.

---

## Supabase Free plan — inactivity pause

Supabase pauses Free projects after approximately one week without a database connection. If the platform appears to be down and shows a Supabase error, go to the Supabase dashboard and click "Restore project" — it takes about 2 minutes.

To prevent this automatically: add a daily ping GitHub Action, or upgrade to Pro.

---

## Vercel Hobby plan

The marrc-blue and marrc-green Vercel projects are currently on the Hobby plan. Vercel's Hobby terms limit use to personal, non-commercial projects. A non-profit platform handling donations and legal evidence may fall outside this. Check Vercel's fair-use policy or ask their support before this goes to real users. Cloudflare Pages is a free, permissive alternative that works identically for this setup.

---

## Who to call

| Issue | First step |
| --- | --- |
| App is down | Check Vercel status, then router/vercel.json destination |
| Database error | Check Supabase dashboard > Database health |
| Supabase "project paused" | Supabase dashboard > Restore project |
| Need to roll back | Edit router/vercel.json, `cd router && npx vercel --prod` |
| Lost admin access | Use the Supabase service-role key to reset a user's role in the profiles table |
| Data breach suspected | Follow the incident response plan (to be written); notify Information Officer immediately |
