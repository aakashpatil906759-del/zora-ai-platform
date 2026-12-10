# Competitor-inspired module map — Zora

This document captures publicly visible product patterns, not proprietary implementations. We can independently build comparable capabilities and integrate licensed APIs where permitted. We must not copy source code, private datasets, question banks, protected scoring methods, visual assets or confidential workflows.

| Reference product | Publicly visible capability / pattern | Zora module | Our initial implementation |
|---|---|---|---|
| Mercor | Resume/context-aware AI interviews, reusable assessment clusters, talent networks and opportunity matching | Profile Intelligence, AI Interviewer, Skill Passport, Opportunity Matching | Resume extraction with candidate correction; contextual interview plans; role-family skill clusters; candidate-controlled matching |
| HackerEarth | Coding assessments, coding environments, evaluation analytics and integrations | Technical Assessment Engine | Own assessment workflow and rubric; licensed isolated execution provider; test results and submission evidence |
| Mercer Mettl | Competency blueprints, question types, coding simulators, proctoring options and APIs | Assessment Blueprint & Evaluation | Versioned competency models, reviewer rubric, score report, appeals and provider adapter |
| Cutshort | India tech talent discovery, AI-assisted relevance, candidate privacy controls and public API/MCP | Employer Talent Workspace | Search only qualified and discoverable talent; explainable fit factors; mutual-engagement controls |
| Instahyre | Candidate discovery, filters, matching and recruiter pipeline | Talent Search & Hiring Pipeline | Role/skill filters, saved candidates, shortlist and interview status |

## Product requirements inspired by these patterns

1. **Apply once to a skill family:** a candidate should not repeat substantially identical assessments for closely related roles. Reuse must be competency-based and must not imply qualification for unrelated roles.
2. **Context-aware interview:** use candidate-approved profile facts, target role and competency rubric to generate follow-up questions. The candidate can correct resume extraction before the interview starts.
3. **Work-sample evidence:** code tests, debugging tasks and structured work samples are more meaningful than trivia alone.
4. **Evidence-led scorecard:** show competency-level evidence, AI-generated summaries, test outcomes, reviewer status and assessment version.
5. **Explainable search:** tell employers why a candidate is relevant; do not expose private details before permission.
6. **Human accountability:** AI is decision support. Human reviewers own appeals and uncertain assessment outcomes; employers own hiring decisions.

## External integration policy
- Mettl publicly documents REST APIs for assessment links, candidate registration, result sharing and callbacks; API credentials require an account relationship. Confirm commercial terms, data-processing terms and supported test types with the vendor before using.
- HackerEarth integration and API access must be verified with its current documentation and commercial team before implementation.
- Start with an execution-provider adapter so the application is not coupled to one vendor.
- Do not assume any competitor API or question content is free, sublicenseable or suitable for our candidate-data policy.

## Primary public references
- Mercor product and expert workflow: https://www.mercor.com/experts/
- Mercor AI interviewer engineering deep dive: https://www.mercor.com/blog/monty-engineering-deep-dive/
- Mercor Trust Center: https://trust.mercor.com/faq
- HackerEarth: https://www.hackerearth.com/
- Mercer Mettl API FAQs: https://support.mettl.com/portal/en/kb/articles/api-frequently-asked-questions
- Mercer Mettl technical tests: https://mettl.com/technical-tests/
- Cutshort FAQ and public API information: https://cutshort.io/faq
- Instahyre: https://www.instahyre.com/

Public product material changes. Re-check vendor documentation and commercial availability before integrating.
