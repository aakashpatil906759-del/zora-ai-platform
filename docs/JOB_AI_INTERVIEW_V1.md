# Zora Job AI Interview v1

## Scope
An employer with a verified company account can invite a shortlisted candidate to a short, job-specific AI interview. The candidate must explicitly consent before starting. The interviewer asks one adaptive technical question at a time, for up to six candidate answers. The candidate sees qualitative feedback after submission. The employer can review the submitted transcript through the employer interview list.

## Frontend
- Employer applicant cards show an AI interview invitation action for shortlisted/interview-stage applicants.
- Candidate dashboard includes a job AI interview invitation list and an interview room.
- Candidate can start, continue and submit an interview.
- The UI discloses that the employer can review the submitted transcript and AI is not the final hiring decision maker.

## Backend
- `job_ai_interviews` stores invitation state, consent version/time, transcript and answer count.
- Employer invite is authorized through a security-definer RPC that verifies employer role, company verification, job ownership and application stage.
- Candidate transcript writes are authorized through a security-definer RPC that checks candidate ownership and session state.
- AI calls use the server-only OpenAI Responses API with `store:false`, structured JSON output and no resume/profile fields.
- Maximum six candidate answers, 3,000 characters per answer and 35-second provider timeout.

## Guardrails
- No numeric score, ranking, pass/fail or hiring recommendation.
- No evaluation of accent, grammar, emotion, face, personality or protected traits.
- AI feedback is qualitative and evidence-oriented. Employers retain the final decision.
- Candidate consent is required; the transcript is visible to the inviting employer after submission.
- API keys remain server-side. Provider error bodies and candidate answers are not written to logs.

## Limitations
- Text-only v1; no recording, live voice or video.
- Transcript is visible to the employer; candidate feedback is returned at completion but is not stored as a separate employer scorecard.
- Employer interview list is a separate endpoint and UI follow-up; no automatic status change to the application.
- Add human reviewer scorecards, transcript export/deletion controls, durable consent notice history and accessibility testing before a public pilot.
