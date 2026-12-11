# CEPCOM — registration site and admin panel

This repository contains the CEPCOM public registration page, the admin dashboard, Supabase database migration, and the customer-only thank-you email Edge Function.

## Files

- `index.html`, `styles.css`, `app.js` — public registration page and behavior.
- `admin.html`, `admin.js` — private admin login and registrations table.
- `config.js` — browser-safe Supabase project URL and publishable key. Never place a service-role/secret key here.
- `supabase/migrations/` — versioned database SQL. GitHub Actions applies this migration to the linked Supabase project.
- `supabase/functions/send-registration-email/index.ts` — sends a thank-you email only to the registering user.
- `.github/workflows/supabase-deploy.yml` — applies database migrations, syncs Resend secrets, and deploys the Edge Function.

## One-time GitHub setup

In the GitHub repository, open **Settings → Secrets and variables → Actions → New repository secret** and add:

### Required for automatic database updates

1. `SUPABASE_ACCESS_TOKEN` — a personal access token generated in Supabase Account → Access Tokens. This is not the public `sb_publishable_...` key.
2. `SUPABASE_DB_PASSWORD` — the database password for the Supabase project `ayzutgrcknpwsyuhtitl`.

### Required for thank-you emails

3. `RESEND_API_KEY` — API key from Resend.
4. `EMAIL_FROM` — a sender address on a domain verified in Resend, e.g. `CEPCOM <noreply@your-verified-domain.com>`.

Do not send these secrets in chat and do not place them in `config.js` or any public file. The workflow uploads the Resend values to Supabase Edge Function secrets when both are present.

## Deploy

1. Copy the contents of this folder into the root of the GitHub repository (same level as `index.html`).
2. Commit/push the files to the `main` branch.
3. Open **GitHub → Actions → Deploy CEPCOM Supabase backend** and inspect the run. You can also use **Run workflow** to run it manually.
4. When successful, the workflow has applied the SQL migration and deployed `send-registration-email`.

The repository is configured for project ref `ayzutgrcknpwsyuhtitl`. GitHub Pages should continue to use **Deploy from a branch → main → /(root)**.

## How registration works

1. The browser inserts `first_name`, `last_name`, and `email` into `public.registrations` without requesting a returned row. This is intentional: public visitors may insert, but they may not read registrations.
2. Row Level Security permits public inserts only. Authenticated SELECT is limited to the admin JWT email `cepcom00@gmail.com`.
3. After the insert succeeds, the Edge Function attempts to send one thank-you email to the user's submitted email address. It does not send an admin notification.
4. The page displays a success message after the database insert. If email delivery fails, it clearly says the registration was saved but the email could not be sent.

## Email provider

Create/verify a sending domain in Resend before setting `RESEND_API_KEY` and `EMAIL_FROM`. If those two GitHub secrets are absent, the database migration and function deployment can still succeed, but the function will return an email configuration error until the secrets are added and the workflow is run again.

## Existing Supabase project note

The SQL migration uses `CREATE TABLE IF NOT EXISTS` and then applies table grants and Row Level Security policies. It is designed to work with the existing `public.registrations` table. If the GitHub Actions run reports a migration-history/synchronization error, stop and review the exact log before trying to repair migration history; do not delete the existing registrations table.

## Security

- The browser key in `config.js` is a publishable key, intended for public client use. The Edge Function uses Supabase's `withSupabase({ auth: 'publishable' })` to validate that the request carries this project's publishable key; legacy platform JWT verification is disabled for this function in `supabase/config.toml`.
- The Supabase database password, Supabase personal access token, Resend API key, and any secret/service-role key must remain in GitHub Actions Secrets / Supabase secrets.
- Public visitors cannot read, update, or delete registration rows. Only the authenticated admin identity can read the registrations list through the RLS policy.
