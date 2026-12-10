# Zora setup on Windows

## Install prerequisites
1. Install Node.js 22 LTS (or another supported Node.js version 20.9+).
2. Install Git for Windows.
3. Install VS Code or Cursor.
4. Restart PowerShell after installation so `node`, `npm` and `git` are on PATH.

Check in PowerShell:

```powershell
node --version
npm --version
git --version
```

## Create and configure Supabase
1. Create a Supabase project.
2. Open **SQL Editor** in the Supabase dashboard.
3. Run the migrations in this order, once each:
   - `supabase/migrations/0001_initial.sql`
   - `supabase/migrations/0002_ai_interview_rate_limit.sql`
   - `supabase/migrations/0003_candidate_profile_and_resume.sql`
   - `supabase/migrations/0004_ai_profile_usage_limit.sql`
   - `supabase/migrations/0005_candidate_profile_summary.sql`
4. Open **Project Settings → API** (or the project's Connect/API panel).
5. Copy the Project URL and Publishable key from the same project.
6. In the project folder, run:

```powershell
Copy-Item .env.example .env.local
```

7. Open `.env.local` and replace the Supabase placeholders. Keep the OpenAI key server-side (without a `NEXT_PUBLIC_` prefix). Set `OPENAI_MODEL` to a model available to your API project.
8. Open **Authentication → URL Configuration** and set:
   - Site URL: `http://localhost:3000`
   - Redirect URL: `http://localhost:3000/auth/callback`

## Run the app
Open PowerShell in the folder containing `package.json`:

```powershell
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## First test
1. Register as a candidate using one email address.
2. Complete the email confirmation flow if enabled.
3. Log in and confirm the candidate dashboard opens.
4. Sign out.
5. Register as an employer using a different email address.
6. Confirm the employer dashboard opens and shows verification pending.
7. As a candidate, open `/candidate/profile`, save your details and upload a test resume. The resume must remain private to your account.
8. Open `/api/v1/system/health` to check that the Supabase URL and publishable key are detected.

## Admin access
There is no admin option on public signup. After registering and confirming your own account, promote it manually in Supabase SQL Editor:

```sql
update public.profiles
set role = 'admin'
where email = 'YOUR_VERIFIED_EMAIL';
```

Only do this for a trusted platform operator. Then sign out and sign in again. Do not place service-role keys in `.env.local` with a `NEXT_PUBLIC_` prefix.

## Common issues
- **Signup says Supabase could not be reached:** Open `/api/v1/system/health`. Confirm both Supabase variables are present and the displayed project host matches the project you copied the key from. Check that the project is active, then stop and restart `npm run dev`. The health endpoint checks environment configuration only; it does not validate the key or database migrations.
- **Signup says database error saving new user:** Run migration `0001_initial.sql` once in the same Supabase project. Check that the `on_auth_user_created` trigger exists.
- **Email confirmation link fails:** Confirm the Site URL and callback redirect URL in Supabase Authentication settings.
- **Profile row missing:** Check whether the SQL migration and `on_auth_user_created` trigger were installed successfully.
- **Dashboard says login required:** Confirm email first if Supabase email verification is enabled.
- **AI practice says not configured:** Add `OPENAI_API_KEY` and `OPENAI_MODEL` to `.env.local`, then restart the dev server.
- **AI practice says run migrations:** Confirm migrations 0001 and 0002 were run in order.
- **Candidate profile or resume upload says migration missing:** Run migrations 0003, 0004 and 0005 in order. Do not rerun earlier migrations that have already succeeded.
- **AI provider returns an error:** Check your API project has access to the configured model and has billing/usage limits set.
- **Admin dashboard redirects away:** Check that the manually updated profile role is `admin`, then sign out and back in.
