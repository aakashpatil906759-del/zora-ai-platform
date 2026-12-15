# General hiring application workflow v0.1

## Candidate and employer flow

Candidates apply to a published job with an explicit statement that the application and profile details will be shared with that employer. Verified employers review applicants and move each application through a human-controlled stage flow:

`applied → shortlisted → interview → hired`

An employer may mark an application not selected from the applied, shortlisted, or interview stages. A hire may be recorded from shortlisted or interview. Hired and not-selected outcomes are final in this version. Applications can still move directly from shortlist to hire when the employer does not need another interview.

Only the verified employer that owns the job can change its application stages. The application owner and that verified employer can read its activity. There is no API or database path for an AI interview summary to advance a stage.

## Candidate-visible decision context

Employers must add at least 10 characters of role-related context before recording a hire or not-selected outcome. The same note is visible to the candidate in their application history. Shortlist and interview notes are optional and are also shared with the candidate. Do not put internal-only comments in these notes.

Each stage change records the acting account, previous and new stage, note, and timestamp in the append-only `job_application_events` table. Existing applications receive a snapshot of their known current stage; Zora does not infer earlier history that was never recorded.

## Database setup

Apply `supabase/migrations/0023_job_application_activity.sql` after `0022_job_ai_interview_controls.sql`. It replaces the employer status RPC, adds participant-readable application activity, and seeds one current-stage snapshot for applications already in the database. This change does not execute the migration against Supabase.

## Manual smoke checks after applying the migration

1. Apply for a published job as a candidate and confirm explicit application sharing consent is required.
2. Review that application as its verified employer; confirm the history shows the received application.
3. Shortlist it and add optional feedback. Confirm the candidate sees the new stage and note.
4. Move it to interview and schedule either an employer interview or an AI interview invitation.
5. Attempt hire or rejection without a 10-character note; confirm it is rejected. Repeat with role-related feedback and confirm the candidate sees the final outcome.
6. Try an invalid backward transition or an update from another employer; confirm the database RPC rejects it.
7. As an unrelated candidate or an unverified employer, try to read the activity table; confirm RLS denies access.
