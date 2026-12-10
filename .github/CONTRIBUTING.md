# Contributing to Zora

## Development setup

1. Use Node.js 22 (or Node.js >=20.9 as declared in `package.json`).
2. Copy `.env.example` to `.env.local` and add your own Supabase and OpenAI credentials.
3. Apply the Supabase SQL migrations in ascending order.
4. Install dependencies with `npm install`.
5. Run `npm run dev`.

## Before opening a pull request

Run:

```bash
npm run typecheck
npm run lint
npm run build
```

Never commit `.env.local`, API keys, Supabase service-role/secret keys, candidate resumes, assessment submissions, or other personal data.

## Product safety

- Candidate profile suggestions are not verified skills.
- AI practice interviews are not official qualification assessments.
- AI must not independently make final hiring decisions.
- Candidates must be able to understand and challenge material assessment outcomes.
