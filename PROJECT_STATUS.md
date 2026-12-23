# Zora project status

For the current pilot milestone, see [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md) and the [pilot runbook](docs/PILOT_RUNBOOK.md).

**Current milestone:** Job interview V2 and workspace improvements. See `docs/JOB_INTERVIEW_V2.md` for setup and validation scope.

## Reliability follow-up

- Checked the definitions in migrations 0024–0031 against the workspace query contracts. Added offline checks for the named routines, notification columns, event types and job settings column. These checks do not establish the state of a deployed database.
- Notifications now distinguish a missing `user_notifications` table from other database failures. Migration 0027 creates the table, 0029 and 0030 extend its event types, and 0031 adds `jobs.interview_settings`. Apply only missing migrations in ascending order manually.
- Interview provider errors now use the same recognized quota, model, configuration, request and rate-limit categories as resume review. Server diagnostics contain only the status and recognized identifiers.
- Fixed introduction event categorization for email preferences. Added tests for dry-run option parsing, retry limits and delivery review decisions.
- Typecheck, lint, 26 unit tests and the production build passed locally with placeholder build configuration. No migrations were applied and no live provider calls or emails were made in this follow-up.
- The previously observed interview database permission error remains unresolved. Security review and authorization testing were not performed. Live migration state, interview execution, email delivery and admin history still need verification in the configured environment.

## Job interview and workspace update

- Added per-job interview length, difficulty and focus settings, captured when a session starts.
- Reports include answer references and areas not demonstrated. Hiring decisions remain human-controlled.
- Added notification read/unread controls, saved email preferences, and an optional scheduled delivery worker with a persistent local ledger.
- Candidate overview shows profile completion and recent notifications. Talent cards explain explicit role, skill and location matches.
- Added searchable review history for assessment and company decisions, with the latest saved AI evaluation review per attempt.
- Migration 0031 is required for job settings. Live OpenAI requests returned insufficient credits. Authenticated candidate navigation was checked, while email delivery and admin history require operator configuration.

## Full Stack assessment and practice

- Added a 25-minute official Full Stack work-sample assessment with four separate, versioned prompts and candidate-side draft recovery.
- Official submissions are stored in the existing private assessment attempt tables with server-side expiry and ownership checks.
- The administrator assessment queue presents written responses and competency guidance; objective score fields remain null.
- Qualification requires explicit administrator review, written notes and an audit record. General talent discovery also requires candidate opt-in and a verified employer.
- The separate 20-minute practice workspace remains available and does not create a qualification.
- Requires migration 0026 after migrations 0001–0025.

## Implemented
- Next.js App Router, TypeScript, Supabase Auth, cookie session refresh and role-protected dashboards.
- Candidate profiles, private resumes, candidate-reviewed AI profile suggestions and role-family assessments with human review.
- Employer verification, job creation and publication, candidate job search and consent-gated applications.
- Employer applicant review, shortlist/interview/hire workflow, interview scheduling and job-specific AI interviews with a separate human scorecard.
- Administrator queues for employer verification and assessment review.
- Application activity and candidate-visible decision feedback use migration 0023.
- Candidate and employer workspaces include job editing and closure, interview evidence, resume review and recent application updates. Optional application qualification sharing requires migration 0024.

## Current gaps
- Candidate application withdrawal and reapplication, delivered notifications, and interview rescheduling.
- A complete current-qualification and consent gate for general employer discovery and explainable matching.
- Real-time voice/video interviewing; current browser speech support does not record or store audio.
- Assessment appeals, accommodation workflow, independent rubric calibration, and a full security test suite.
- Production privacy/terms, consent management, deletion/retention controls and legal review.

## Candidate profile and resume v0.2
- Added a candidate profile editor for name, city, headline, professional summary, experience, skills, links, availability and expected salary range.
- Added private resume upload to a per-user folder in the `candidate-resumes` Supabase Storage bucket (PDF/DOC/DOCX, max 10 MB).
- Added SQL policies that allow a candidate to upload, read, update and delete only files under their own user-ID folder.
- Added explicit employer-discovery preference. This is not sufficient for discoverability; the future search endpoint must also enforce role-specific qualification and consent.
- Candidate dashboard now shows profile completion and links to the profile editor.

## Signup diagnostics v0.2
- Moved signup and login from browser-side Supabase calls to server actions to improve error handling and avoid exposing raw browser network failures.
- Added user-friendly diagnostics for missing or unreachable Supabase configuration.
- Added `/api/v1/system/health`, which reports environment-variable presence, project hostname and AI configuration status without exposing credentials. It does not authenticate, test upstream connectivity or test migrations.

## AI Profile Assistant v0.1
- Added a candidate-only AI profile extraction endpoint using the OpenAI Responses API and structured output.
- Candidate must explicitly consent before resume text is sent to the configured AI provider.
- Candidate pastes resume text; Zora suggests a headline, summary, skills with supporting evidence, project highlights and missing-information prompts.
- Suggestions are shown for candidate review and are not automatically saved.
- Skills from resume text remain self-reported / AI-extracted, not verified assessment results. No scoring, ranking, pass/fail or qualification decision is made.
- Resume text and AI response are not stored in the Zora database; the request uses `store: false`.
- Added a database-backed limit of six AI profile extractions per candidate per rolling hour; only request timestamps are stored.

## AI Profile Assistant v0.1
- Candidate-only, authenticated endpoint for resume-text profile extraction.
- Requires explicit acknowledgement before sending resume text to the OpenAI API.
- Structured response includes candidate-editable headline, summary, skills with evidence, project/experience highlights and missing-information questions.
- Candidate must review suggestions and explicitly apply/save them; no direct AI database write.
- No numeric score, ranking, pass/fail, verified skill or hiring recommendation.
- Uses `store: false`; the Zora database stores neither input text nor model output.
- Separate account-level limit of six requests per rolling hour; timestamps only.
- Requires migration 0004 and `OPENAI_API_KEY` / `OPENAI_MODEL`.
- Current limitation: candidate pastes resume text manually; automatic PDF/DOCX parsing is not implemented.

## Verification performed in this environment
- Project JSON files parsed successfully.
- TypeScript syntax transpilation passed for the source files.
- A full dependency-backed typecheck/build and live Supabase/OpenAI test were not completed because npm dependency installation timed out and live project credentials were not available.

Do not treat this scaffold as production-ready until the missing modules and security review are complete.


## AI-first brand and product refresh
- The public landing page now presents Zora as an AI talent intelligence product for India.
- Added illustrative AI interview and evidence scorecard UI (not connected to a live AI service).
- Added six product capability cards: profile intelligence, adaptive AI interviews, practical assessments, reusable skill passport, explainable matching and employer hiring workspace.
- Added a Mercor-inspired AI architecture plan with public-source notes and a phased technology recommendation.
- Live AI services were not connected in the initial refresh; a bounded text practice interviewer was added in v0.1 below. Real-time audio, official assessment execution and talent matching remain unimplemented.

## AI Interview Practice v0.1
- Added a candidate-only Python Backend practice interview route.
- Uses the OpenAI Responses API from a server-side route; API credentials remain server-side.
- Uses structured JSON output for adaptive questions and qualitative learning feedback.
- Limits each practice run to six candidate answers.
- Adds an explicit data-use acknowledgement and explains provider retention at a high level.
- Adds a database-backed limit of 20 AI turn requests per candidate per rolling hour; it records timestamps, not answer text.
- Keeps transcript in browser memory; does not store it in the Zora database.
- Does not score, rank, pass/fail, qualify or recommend candidates for employment.
- This is a prototype; production-grade rate limiting, consent ledger, model evaluation, accessibility review and privacy/security review remain outstanding.


## Python Backend assessment engine v0.1
- Added candidate-facing 30-minute Python Backend technical screen with 12 scenario questions covering Python correctness, async behaviour, transactions, API idempotency, query/index design, N+1 queries, validation, authorization, concurrency, integration testing and caching.
- Added migration 0006 with private question answer keys, candidate-owned attempts and role eligibility records.
- Candidate questions are delivered through a security-definer RPC that returns prompts/options but never answer keys.
- The submission RPC derives identity from auth.uid(), checks attempt ownership/expiry/question IDs, scores answers in PostgreSQL, and returns explanations only after submission.
- Each attempt is 30 minutes; an active attempt can be resumed. New attempts are blocked while role eligibility is pending human review or already qualified.
- All new submissions remain pending_review. Objective scoring does not make a qualification decision and does not grant employer-search visibility.
- Candidate can read only their own attempt and eligibility records. Direct insert/update grants are not issued for these tables.
- Not yet implemented: reviewer queue and decision controls, appeals/reassessment policy, sandboxed coding tasks, threshold calibration, employer discovery/search gate, audit workflow and full security testing.


## Admin human assessment review v0.1
- Added a protected administrator review queue for pending Python Backend assessment attempts.
- Reviewers can inspect candidate identity, submission time, objective score, selected/correct answers, competency labels and explanations.
- Qualification decisions require written reviewer notes (10–3,000 characters) and an explicit approve/reject action.
- Added migration 0007 with admin-only security-definer RPCs, row locking to prevent duplicate review, role-eligibility updates and an append-only assessment review audit table.
- The browser/API role check is backed by a second independent admin-role check inside PostgreSQL. Candidates cannot directly update eligibility or write audit records.
- Rejected candidates may currently retake; cooldown/reassessment policy, appeals, reviewer assignment and searchable audit viewer remain future work.
- No employer talent discovery is enabled. Qualification alone must not create discoverability; verified employer access and candidate consent must also be enforced by a future search endpoint.
- Apply migration 0007 after 0001–0006. The migration has not been executed against the live Supabase project in this environment.


## Employer company verification v0.1
- Added employer company verification form for legal name, business email, website, industry, company size, optional GSTIN and supporting PDF/JPG/PNG document (max 10 MB).
- Added private `employer-verification-docs` storage bucket. Employers can upload/read only within their own user-ID folder; admins can read submitted evidence.
- Added authenticated submission RPC and admin-only review RPC. Database functions independently check account role; browser-supplied roles are not trusted.
- Added admin company verification queue with short-lived document links, approve/reject controls and mandatory reviewer notes.
- Added append-only `company_verification_audit` records for decisions.
- Job creation and candidate discovery remain locked. Employer verification alone is not sufficient for talent search; role-specific qualification and candidate consent are also required.
- Requires applying Supabase migration 0008. This code change does not execute the migration against the live database.

## Employer job management v0.1
- Added a jobs table for Python Backend Developer and Full Stack Developer roles, with full-time/contract type, remote/hybrid/onsite workplace, location, description, requirements, optional annual INR salary range and draft/published/closed status.
- Job creation is restricted by PostgreSQL RLS to the authenticated employer who owns the record and whose company verification status is `verified`.
- Added employer API for listing and creating jobs. The API independently checks the authenticated account role and current company verification status; database RLS remains the enforcement boundary.
- Verified employers can save drafts or publish openings. Published jobs are visible to signed-in candidates; employers can read their own drafts.
- Added candidate opportunity board at `/candidate/jobs` and navigation entry. Candidate job applications are not yet enabled, and job visibility does not expose candidate profiles.
- Requires applying migration 0011 after migrations 0001–0010.
- Not yet implemented: job editing/closing UI, applications, employer applicant review, notifications, job moderation and end-to-end security tests.


## AI Lab Expert product direction (design milestone)
- Added `docs/AI_LAB_EXPERT_TRACK.md` defining Zora's two-sided talent marketplace: traditional employer hiring plus AI-lab expert projects.
- Initial expert track is AI Training and Evaluation Specialist, with planned extensions for Domain Experts, AI Data and Benchmark Specialists, and AI Research / ML Engineers.
- Assessment standard is role-specific baseline screening plus realistic practical work samples, published rubrics, evidence-backed feedback and human review where appropriate.
- AI-lab project work will have separate project briefs, candidate applications, deliverable QA and explicit terms. It will not silently grant general employer-search visibility.
- This is product design only. The AI-lab expert assessment, project workflow, payments and contract tooling are not yet implemented.

## AI Training & Evaluation Specialist assessment v0.1 (code pushed; migration pending)
- Added a 75-minute practical work-sample assessment with four exercises: model-response comparison, factuality/uncertainty review, rubric scoring, and evaluation edge-case design.
- Candidate page: `/candidate/ai-expert-assessment`; added candidate dashboard call-to-action and navigation.
- Added migration `0012_ai_expert_assessment.sql` with candidate-owned attempts, server-side expiry, submission locking, and admin-only review RPCs.
- Added admin review queue to the administrator dashboard. Human reviewer records notes and explicitly approves or rejects the expert-track qualification.
- No LLM-generated score or automatic pass/fail is used in this assessment version. The current rubric is reviewed by a human.
- This is an initial practical work-sample pilot, not yet a validated psychometric or hiring predictor. AI-assisted rubric feedback and benchmark calibration remain future work.
- **Required before testing:** apply migration 0012 in the Supabase SQL Editor. This GitHub push does not apply the database migration automatically.


## Job-specific AI interviewer v1 and controls
- Employers can invite shortlisted candidates to a six-answer, job-specific AI interview.
- Candidates must acknowledge the AI data-use notice before starting; answers and transcript are disclosed to the inviting employer.
- AI generates adaptive questions and a qualitative summary. It does not produce a numeric hiring score, ranking, pass/fail or hiring recommendation.
- Candidate interview state and transcript are persisted in Supabase; candidates can resume an in-progress interview.
- Browser speech recognition can optionally dictate answers and browser speech synthesis can read questions aloud. Audio is not recorded or stored by Zora.
- Employers can review submitted transcripts and AI summaries, then save a separate human scorecard with competency ratings and written evidence notes.
- Employer controls now include cancelling pending/in-progress invitations and preventing repeat invitations after an interview has started, been submitted or cancelled.
- Prompt hardening treats job descriptions and candidate answers as untrusted data; AI output fields and lengths are validated.
- Requires migrations 0019, 0020, 0021 and 0022 in order. These migrations must be applied in Supabase before the corresponding features work.
- Live voice/video conversation, independent AI model evaluation, robust concurrency/idempotency, candidate notifications, consent withdrawal/retention controls and full production security review remain outstanding.


## General hiring application workflow v0.1
- Added migration 0023 with participant-readable application stage history and a locked, verified-employer status RPC.
- Employer stage changes now follow allowed forward transitions; hired and not-selected outcomes require at least 10 characters of candidate-visible, role-related context.
- Candidate and employer application views show the same stage timeline and shared feedback. AI interview summaries do not move applications.
- Existing applications are seeded with one snapshot of their known current status; earlier stages are not inferred.
- Requires applying migration 0023 after migrations 0001–0022. Use `docs/APPLICATION_WORKFLOW_V0_1.md` for the stage rules and manual smoke checks.


## Application lifecycle and in-app notifications v0.1
- Candidates can withdraw active applications or reapply to the same still-published job. The same application record is reused and stage history records the withdrawal/reapplication.
- Withdrawing also cancels pending/accepted scheduled interviews and invited/in-progress AI interviews.
- In-app notifications are created for new applications, application stage changes, interview scheduling/acceptance/decline/cancellation, and AI interview invitations/submissions/cancellations.
- Notifications are private to each recipient, support read/unread state, and are shown in the workspace top bar.
- Email/SMS/push delivery and interview rescheduling are not included.
- Requires migration 0027 after migrations 0001–0026.


## Additional technology role assessments v1
- Added six role-specific work samples: Frontend Developer, Backend Developer, Data Analyst, DevOps Engineer, Machine Learning Engineer and QA Engineer.
- Versioned generic definitions expose candidate prompts while keeping reviewer rubrics private.
- All submissions use server-timed attempts and the existing admin human-review/audit process; score fields remain null.
- Requires migration 0028 after migrations 0001–0027.


## Candidate-controlled employer introductions v0.1
- Verified employers can request a contact introduction only for a published job and a candidate who remains opted in and human-qualified for that role.
- Candidates accept, decline or later revoke the introduction request.
- Employer API returns the candidate's email only after explicit acceptance and only while discovery consent remains enabled.
- Request actions are audit logged and both parties receive in-app notifications. Private request tables have no direct authenticated table access.
- Requires migration 0029 after migrations 0001–0028.


## Interview rescheduling and audit history v0.1
- Employers can reschedule an existing interview without creating a duplicate.
- Rescheduling clears the prior acceptance/decline, returns the invitation to pending, and notifies the candidate to confirm the new time.
- An append-only event history records initial scheduling, changes and candidate responses.
- Requires migration 0030 after migrations 0001–0029.
