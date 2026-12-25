# AI provider setup

Zora defaults to Google Gemini for job interviews, interview practice, resume review and profile suggestions. The server uses Google's official `@google/genai` SDK. Existing V2/V3 transcripts and human review workflows remain unchanged.

## Local setup

1. Open [Google AI Studio](https://aistudio.google.com/app/apikey), select or create a project, and create a Gemini API key. A Gemini consumer subscription does not establish API quota or billing for that project.
2. Choose a model available to your API project that supports structured JSON output. Check the [model list](https://ai.google.dev/gemini-api/docs/models) and the project's quota and billing settings.
3. Copy `.env.example` to `.env.local`. Set `AI_PROVIDER=gemini`, `GEMINI_API_KEY` to the key and `GEMINI_MODEL` to the model ID. Keep the key in the server environment only. Leave `AI_FALLBACK_PROVIDER=none` unless you intend to send requests to OpenAI on eligible failures.
4. Configure the existing Supabase variables and use the existing migrations in your own non-production environment. Restart `npm run dev` after changing environment values.
5. With a test candidate account and consent, try profile extraction, resume review and an invited job interview. Check the report against the submitted answers. These calls can incur API charges.

For a hosted deployment, set the same variables in the server's environment settings. Never commit `.env.local` or put API keys in `NEXT_PUBLIC_*` variables.

## OpenAI and fallback

Set `AI_PROVIDER=openai` with `OPENAI_API_KEY` and `OPENAI_MODEL` to select OpenAI directly. For Gemini with an optional fallback, set `AI_FALLBACK_PROVIDER=openai` and configure both OpenAI variables. The default is `none`.

Existing OpenAI-only installations should set `AI_PROVIDER=openai` until Gemini is configured. Each provider attempt has a 35-second timeout, so a fallback can extend the request duration.

Fallback is attempted only for quota, rate-limit, timeout, provider and malformed-JSON failures. Configuration and invalid-key errors are returned directly. Each fallback is logged with its failure category and returned as metadata so the workspace can show a notice. A valid JSON response that fails a feature's domain validation is rejected without fallback. A fallback can send the same candidate content to both providers and incur charges from both.

V3 interview turns keep the selected provider for the entire request and never use automatic fallback. For Gemini V3, HTTP 503 is retried at most twice, after 500 ms and 1,000 ms. The 35-second request deadline also bounds the delays. HTTP 429 quota and rate-limit failures are reported separately and are not automatically retried. A failed generation does not save an interview turn. The candidate can retry the retained draft when the provider is available. A lost response after a possible save triggers a saved-progress check before retrying. Migration 0032 is required for the database's atomic progress guard.

## Data handling

The configured provider receives job context and interview turns, or the consented resume text and target role for profile and resume features. The application keeps existing consent and usage limits. Job transcripts and reports continue to be saved in Supabase. Profile and resume suggestions remain editable by the candidate. OpenAI requests use `store: false`. Google data use and retention depend on the API service and project terms. Review [Google's terms](https://ai.google.dev/gemini-api/terms) and [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data) before using real candidate data, especially when fallback is enabled.

Mocked tests do not establish live connectivity or model/schema compatibility. Local synthetic provider checks and their limitations are recorded in [project status](PROJECT_STATUS.md). Verify the authenticated application flow with a non-production project before a pilot. Interview saves require migration `0032_atomic_interview_progress.sql` after the preceding migrations. This setup does not apply migrations.
