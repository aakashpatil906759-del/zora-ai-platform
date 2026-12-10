# Zora AI Profile Assistant v0.1

## Purpose
Help a candidate turn resume text they choose to submit into a structured, editable profile draft. This is profile assistance, not skill verification or hiring evaluation.

## Candidate flow
1. Candidate opens `/candidate/profile`.
2. Candidate pastes resume text into the AI Profile Assistant. The current prototype does not automatically read PDF/DOCX files; private file upload is a separate profile feature.
3. Candidate chooses Python Backend Developer or Full Stack Developer.
4. Candidate checks the explicit data-use acknowledgement.
5. Candidate requests suggestions.
6. The AI returns a headline, professional summary, skills with supporting evidence, project highlights, experience highlights and missing-information prompts.
7. Candidate reviews the suggestions and may copy the headline, summary and skills into the editable form.
8. Candidate must separately save the profile.

## Data handling
- The endpoint is candidate-only and requires an authenticated profile.
- The request is sent to the configured OpenAI Responses API only after acknowledgement.
- API request uses `store: false`.
- Zora does not persist resume text or AI results in its database.
- The provider may retain content briefly for abuse monitoring under its API data controls.
- The rate limiter stores candidate ID and request timestamp only, with a maximum of six requests per rolling hour.
- Never paste passwords, government ID numbers, contact details or sensitive personal information.

## Output constraints
- Do not invent employer names, degrees, dates, achievements, metrics or skills.
- Every extracted skill includes supporting evidence and is labelled `explicit` or `demonstrated`.
- Suggestions are not skill verification, an assessment score, a ranking, a qualification or a hiring recommendation.
- Candidate reviews all output and controls whether anything is saved.

## Required configuration
- `OPENAI_API_KEY`
- `OPENAI_MODEL` set to a model available to the API project and compatible with Responses API Structured Outputs.
- Supabase migrations 0001–0005 applied in order.

## Current limitations
- Text must be pasted by the candidate; automatic PDF/DOCX extraction is not implemented.
- No long-term session storage or AI extraction history.
- Rate limiting is a basic per-account guard, not a full anti-abuse system.
- No evaluation benchmark yet; output quality needs candidate and reviewer testing before public use.
