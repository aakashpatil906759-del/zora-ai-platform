# Zora — Product Requirements Document (MVP v1.1 — AI-first)

## Product summary
Zora is an India-first AI talent intelligence and hiring marketplace for technology startups. It combines candidate-approved profile intelligence, contextual AI interviews, practical skill assessments, reusable role-family qualifications and explainable talent matching. Verified employers discover qualified candidates and manage full-time and contract hiring. The product prioritizes trust, transparency and candidate benefit.

## Initial market and scope
- Geography: India.
- Initial role families: Python Backend Developer and Full Stack Developer.
- Hiring types: full-time and contract.
- User roles: candidate, employer, administrator.
- Candidate registration and standard assessments: free.
- Primary revenue: employer-side placement fees and later employer subscriptions.

## Core product rule: pass before discovery
A candidate is searchable only when all conditions are true:
1. The candidate passed the current approved assessment for the requested role family.
2. The qualification is valid and not suspended or expired.
3. The candidate has opted into employer discovery and the relevant data sharing.
4. The employer is verified and authorized to view the profile.

A Python Backend qualification does not imply qualification for unrelated job families. Candidates may create profiles and browse opportunities before passing. A candidate-initiated application may be introduced as a separately disclosed flow; it must not create general search visibility.

## Personas
### Candidate
Wants free access, fair and role-relevant assessments, understandable feedback, transparent status, privacy controls, reassessment and an appeal process.

### Employer
A startup founder or recruiter who needs a relevant shortlist, practical assessment evidence, lower screening effort, salary/availability context and a clear hiring workflow.

### Administrator / reviewer
A trusted operator who verifies companies, reviews assessments, handles appeals, moderates jobs and audits important actions.

## AI-first product model
- Profile intelligence extracts skills, experience, projects and portfolio facts from candidate-approved sources; the candidate can review and correct extraction.
- Role intelligence maps employer job descriptions to approved role families and competency blueprints.
- AI interviews ask role-aware questions and adaptive follow-ups using candidate-approved context.
- Practical work samples and code execution produce deterministic evidence; LLMs may summarize evidence but do not replace objective checks.
- Evaluation produces competency-level evidence, uncertainty markers and reviewer notes.
- Skill Passport reuses valid assessment evidence across related roles in the same competency family.
- Matching explains role fit and required skills; the search gate is enforced server-side.

## MVP functional requirements
1. Email authentication and role-based accounts.
2. Candidate profiles, skills, experience, resume and portfolio.
3. Employer profiles and manual company verification.
4. Job creation for full-time and contract roles.
5. Application and shortlist workflows.
6. Versioned assessment blueprints mapped to competencies and reusable role-family skill clusters.
7. Practical tasks, safe isolated code execution and rubric-based evaluation.
8. Contextual AI interview, human review, score explanation, appeals and reassessment policy.
9. A role-specific qualification / Skill Passport record.
10. Server-enforced employer search gate using qualification + validity + consent + employer verification.
11. Audit events for role changes, company verification, results, appeals and access to private data.

## AI lab expert marketplace (strategic product track)
Zora will support both traditional hiring and AI-lab expert work. AI labs can source specialists for model-response evaluation, rubric-based data annotation, benchmark creation, domain-expert review, red-teaming and AI/ML engineering. This track uses project briefs, role-specific assessments, practical work samples, reviewer calibration, deliverable QA and candidate-controlled evidence sharing. It is not a generic gig board. Payments, escrow, contracts, IP assignment, tax handling and dispute operations remain out of scope until separately designed and implemented. See `docs/AI_LAB_EXPERT_TRACK.md` for the detailed product and assessment design.

## MVP non-goals
- Payroll, escrow or contract-payment administration.
- Automated employment contracts.
- AI-only hiring or rejection decisions.
- All-industry recruitment.
- Proprietary proctoring based on facial emotion, accent or eye contact.
- Enterprise ATS integrations before pilot validation.

## AI interview principles
- The candidate must be told when an AI interviewer is used.
- Recording and transcription consent must be explicit and separate where required.
- Questions should be grounded in the role and candidate-approved profile facts.
- Candidate responses should be evaluated against a published competency rubric, not accent, pitch, facial expression, eye contact or inferred emotion.
- A text-based or accessible alternative must be available.
- AI-generated summaries must link to transcript or work-sample evidence and show uncertainty.
- Model, prompt, role brief and rubric versions must be recorded for auditability.

## Assessment principles
- Assess real job competencies, not trick questions or prestige proxies.
- Publish instructions, timing, allowed tools and evaluation criteria.
- Maintain assessment version history.
- Show competency-level evidence and reviewer status.
- Distinguish automated checks from human-reviewed judgments.
- Allow a reasonable accommodation and appeal route.
- Calibrate difficulty and pass thresholds with qualified reviewers and pilot evidence; do not select a pass rate as a target.
- Never infer work performance solely from a test score.

## Trust and privacy requirements
- Clear consent for profile visibility and employer sharing.
- Candidate controls over discoverability.
- Private resume and assessment storage.
- Access minimization and retention/deletion process.
- Server-side authorization and PostgreSQL RLS.
- Auditable administrative actions.
- Clear disclosure of AI assistance and external service providers.
- No candidate charges for ordinary registration or assessments.

## MVP success measures
- Assessment completion and appeal rates.
- Agreement between independent reviewers.
- Employer interview rate from qualified shortlist.
- Interview-to-offer conversion.
- Candidate satisfaction and perceived fairness.
- Employer repeat usage.
- 30/90-day hiring outcome feedback, collected with appropriate consent.

## Launch strategy
Run a controlled pilot with a small number of tech startups and candidates in two role families. Manually review early assessment results, collect employer feedback and validate whether assessment evidence predicts interview and role-relevant outcomes before expanding or automating further.


## Technical Assessment Engine v0.1
- Initial Python Backend screen consists of 12 role-relevant scenario questions with a 30-minute server-side expiry.
- Question answer keys remain private in PostgreSQL and are not returned to the candidate before submission.
- Objective scores are calculated by a database function, never accepted from the browser.
- Every submitted attempt is marked pending_review. A human reviewer must decide role qualification; no automatic pass/fail or employer-search visibility is granted.
- A candidate may resume an active attempt, but cannot start another attempt while a review is pending or after qualification.
- The current screen is an initial technical judgement filter, not a full practical coding assessment. A sandboxed code-execution stage and reviewer calibration are required before production use.


## Employer verification v0.1
- Employer accounts can submit legal company name, business email, website, industry, company size, optional GSTIN and one official supporting document.
- Supporting documents are stored in a private Supabase Storage bucket with employer-folder upload/read access; administrators can read evidence for review.
- Submission and review use authenticated database functions. Only employer accounts can submit and only explicitly provisioned administrators can approve or reject.
- Every admin decision requires written notes and is appended to `company_verification_audit`.
- This milestone does not enable job posting or candidate search. Search must still enforce verified employer + role qualification + current validity + candidate consent.


## Product direction update — AI lab expert workforce
- The product roadmap now treats AI-lab expert work as a strategic first-class track alongside full-time and contract hiring.
- Initial expert role family: AI Training and Evaluation Specialist.
- Planned adjacent tracks: Domain Expert, AI Data and Benchmark Specialist, and AI Research / ML Engineer.
- A baseline screen alone is insufficient. Each expert track must include a practical work sample, published rubric, evidence-backed feedback and human review where needed.
- Lab project applications must remain distinct from general employer discoverability; candidates apply or opt into sharing relevant evidence.
- The detailed design is in `docs/AI_LAB_EXPERT_TRACK.md`.


## AI Training & Evaluation Specialist assessment v1
- Candidate screen: three short, difficult practical tasks completed within a 20-minute server-enforced window.
- Tasks test blind model comparison and rubric discipline, factuality/safety auditing, and adversarial evaluation design.
- Candidate responses are submitted as work samples and reviewed by a human; no AI-only pass/fail decision is made.
- Reviewers score three competencies from 1–5: model judgment, factuality and safety reasoning, and evaluation design.
- Qualification is permitted only when a human reviewer assigns at least 4/5 in every competency and records evidence-based notes. A score threshold is a guardrail, not an automatic qualification decision.
- The scorecard and reviewer identity/time are stored with the assessment record. The track is a pilot and must be calibrated with qualified reviewers before production use.
