# Zora — initial architecture

## Architecture choice
A modular monolith. One Next.js application, Supabase Auth and PostgreSQL. Keep modules logically separate in the codebase; do not introduce microservices until scale or independent deployment requirements justify them.

## AI-first product architecture
The first release keeps the web application as a modular monolith. AI capabilities are introduced behind server-side provider adapters so the product is not tied to one model vendor. A separate Python/FastAPI service can be added for assessment and interview orchestration when the first AI workflow is implemented.

Planned AI service boundaries: resume/profile extraction, role/competency mapping, text interview orchestration, evidence summarization, and explainable matching. Live voice, isolated code execution and distributed orchestration are later integrations—not part of this starter's working functionality.

## Request flow
1. Browser authenticates with Supabase Auth.
2. `@supabase/ssr` stores the session in cookies.
3. Root `proxy.ts` refreshes the session using `auth.getClaims()` and forwards refreshed cookies.
4. Server pages call `auth.getUser()` to validate the current user.
5. Server reads that user's `profiles` row.
6. `requireRole()` enforces dashboard role access.
7. PostgreSQL RLS independently restricts row access.

## Role trust model
- Candidate and employer are the only public signup roles.
- The database auth trigger allow-lists those roles.
- Admin is manually provisioned by a trusted project owner.
- Do not rely on client-side hiding for authorization.

## Search eligibility model (future sprint)
Employer talent search must be server-side and return only candidates who:
- have passed the current assessment for the requested role family;
- have an unexpired or otherwise valid qualification;
- enabled employer discovery / shared the relevant consent;
- are not suspended or otherwise restricted;
- are viewed by an employer whose account is verified.

The frontend must not be the security boundary for this rule.

## Future module boundaries
- identity: account lifecycle and profile roles
- candidate-profile: candidate details and portfolio
- employer: company profile and verification
- jobs: jobs and applications
- assessments: blueprints, attempts, submissions and rubrics
- code-execution: provider adapter for isolated code execution
- ai-interviews: interview sessions and transcripts
- evaluation: scoring, human review and appeals
- skill-passport: versioned qualifications and evidence summaries
- talent-search: eligibility-filtered discovery
- matching: role fit and explanation
- hiring-pipeline: shortlist, interviews and offers
- integrations: external assessment and ATS providers
