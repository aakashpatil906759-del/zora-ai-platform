# Full Stack work sample practice

The candidate role assessments page links to a 20-minute Full Stack practice workspace. Four written scenarios cover frontend response ordering, API retries, database pagination and cross-stack debugging. The versioned blueprint and evidence criteria live in `lib/assessments/role-work-samples.ts` and can support additional practice tracks.

Candidates can start, write, finish and download a plain-text worksheet. Drafts are saved in the current browser tab and recovered on refresh. The timer is based on the local clock. Closing the tab may discard the draft. The workspace includes a self-review rubric after finishing or reaching the time limit.

This is practice only. It does not submit an assessment to Supabase, create a qualification, or record an administrator decision. The timer is not an official assessment deadline. A production Full Stack qualification and human review queue remain to be implemented. Existing Python Backend and AI Training & Evaluation assessments are unchanged.

## Check locally

1. Run `npm ci`, then `npm run dev` with the existing Supabase configuration.
2. Sign in as a candidate and open Role assessments, then Full Stack practice.
3. Start practice, enter a response and refresh the tab. Confirm the response and remaining time are retained.
4. Finish practice and download the worksheet. Check the rubric and restart the session.
5. Confirm the existing assessment links still open. No qualification should be added by practice.

## Validation

`npm test` checks blueprint structure, progress and timer calculations. Typecheck, lint and production build validate the application compilation. These checks do not exercise a live Supabase project or an official assessment submission.

No migration is required for this practice workspace. Existing migrations remain unchanged.
