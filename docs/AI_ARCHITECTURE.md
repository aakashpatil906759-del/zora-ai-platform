# Zora — AI-first product and architecture plan

## 1. Product model to learn from Mercor

Mercor publicly describes a candidate workflow built around a professional profile, AI assessment/interview, and matched opportunities. Its current experts site describes profile creation, AI assessments and opportunities. Mercor's March 2026 engineering article describes an AI interviewer called Monty and explains several engineering choices.

Mercor's current public experts workflow also includes project-based AI training and evaluation work: experts can review model outputs, create examples and evaluate quality for AI companies. Zora's first market wedge remains Indian startup hiring for tech talent. A future, separate expert-project track could connect Indian specialists to paid AI evaluation, data creation and model-testing projects; it should only launch after project QA, worker classification, contracts, payout and dispute operations are designed.

The transferable product principles are:
- Parse resume, portfolio and work history into a structured, candidate-reviewable profile.
- Conduct contextual interviews that are tailored to the candidate's background and role.
- Ask adaptive follow-up questions rather than a fixed generic script.
- Cluster role listings by underlying competencies so candidates do not repeatedly complete similar assessments.
- Reuse a valid assessment within related role families, subject to expiry, version and candidate consent.
- Match candidates to roles proactively when their verified skills fit.
- Give candidates control over profile visibility and data sharing.

Zora will adapt this to Indian technology startups, with full-time and contract roles, candidate-free participation and a strong emphasis on practical technical evidence.

## 2. Mercor's publicly disclosed technology

Important distinction: a public engineering job listing names technologies the team may work with; it does not prove every Mercor product is built on every technology listed. Mercor's own engineering article is stronger evidence for the specific AI-interview architecture it describes.

### Engineering role listing
The public Mercor Software Engineer, Agents listing names:
- Backend: Python, FastAPI, Django, Pydantic
- Frontend: Next.js, React, TypeScript, Tailwind
- Data: PostgreSQL, MySQL, Snowflake, DuckDB, Redis
- Orchestration / infrastructure: Kubernetes, Temporal, Modal
- Agents / LLM: LangGraph, LangChain, FastMCP, Harbor, NemoGym
- Observability: Datadog, PostHog, LangSmith

Reference: https://jobs.ashbyhq.com/mercor/f6035e89-f820-482c-9500-efb70226b134/

### Mercor's March 2026 AI interviewer engineering article
The article describes:
- Isolated per-interview containers on Modal.
- Warm pools and Redis to coordinate ready interview rooms.
- Daily for audio sessions, media routing and cloud recordings to S3.
- Pipecat as the streaming voice pipeline / WebRTC layer.
- Speech recognition, LLM and text-to-speech providers combining commercial APIs and open-source models, with failover.
- Smart-turn-v3 for end-of-turn detection.
- Personalized interview prompts based on pre-processed candidate resumes and interview context.
- Assessment clusters based on the competencies jobs actually test, reducing repeated interviews for similar roles.

Reference: https://www.mercor.com/blog/monty-engineering-deep-dive/

## 3. Recommended Zora stack

We should reuse familiar, well-supported technologies where they fit, but not copy the entire large-scale Mercor stack on day one.

### Build now
- Web app: Next.js App Router, React and TypeScript (already in Sprint 1).
- Styling: keep the current CSS design system; Tailwind can be introduced later if needed.
- Database: Supabase PostgreSQL.
- Authentication: Supabase Auth with `@supabase/ssr`.
- File storage: private Supabase Storage buckets for resumes and user-approved artifacts.
- Backend: keep simple authenticated server routes in Next.js until there is a real reason to split AI workloads.

### Add for AI / assessment services
- Python + FastAPI + Pydantic for a dedicated AI and assessment API when those workflows are implemented.
- Provider-neutral LLM adapter. Store model/provider/config versions for reproducibility.
- Structured JSON outputs and schema validation for interview plans, evaluation summaries and matching explanations.
- Deterministic assessment code for test execution and hard pass criteria; LLM output alone must not determine pass/fail.
- An isolated code runner from a vetted provider. Never execute untrusted candidate code inside the main web app or ordinary API process.

### Add for real-time voice interviews
- Pipecat as a candidate for the streaming voice-agent framework.
- Daily (used in Mercor's disclosed article) or a separately evaluated WebRTC provider for the media layer.
- STT, LLM and TTS adapters so we can test cost, latency, language coverage, accuracy and data retention independently.
- For India, test English and Hindi first; expand to other Indian languages only after native-speaker evaluation and fairness checks.
- Offer text-based or accessible alternatives. Do not use accent, pitch, fluency style, facial expression, emotion or eye contact as proxies for competence.

### Add only when usage justifies it
- Redis: interview session state, queues, short-lived cache and rate limits.
- LangGraph: only when interview flows require branching, durable state or tool orchestration beyond a deterministic state machine.
- Temporal: long-running hiring and review workflows that need durable retries and recovery.
- Modal or equivalent isolated compute: per-session containers if voice or code workloads justify them.
- S3-compatible storage: if media/artifact volume or retention controls outgrow the initial private storage setup.
- PostHog and LangSmith / equivalent: product analytics and LLM trace observability after consent and retention policy are defined.
- Kubernetes: not for the solo-founder MVP.

## 4. AI module boundaries

### A. Resume / profile intelligence
Input: candidate-approved resume, portfolio URLs and self-declared profile fields.
Output: structured experience, skills, projects and evidence references.
Controls: candidate previews and edits extracted facts; show source snippets; never infer protected traits.

### B. Role and competency intelligence
Input: employer job description, role family, seniority and requirements.
Output: role brief, competencies, skill clusters, assessment blueprint suggestion and required thresholds.
Controls: employer must review and approve the brief; rubric versions are immutable after an assessment begins.

### C. AI interviewer
Input: approved candidate profile, role family, competency rubric and interview stage.
Output: structured question plan, follow-up prompts, transcript and evidence map.
Controls: disclose AI use; obtain recording/transcription consent separately; support text alternative; keep questions job-related; allow candidate report correction and review.

### D. Practical assessment / code evaluation
Input: versioned tasks, test cases, allowed tools and environment limits.
Output: deterministic test results, execution logs and task evidence.
Controls: isolated execution, resource/network limits, immutable submissions and accessible instructions.

### E. Evaluation and human review
Input: deterministic results, interview transcript, work-sample evidence and rubric.
Output: competency-level draft evaluation, cited evidence and uncertainty markers.
Controls: LLM is an assistant, not the authority. Human reviewer resolves disputed/low-confidence results. Candidates can appeal.

### F. Skill Passport and qualification
Input: approved evaluation, assessment version, role family and expiry policy.
Output: a signed/versioned eligibility record for a specific skill family.
Controls: candidates cannot edit status or score; only trusted server workflows can issue, revoke or expire qualifications.

### G. Matching
Input: role requirements, qualified candidates, skills evidence, experience, availability, location/work mode, salary/rate and consent.
Output: ranked candidates plus explanation of matching factors and missing requirements.
Controls: server-side qualification gate; no search for unqualified profiles; no protected-attribute ranking; recruiter/hiring manager makes final choice.

## 5. Assessment cluster model

Do not create one completely separate interview for every job title. Create role families and competency clusters.

Initial example:
- Backend engineering cluster: Python / Node / Java backend skills, API design, databases, testing, debugging and systems reasoning.
- Full-stack cluster: frontend engineering, backend/API, state management, database integration, testing and deployment fundamentals.

Each job maps to required competencies within a cluster. A candidate's existing evidence can be reused when it covers the requirement at the right level and the assessment version is still valid. A new task or focused follow-up is required when the job needs additional competencies.

This is inspired by Mercor's public description of grouping roles by underlying skills; our rubric, task content, weights and thresholds must be independently created and validated.

## 6. Candidate eligibility state machine

`not_started -> in_progress -> submitted -> pending_review -> passed | failed`

Appeal: `failed -> appealed -> upheld | reassessed | revised`

Search eligibility requires all of:
1. current/valid qualification for the requested role family;
2. candidate discovery consent enabled;
3. account and profile not suspended;
4. verified employer with authorization;
5. field-level permissions for private details.

A passing candidate is not automatically public. Consent is a separate decision.

## 7. India-first design requirements

- India-based employer identity and contact verification.
- INR annual CTC and hourly / monthly contract-rate display with units.
- Remote, hybrid, onsite and location preferences.
- English and Hindi interview experience evaluated before expanding languages.
- Candidate time zone and Indian scheduling defaults.
- Clear disclosure of AI interview, transcription, recordings, external AI providers and retention.
- DPDP Act / Rules legal review before launch and before any new sensitive data flow.
- Candidate-friendly experience on lower-bandwidth connections and mobile devices.

## 8. Future opportunity track — AI expert projects

After the startup hiring marketplace is validated, consider a second marketplace track for AI labs, AI product companies and research teams. Potential work categories include model response evaluation, benchmark creation, domain-specific data annotation, code review and agent-environment testing. This is closer to Mercor's current expert-project offering than standard permanent recruitment.

This track needs its own product design: project scoping, task qualification, expert onboarding, reviewer QA, client acceptance criteria, work logs, contracts, tax/payment operations, IP/confidentiality and worker dispute handling. It is not part of the first MVP and should not be mixed into ordinary job applications without clear labeling.

## 9. Build sequence

1. Complete candidate and employer profiles.
2. Implement employer verification and job creation.
3. Build role-family / competency blueprint admin tools.
4. Implement practical assessment and isolated code execution.
5. Add structured text AI interviewer prototype. (Implemented as candidate-only Practice v0.1; not a qualifying assessment.)
6. Add voice interview only after cost / latency / consent tests.
7. Implement human review, appeals and Skill Passport.
8. Enforce search eligibility server-side and in database policy.
9. Add explainable talent matching and hiring pipeline.
10. Pilot with a small candidate group and real Indian startups before widening the role catalogue.

## 10. Trust guardrails

- Do not score accent, voice pitch, facial expressions, eye contact or inferred emotion.
- Do not automatically reject a candidate solely from an LLM-generated score.
- Do not claim AI scores predict job performance until a prospective validation study supports that claim.
- Do not use candidate interviews to train third-party or internal models without explicit, separate consent.
- Minimize recordings; provide transcript-only or text alternatives where feasible.
- Version model, prompt, rubric and assessment so disputed outcomes can be reconstructed.
- Keep audit trail of human review and changes.
- Provide correction, appeal, deletion and access processes.
