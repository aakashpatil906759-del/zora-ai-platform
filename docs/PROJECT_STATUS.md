# Zora pilot readiness

## Gemini provider integration

- V3 Gemini generation now retries HTTP 503 at most twice with 500 ms and 1,000 ms backoff under the existing 35-second deadline. HTTP 429 quota and rate-limit failures are not retried. V3 does not automatically switch providers.
- Interview generation precedes a single save attempt. Failed generation leaves the draft available for retry, and uncertain saves use the existing progress reconciliation. Atomic competing-save protection requires migration 0032 in the target database.
- A local live synthetic V3 sequence completed all three questions and the evidence report after the retry change. No HTTP 503 was observed in that run. This exercised the provider path in memory, without authenticated routes or database saves. Mocked tests exercise 503 retries and exhaustion.

- Added a configurable Gemini primary provider using the official Google Gen AI SDK. OpenAI remains selectable and can be enabled as an explicit fallback.
- Job interviews, practice, resume review and profile suggestions use the shared structured-output adapter. Fallbacks are surfaced to the workspace and logged by category.
- After the original PR validation, local live synthetic checks used `gemini-3.5-flash-lite` through the shared adapter. V3 question generation, a separately supplied three-answer evidence report, and the profile extraction JSON shape passed. These checks did not use candidate data or a deployed application.
- A complete sequential V3 run has not passed reliably. One retry received HTTP 503 from Gemini during question generation. Earlier provider failures were not captured with an HTTP status. Live OpenAI fallback, authenticated routes, database saves and full application end-to-end flows remain unverified.
- Migration `0032_atomic_interview_progress.sql` is a prerequisite for the atomic interview save flow. Its deployment state was not checked and no migrations were applied. See [provider setup](AI_PROVIDER_SETUP.md) and [V3 setup](JOB_INTERVIEW_V3.md).
- Current local checks passed typecheck, lint and production build. Automated tests passed 48 with one opt-in PostgreSQL test skipped. Mocked tests cover provider failures, quota, fallback notices, V3 retries and recovery.

## Interviewer V3 development

- New job interviews use a versioned adaptive question plan with bounded follow-ups and focus coverage. Existing V2 sessions continue on V2.
- Reports require evidence references for every answer. The interview room checks saved progress after uncertain submissions and detects stale answer counts.
- Job settings and the existing transcript schema remain in use. Gemini adds no database migration. See [V3 setup and limits](JOB_INTERVIEW_V3.md).
- Authenticated end-to-end verification remains outstanding.
- Migration 0032 checks interview progress under the existing row lock before saving. Stale submissions return a conflict. The migration is not applied automatically.
- The earlier V3 milestone passed local typecheck, lint, 34 unit tests and production build with placeholder build configuration. No live services or migrations were run in that milestone.

## Scope

The pilot focuses on one technology role and a human-reviewed hiring journey. PR #3 was merged into main before this milestone. The project owner reports that Supabase migrations have been completed. This milestone did not independently verify the deployed schema.

## Implemented in this milestone

- Replaced the public landing page with an employer-led pilot experience, candidate registration, a hiring journey, comparison and trust information.
- Removed claims about recording, automated coding checks and integrated AI assessments that the current work-sample workflow does not support.
- Added a pilot inquiry page that prepares an email draft using a configured public business inbox. It does not send or store inquiries automatically.
- Added a walkthrough linking to the existing company, jobs and talent workspaces. The walkthrough requires real account data and does not create sample candidates or reports.
- Added tests for inquiry draft creation and validation.

## Existing workflows

Candidate profiles, resume upload, applications, role work samples, human review, discovery preferences and introductions are implemented in the application. Employers have company verification, jobs, applicant review, talent discovery and interview tools. Administrators have verification and review queues and review history. These workflows require a configured Supabase deployment and suitable test accounts to verify end to end.

## Validation

- Typecheck and production build passed with placeholder Supabase configuration.
- All 28 unit tests passed, including offline checks for selected workflow helpers and migration definitions.
- Lint initially exhausted memory. The retry passed with a 1536 MB Node heap.
- Local production-server smoke checks returned HTTP 200 for the landing, pilot and guide pages. The pilot form rendered with a test contact configuration.
- No authenticated end-to-end, live AI, email delivery or deployed-schema checks were performed. The offline checks do not establish the state of a deployed database.

## Remaining work

- Set the public pilot contact inbox and verify the inquiry draft with a real email client. A user must send the draft themselves.
- Verify candidate, employer and administrator workflows against a non-production Supabase project with test accounts. The previous interview workspace permission error has not been independently resolved here.
- Verify live AI resume review and interview generation with a funded OpenAI project. The last observed request returned insufficient quota.
- Verify interview reports against actual answers and review the complete pilot journey with a human reviewer.
- Live email delivery and admin history database connectivity remain unverified. No email or production database changes were made during this milestone.
- Security review, authorization testing and RLS testing were not performed. These require a separate review.
- Assessment appeals, accommodations, independent rubric calibration and production retention and privacy processes remain incomplete.

See [the pilot runbook](PILOT_RUNBOOK.md) and [schema rollout notes](WORKSPACE_SCHEMA_ROLLOUT.md).
