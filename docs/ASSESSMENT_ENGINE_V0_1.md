# Python Backend Technical Screen v0.1

## What it does
- 12 scenario-based questions for Python Backend Developer.
- 30-minute server-side time limit.
- Objective grading is performed by a PostgreSQL security-definer function.
- Answer keys and explanations are not returned until submission.
- Every result goes to `pending_review`. No score directly qualifies or rejects a candidate.

## Competencies
Python correctness, async behaviour, transactions, idempotent APIs, query/index design, N+1 query patterns, SQL input validation, HTTP validation semantics, object-level authorization, concurrency, integration testing and cache invalidation.

## Setup
Apply `supabase/migrations/0006_qualification_assessment.sql` after migrations 0001–0005.

## Candidate flow
1. Sign in as a candidate.
2. Open Candidate Workspace → Role assessments.
3. Start or resume the Python Backend screen.
4. Select one option per question and submit.
5. Review objective score and explanations.
6. Wait for human review before any qualification decision.

## Security model
- Identity is always taken from `auth.uid()`.
- Clients cannot directly select the assessment question table or answer keys.
- Candidates cannot insert or update attempt scores or eligibility records.
- RPC validates ownership, active status, expiry and question IDs.
- Candidate can read only their own attempt/eligibility rows.
- Reviewer approval is not implemented yet; consequently, no candidate is qualified by this version.

## Known limitations
- This is a multiple-choice engineering-judgement screen, not a code execution assessment.
- No human reviewer dashboard, appeal process, calibrated thresholds or role search are implemented yet.
- Do not use this pilot score as an employment decision.
- Test the migration and workflow in a staging Supabase project first.
