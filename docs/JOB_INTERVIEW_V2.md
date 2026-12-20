# Job interview and notification update

## Interview flow

Employers configure each job's interview length (three to six answers), standard or advanced difficulty, and one or more focus areas. The interviewer cycles through the selected technical, behavioural and problem-solving areas using the job description and requirements. It can follow up on earlier answers. Settings are captured at the start of the interview, so later job edits do not change an active session. Older sessions continue with the six-turn default.

Completed reports include a qualitative summary, strengths, areas to explore, next steps, observations referencing numbered answers and areas not demonstrated. Reviewers should check the transcript. AI does not assign scores or make hiring decisions. The separate employer scorecard remains human-authored.

Applicant lists can be filtered by stage and profile keywords. Qualification cards distinguish written evidence from objective results. Talent cards explain the exact role qualification and any explicit profile skill or location overlap, without ranking candidates.

The OpenAI Responses API requires server-side `OPENAI_API_KEY` and `OPENAI_MODEL`. Job details and interview answers are sent to the configured provider with `store: false`. Candidate consent is collected before starting. Browser dictation and speech synthesis remain optional and may use browser speech services. Zora does not record audio or provide live video or realtime voice conversation.

## Notifications

In-app notifications can be marked read or unread. The notification menu stores email category preferences in the signed-in user's account metadata. In-app events remain available regardless of email preferences.

`lib/notification-email.ts` provides an optional Resend adapter using `RESEND_API_KEY` and `ZORA_NOTIFICATION_FROM` on the server. There is no delivery worker or automatic email sending yet. Before enabling delivery, implement a durable queue with retries, idempotency and preference checks, configure a verified sender, and review provider data handling and consent. No email was sent during development.

## Migration and validation

Apply missing migrations in ascending order. If 0001–0030 are already applied, manually run `supabase/migrations/0031_job_interview_settings.sql` once. This adds a defaulted job setting. No migration was run against a live project during development.

Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Unit tests cover settings, turn completion, evidence references, preferences, applicant filters and explicit match explanations. Live Supabase, OpenAI, email delivery and authenticated browser flows require separate validation.
