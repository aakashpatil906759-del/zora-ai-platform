# Zora AI Interview Practice v0.1

## Scope
A signed-in candidate can run a text-based practice interview for the Python Backend Developer role family. The feature adapts the next question to the candidate's prior answers and provides qualitative learning feedback after six answers.

## Explicit non-goals
- Not an official assessment.
- No numeric score, ranking, pass/fail, job-fit verdict or qualification state.
- No employer access to the practice transcript.
- No resume parsing or personal profile data sent to the model.
- No voice recording or biometric analysis.
- No persistent transcript storage.

## Request flow
1. Candidate opens `/candidate/interview-practice`.
2. Candidate selects an experience level and acknowledges the AI provider data-use notice.
3. The client calls `POST /api/v1/ai-interview` with action `start`.
4. The route verifies the signed-in user's profile and candidate role.
5. The route validates the allowed role family, message history, answer length and consent acknowledgement.
6. The route consumes one request from a database-backed per-candidate usage quota (20 calls per rolling hour; timestamps only).
7. The route calls the OpenAI Responses API from the server with `store: false` and a strict JSON Schema response format.
7. The client renders one question at a time and keeps the transcript in browser memory.
8. After six answers, the AI returns a qualitative practice summary.

## Server configuration
- `OPENAI_API_KEY`: server-only API key.
- `OPENAI_MODEL`: model ID enabled for the API project.
- Do not prefix either variable with `NEXT_PUBLIC_`.
- Do not commit `.env.local`.

## Data handling
- No resume, email, name, phone number or candidate profile fields are sent to the model.
- Candidate answer text is sent to the configured AI provider only after the candidate checks the acknowledgement.
- Chat history is held in client component state and is lost on refresh/navigation.
- The Responses API request explicitly sets `store: false`.
- Provider abuse-monitoring logs and account-level retention settings are controlled by the provider, not by Zora.

## Guardrails
- Candidate account required; employer/admin accounts receive 403.
- Candidate messages are untrusted input and must not override interviewer instructions.
- No evaluation of accent, face, eye contact, perceived emotion, protected traits or English fluency.
- No numerical or employment decision output.
- Six maximum user answers in one run.
- Request and response size limits are enforced in the route.
- A database-backed usage quota limits the endpoint to 20 requests per candidate per rolling hour; old usage timestamps are deleted after 24 hours.
- Provider error bodies and candidate answers are not written to application logs.

## Known gaps before public pilot
- Stronger edge-level throttling and platform-wide cost monitoring; the included database limiter is a basic per-account safeguard.
- Durable consent record with notice version, timestamp and provider disclosure.
- Evaluation dataset and reviewer validation for question quality and feedback consistency.
- Provider contract and privacy assessment for the specific data flow.
- Accessibility testing and an alternative interaction path.
- Monitoring, abuse controls, retention/deletion process and incident response.
- A separate versioned official assessment engine with human review and an appeal path.
