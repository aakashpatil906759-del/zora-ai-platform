# Instructions for AI coding tools

You are working on Zora, an AI-first talent intelligence and hiring platform for India. Read `README.md`, `docs/PRD.md`, `docs/ARCHITECTURE.md` and `docs/SPRINT_1.md` before changing code.

## Non-negotiable product rules
- Candidates do not pay to register or complete standard assessments.
- Candidate profiles must not appear in employer search until the candidate passes the relevant role-family assessment, the qualification is valid, and the candidate has enabled discovery consent.
- Employers must be verified before they can search or view private candidate data.
- AI can parse profiles, conduct structured interviews, summarize evidence and recommend matches, but cannot independently make final hiring decisions or reject candidates without an accountable review path.
- AI-generated interview questions and assessment rubrics must be versioned, validated and reviewed before use.
- Never score a candidate on accent, facial expression, eye contact, emotion inference or protected characteristics. Offer accessible alternatives and accommodations.
- Candidates need transparent criteria, evidence, feedback and a fair human appeal route.
- Never sell, boost or alter assessment scores for commercial reasons.

## Security rules
- Enforce authorization on the server and in PostgreSQL RLS. Frontend hiding is not authorization.
- Public signup roles are candidate and employer only. Admin is provisioned out-of-band by a trusted owner.
- Never expose a Supabase service-role/secret key to client code or `NEXT_PUBLIC_*` variables.
- Never let users update their own role, employer verification status, assessment score, reviewer decision or eligibility state.
- Keep resumes, assessment artifacts and recordings in private storage with authorization checks.
- Do not execute candidate-submitted code on the Next.js app server. Use an isolated code execution provider.
- Do not add external AI or recruitment providers without documenting data flows, consent, retention and contract requirements.

## Engineering rules
- Keep the initial architecture a modular monolith. Do not introduce microservices without a documented need.
- Build one module at a time and make small reviewable changes.
- Use TypeScript strict mode and validate untrusted input on the server.
- Add database changes as new SQL migrations; do not edit an already-applied migration in a deployed environment.
- Include loading, empty, error and success states.
- Add tests for authentication, role boundaries, RLS and the assessment eligibility gate.
- Update README/docs when setup, behavior or architecture changes.
- Do not claim a feature is complete until it has been tested.
