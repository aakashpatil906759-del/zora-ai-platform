# Full Stack Developer official assessment v1

The official Full Stack qualification is a 25-minute, four-prompt written work sample. It covers frontend state and asynchronous behavior, backend webhook reliability, safe database migrations, and production incident response.

The official prompts are versioned separately from the Full Stack practice workspace. Completing practice does not create an attempt or qualification. Every official response must contain at least 40 characters and no more than 8,000 characters. The server checks the authenticated candidate, attempt ownership, fixed assessment version, active deadline and allowed response keys before accepting the submission.

Submissions reuse the existing private `assessment_attempts` table and administrator review queue. The stored evidence includes the candidate's written response, prompt, competency and reviewer guidance. Objective score fields remain null. Administrators must record a written reason and explicitly approve or reject qualification; the existing assessment review audit stores the decision.

The candidate's `candidate_role_eligibility` status becomes `pending_review` after submission. After human approval it becomes `qualified`, which makes the candidate eligible for the general talent directory only when their profile also has employer discovery enabled. No resume file path, email address, AI score or automatic hiring recommendation is added to discovery.

## Database setup

Apply `supabase/migrations/0026_full_stack_official_assessment.sql` after migrations 0001–0025. The migration adds start and submit RPCs; it does not run automatically.

## Automated checks

`npm test`, TypeScript type-check, ESLint and the production build are run by GitHub Actions. These checks do not replace live Supabase RLS/RPC verification.

## Manual acceptance checklist

1. A candidate can start or resume an active 25-minute attempt.
2. Each response draft survives a page refresh in the same browser tab.
3. A candidate cannot submit incomplete responses, unknown answer keys, oversized text or another candidate's attempt.
4. Expired attempts are not accepted.
5. A completed submission appears in the administrator review queue as written evidence, with no objective score.
6. A reviewer must enter notes and explicitly approve or reject; the decision is audit logged.
7. Only after approval and candidate opt-in should the candidate appear for a verified employer's published Full Stack job.
