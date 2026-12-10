# Deploying UNLOCKED to Vercel (private)

How this branch runs on Vercel with its own Supabase project.

## Supabase (new project)
1. Create a project. Under Data access, keep **Data API** and **auto-grant API access to new tables** on
   (the migrations do not GRANT to `anon`/`authenticated` themselves). Auto-RLS can stay on: every table already enables RLS.
2. SQL Editor: run every file in `supabase/migrations/` in name order, then the content part of `scripts/seed.ts`
   (goals, exercises, progression stages, skills, skill dependencies).
   The editor runs a paste as one transaction, so the enum value `legs` must be committed before rows use it:
   run the migrations and the content as two separate queries.
   The migrations also create the Storage bucket `proofs`.
3. Authentication > URL Configuration: Site URL = the Vercel production domain; add it to Redirect URLs.

## Vercel
- Environment variables (Production and Preview):
  - `NEXT_PUBLIC_SUPABASE_URL` (API URL, without `/rest/v1`)
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable key)
  - `SUPABASE_SERVICE_ROLE_KEY` (secret key; server only)
  - optional `NEXT_PUBLIC_SITE_URL` (absolute origin for invite links; falls back to the request host)
  - leave `ANTHROPIC_API_KEY` / `UNLOCKED_AI_PLANS` unset to keep the AI generator off
- Settings > Deployment Protection: Vercel Authentication, scope **All Deployments** (free on Hobby).
- Settings > Environments > Production > Branch Tracking: the branch to show.
