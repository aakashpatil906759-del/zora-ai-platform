# Zora v1.4 — Candidate profile and AI profile assistant

## Included
- Candidate profile editing with name, city, headline, summary, experience, skills, portfolio, LinkedIn, GitHub, availability and expected salary range.
- Private resume uploads for PDF, DOC and DOCX up to 10 MB, with private Supabase Storage policies scoped to the authenticated candidate's own folder.
- Signed resume preview links that expire after five minutes.
- Candidate-controlled employer discovery preference; it does not bypass role qualification.
- Candidate dashboard profile completion status and a separate profile screen.
- Candidate-only AI Profile Assistant for resume text pasted by the candidate.
- AI profile suggestions include headline, summary, self-reported skills with supporting evidence, project highlights and missing-information prompts.
- AI suggestions are never automatically saved and never count as verified skill evidence.
- Explicit AI data-use acknowledgement, `store: false`, no persistence of resume text or output in the Zora database, and a six-request-per-hour per-account limiter.
- Signup and login moved to server actions with clearer Supabase network/configuration error messages.
- Safe `/api/v1/system/health` diagnostic that reports Supabase variable presence/project host and whether AI settings are configured. It never returns keys and does not test upstream connectivity.

## Supabase migrations
Run these once, in order, in the same Supabase project:
1. `0001_initial.sql`
2. `0002_ai_interview_rate_limit.sql`
3. `0003_candidate_profile_and_resume.sql`
4. `0004_ai_profile_usage_limit.sql`
5. `0005_candidate_profile_summary.sql`

If 0001 and 0002 were already applied successfully, only run the new 0003–0005 files.

## Important limitations
- Automatic PDF/DOC/DOCX text extraction is not included. Candidates upload a private resume separately, then paste resume text into the AI Profile Assistant.
- The AI profile helper is not a hiring assessment, skill verification, ranking or qualification system.
- Candidate search, employer verification, job posting and the official pass-before-discovery gate are still pending.
- Full build and live service tests require installing npm dependencies and the user's Supabase/OpenAI credentials.
