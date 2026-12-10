# Sprint 1 — Zora foundation

## Goal
Create a local Next.js application with Supabase email authentication, safe candidate/employer role creation, role-specific dashboard routing and a basic admin route that can only be accessed by an explicitly provisioned admin.

## Included
- Next.js App Router + TypeScript
- Supabase SSR cookie-based client setup
- Next.js 16 proxy to refresh Supabase sessions
- Signup and login UI
- Auth callback route for email confirmation
- Database trigger that creates a profile and role-specific profile row
- Public signup allow-list: candidate and employer only
- Dashboard routing by server-read profile role
- Candidate, employer and admin dashboard placeholders
- Initial row-level security policies

## Not included yet
- Profile editing and resume uploads
- Employer verification workflow
- Job creation and applications
- Assessment engine / code execution
- Candidate eligibility search gate
- Official qualification assessments or AI matching
- Voice AI interviews
- Production consent manager and legal policy pages

## Local setup
1. Install Node.js 20.9 or newer.
2. Create a Supabase project.
3. In Supabase SQL Editor, run `supabase/migrations/0001_initial.sql`.
4. Run `supabase/migrations/0002_ai_interview_rate_limit.sql`.
5. Copy `.env.example` to `.env.local`.
6. Fill in the Supabase Project URL and Publishable key. Add `OPENAI_API_KEY` and `OPENAI_MODEL` to enable AI practice.
7. In Supabase Authentication > URL Configuration, set Site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback` to Redirect URLs.
8. Run `npm install`.
9. Run `npm run dev` and open `http://localhost:3000`.
10. Test candidate signup, logout, login, employer signup and candidate AI practice.

## Create the first admin
Public signup intentionally cannot create an admin. First create a normal account, then run the following in Supabase SQL Editor after replacing the email with your own verified account email:

```sql
update public.profiles
set role = 'admin'
where email = 'YOUR_VERIFIED_EMAIL';
```

This operation must be performed only by a trusted project owner in the Supabase SQL Editor. Do not add an admin-role field to the public signup form.

## Sprint 1 acceptance checks
- Candidate signup creates a profile with role `candidate`.
- Employer signup creates a profile with role `employer`.
- Attempting public signup with role `admin` is coerced to `candidate` by the database trigger.
- Unauthenticated users are redirected to login from protected dashboards.
- Candidate cannot open employer or admin dashboard.
- Employer cannot open candidate or admin dashboard.
- Admin dashboard is accessible only after manual role provisioning.
- User cannot update their own role through the exposed profile table.

## Important production blockers
Before a real public launch, add rate limiting, email abuse protection, stronger session refresh handling, production privacy/terms and consent capture, monitoring, secure file uploads, automated security tests, backup/restore verification and a reviewed RLS policy set for every new table.
