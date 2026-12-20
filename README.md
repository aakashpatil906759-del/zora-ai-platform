# Zora — AI talent intelligence for India

Zora is an AI-first talent intelligence and hiring platform for the Indian technology market. The first release focuses on secure candidate/employer onboarding, candidate profiles, private resume storage, AI-assisted profile suggestions, and AI interview practice. AI suggestions are not verified skills; practice interviews are not hiring qualification decisions.

## Restore the application source

The source archive is stored as small Base64 transport parts in `.zora-upload/parts`. Restore it after cloning:

**Windows PowerShell**
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\restore-source.ps1
```

**macOS / Linux**
```bash
bash scripts/restore-source.sh
```

The script reconstructs and extracts the application files into the repository root.

## Run locally

1. Install Node.js 24 or newer.
2. Copy `.env.example` to `.env.local`.
3. Add your own Supabase project URL and publishable key. Add an OpenAI API key only if you want to use the AI features.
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

The [Full Stack practice workspace](docs/FULL_STACK_PRACTICE_V1.md) provides timed work samples and self-review. It does not create a qualification or submit work for administrator review.

GitHub Actions runs these checks after restoring the source archive.

## Security

- Never commit `.env.local`, API keys, Supabase secret/service-role keys, candidate resumes, or assessment submissions.
- Candidate resumes must remain private.
- Candidate-controlled profile suggestions are not verified credentials.
- AI practice interviews do not set qualification status.
- AI must not independently make final hiring decisions.
- Candidates need understandable assessment outcomes and a fair appeal route.

See `docs/PRD.md`, `docs/ARCHITECTURE.md`, `docs/AI_ARCHITECTURE.md`, and `docs/FRONTEND_WORKSPACE_UPGRADE.md`.
