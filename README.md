# Zora — AI talent intelligence for India

Zora is an AI-first talent intelligence and hiring platform for the Indian technology market. The first release focuses on secure candidate/employer onboarding, candidate profiles, private resume storage, AI-assisted profile suggestions, and AI interview practice. AI suggestions are not verified skills; practice interviews are not hiring qualification decisions.

The application source is included in this repository.

## Run locally

1. Install Node.js 24 or newer.
2. Copy `.env.example` to `.env.local`.
3. Add your own Supabase project URL and publishable key. Configure AI using the [Gemini and OpenAI setup guide](docs/AI_PROVIDER_SETUP.md) if you want to use AI features.
4. Apply SQL migrations in `supabase/migrations` in ascending order. If your Supabase project already has earlier migrations applied, run only the missing ones.
5. Install and start:

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Validation commands

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

The [interview and notification update](docs/JOB_INTERVIEW_V2.md) describes the new job settings, migration and email delivery limits.

The [Full Stack practice workspace](docs/FULL_STACK_PRACTICE_V1.md) provides timed work samples and self-review. It does not create a qualification or submit work for administrator review.

GitHub Actions runs these checks on pull requests.

## Security

- Never commit `.env.local`, API keys, Supabase secret/service-role keys, candidate resumes, or assessment submissions.
- Candidate resumes must remain private.
- Candidate-controlled profile suggestions are not verified credentials.
- AI practice interviews do not set qualification status.
- AI must not independently make final hiring decisions.
- Candidates need understandable assessment outcomes and a fair appeal route.

See `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/AI_ARCHITECTURE.md`, and `docs/FRONTEND_WORKSPACE_UPGRADE.md`.
