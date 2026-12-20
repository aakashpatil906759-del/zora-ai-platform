# Zora workspace upgrade

## Candidate workspace

The overview uses the candidate's own profile, qualification, application and interview records. It links to the assessment workspace, application timelines, scheduled interviews and the AI interview history. Recent updates are a view of application events; email and push notifications are not implemented.

The job interview setup explains consent and browser speech. The room shows the current question, saved exchanges, progress, connection state and optional speech synthesis or dictation. Submitted turns use the existing interview API. Pausing leaves submitted turns on the server; an unsent draft stays in the current page only. Browser speech availability varies and a browser speech provider may process dictation. Zora does not record or store audio. The six turn backend does not support early submission or a live voice connection.

Results show the saved AI summary, strengths, areas to explore, next steps and the actual question and answer evidence. Competency labels come from the saved interviewer turns. AI observations do not change hiring stages.

The resume workspace extracts PDF, DOC and DOCX text on the server, with a 10 MB file limit, a 30 page PDF limit and a 12,000 character text limit. Scans and encrypted files may need pasted text. Extraction does not save the file. The existing profile form manages the private original separately. After consent, the AI review proposes edits anchored to unique excerpts. Candidates can edit, accept, skip and undo each change. Bracketed placeholders must be resolved before acceptance. Export is plain text and does not preserve the original layout. Review and export do not modify the original or the candidate profile.

## Employer workspace

Verified employers can create, edit, publish, close and reopen jobs. The applicant workspace retains the existing human stage controls, candidate feedback, scheduling and AI invitations. Submitted AI interviews show the saved answers alongside the AI observations and a separate human scorecard. Reviewers must choose each rating and record notes.

Migration 0024 adds optional, per application sharing of human reviewed qualification evidence. The candidate selects this option when applying. Existing applications are not shared automatically. Evidence is shown only for a qualified assessment matching the job's role family name; unmatched roles or applications without consent show no evidence. The display uses the reviewed attempt's objective result and competency totals, not answer keys or private reviewer notes. This is not an automatic hiring decision.

## Setup

1. Use Node.js 24 or newer. The PDF extraction dependency documents Node.js 24 support; CI uses Node.js 24.
2. Install dependencies with `npm ci`.
3. Configure the Supabase URL and publishable key as described in `.env.example`. Configure `OPENAI_API_KEY` and `OPENAI_MODEL` on the server for AI features.
4. In the Supabase SQL editor, confirm migrations 0001 through 0023 are applied in order, then apply `supabase/migrations/0024_application_qualification_evidence.sql`. Do not rerun already applied migrations. Migration 0024 is required for optional qualification sharing. No migration was applied by this development work.
5. Restart the application after changing environment variables. Confirm the private `candidate-resumes` bucket and existing storage policies are configured.

The resume review shares the existing AI profile extraction limit from migration 0004. Job interviews use the existing turn limiter and migrations documented in `docs/JOB_AI_INTERVIEW_V1.md`. The AI requests use `store: false`; candidate review text is not saved in the Zora database.

## Manual checks with a configured project

- Sign in as a candidate, update the profile and upload a private resume.
- Extract a text PDF or Word file in the workspace. Review and edit suggestions, accept or skip them, preview and download the text copy. Check that the original is unchanged.
- Apply to a published job with and without optional qualification sharing. Check application activity and candidate visible feedback.
- As a verified employer, edit and close a job, reopen it, review applicants and inspect any shared qualification evidence.
- Shortlist an applicant, schedule an interview and send an AI interview invitation. As the candidate, consent, submit turns, pause and resume, and review the completed history.
- As the employer, inspect the saved transcript and complete the human scorecard. Confirm no hiring stage changes automatically.
- Check candidate and employer role separation and narrow screens. Browser microphone permission is requested only when dictation is used.

## Validation scope

Typecheck, lint and production build are run locally with CI placeholder environment values. Local fixture checks cover PDF and DOCX extraction and overlapping edits. A browser preview with simulated API responses covers interview setup, a submitted turn, resume acceptance and desktop and mobile layout. Live Supabase, OpenAI, microphone, legacy DOC and migration execution require a configured environment and remain manual checks.

## Files changed in this milestone

- `.github/workflows/ci.yml`
- `PROJECT_STATUS.md`
- `README.md`
- `app/api/v1/ai-resume/review/route.ts`
- `app/api/v1/candidate/jobs/route.ts`
- `app/api/v1/candidate/resume-text/route.ts`
- `app/api/v1/employer/applications/route.ts`
- `app/api/v1/employer/jobs/route.ts`
- `app/api/v1/interviews/route.ts`
- `app/api/v1/job-ai-interviews/route.ts`
- `app/candidate/dashboard/page.tsx`
- `app/candidate/profile/page.tsx`
- `app/employer/dashboard/page.tsx`
- `app/globals.css`
- `components/candidate/activity-updates.tsx`
- `components/candidate/job-ai-interviews.tsx`
- `components/candidate/job-board.tsx`
- `components/candidate/resume-workspace.tsx`
- `components/employer/applicant-list.tsx`
- `components/employer/job-ai-interview-results.tsx`
- `components/employer/jobs-manager.tsx`
- `components/employer/verification-form.tsx`
- `components/interview/job-interview-evidence.tsx`
- `docs/FRONTEND_WORKSPACE_UPGRADE.md`
- `lib/resume-review.ts`
- `lib/resume-text.ts`
- `package-lock.json`
- `package.json`
- `supabase/migrations/0024_application_qualification_evidence.sql`
- `types/word-extractor.d.ts`
