# Human assessment review v0.1

## Purpose
This module closes the loop between the candidate's objective Python Backend technical screen and a human qualification decision. An assessment score is evidence for a reviewer; it is not an automatic hiring or qualification decision.

## Reviewer workflow
1. An explicitly provisioned administrator opens **Admin → Assessments**.
2. The queue lists attempts with candidate identity, submission time, objective score and question-level answer feedback.
3. The reviewer records notes (10–3,000 characters) describing the evidence, strengths, gaps and rationale.
4. The reviewer chooses **Approve qualification** or **Reject qualification**.
5. PostgreSQL checks the caller's authenticated profile role, locks the attempt, rejects already-reviewed attempts, updates the attempt and role eligibility in one transaction, and writes an audit record.

## Security boundaries
- The API checks the signed-in profile role before calling reviewer RPCs.
- Both reviewer RPCs independently enforce `profiles.role = 'admin'` using `auth.uid()`; a forged browser request cannot elevate a candidate.
- The browser never receives a service-role key.
- The audit table has RLS enabled and no direct grants to anonymous/authenticated users. Decisions are written by the security-definer review function.
- A candidate cannot set their own role eligibility or write audit events.
- The review queue exposes candidate identity only to authenticated admins.
- The reviewer RPC locks the attempt and permits only one transition from `pending_review`.

## Migration
Apply `supabase/migrations/0007_assessment_human_review.sql` after migrations 0001–0006.

## Important limitations
- The queue currently shows question IDs, competencies, selected/correct options, points and explanations. It does not yet provide a full code-execution artifact or reviewer rubric.
- The audit records are stored, but a searchable audit viewer, appeal process, reviewer assignment, and second-review policy are not yet implemented.
- Rejection currently permits a candidate to start a fresh attempt; a formal cooldown/reassessment policy is still required.
- No employer talent-search endpoint is enabled by this module. Discovery must separately enforce verified-employer status, candidate consent, role qualification, validity and audit controls.
- The SQL migration has been reviewed in source but must be applied and tested in the target Supabase project before the workflow can be used. GitHub CI does not execute live database migrations.
