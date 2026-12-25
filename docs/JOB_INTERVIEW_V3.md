# Job interviewer V3

New job interviews use V3 when the candidate starts. Existing in-progress interviews without a V3 marker continue on V2. Job settings still use the V2 format and retain the existing 3–6 question limit, difficulty and focus selections.

## Conversation behaviour

- The interviewer can probe a specific gap or trade-off in the previous answer. Consecutive follow-ups are disallowed.
- The turn planner reserves enough questions to cover every selected focus area. A follow-up is available only when there is room.
- The server validates the chosen question type and strategy against the plan. Reports require one reference per saved answer and retain the existing qualitative report format.
- The first and subsequent interviewer messages carry a V3 marker and strategy in the existing transcript JSON. The report records its version. No migration is required.

## Recovery and limits

After a submission error, the room checks the saved transcript for the exact answer at the expected position. If the check fails, submission remains paused until progress can be checked. If another session changed progress, the candidate is asked to review the current question and draft. Draft text remains in page memory and is lost on refresh or closing the page.

The client sends its expected answer count to detect stale submissions. Migration 0032 checks the next count while the save function holds the interview row lock. A competing save receives a conflict and the API returns HTTP 409. Apply the migration before deploying the updated application. Older clients without an expected count must refresh before submitting.

The PostgreSQL concurrency test is opt-in. Set `ZORA_TEST_DATABASE_URL` to a disposable local database named `zora_interview_test` and run `npm test`. It exercises the migration's progress guard with two connections and a synthetic interview table.

V3 uses the configured server-side AI provider, existing consent and usage controls, and optional browser speech. See [provider setup](AI_PROVIDER_SETUP.md) for Gemini and optional OpenAI configuration. It does not provide streaming voice or audio recording. Live generation and authenticated end-to-end testing require a configured non-production environment and available provider quota.
