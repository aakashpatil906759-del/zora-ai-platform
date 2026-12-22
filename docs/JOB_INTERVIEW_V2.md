# Job interview and notification update

## Interview flow

Employers configure each job's interview length (three to six answers), standard or advanced difficulty, and one or more focus areas. The interviewer cycles through the selected technical, behavioural and problem-solving areas using the job description and requirements. It can follow up on earlier answers. Settings are captured at the start of the interview, so later job edits do not change an active session. Older sessions continue with the six-turn default.

Completed reports include a qualitative summary, strengths, areas to explore, next steps, observations referencing numbered answers and areas not demonstrated. Reviewers should check the transcript. AI does not assign scores or make hiring decisions. The separate employer scorecard remains human-authored.

Applicant lists can be filtered by stage and profile keywords. Qualification cards distinguish written evidence from objective results. Talent cards explain the exact role qualification and any explicit profile skill or location overlap, without ranking candidates.

The OpenAI Responses API requires server-side `OPENAI_API_KEY` and `OPENAI_MODEL`. Job details and interview answers are sent to the configured provider with `store: false`. Candidate consent is collected before starting. Browser dictation and speech synthesis remain optional and may use browser speech services. Zora does not record audio or provide live video or realtime voice conversation.

## Notifications

In-app notifications can be marked read or unread. The notification menu stores email category preferences in the signed-in user's account metadata. In-app events remain available regardless of email preferences.

`lib/notification-email.ts` provides the Resend adapter. The scheduled worker reads in-app events, checks the recipient's current category preference, and sends a generic workspace link. It keeps a persistent SQLite delivery ledger with retries and a bounded idempotency window. Resend retains idempotency keys for 24 hours, so the worker stops automatic retries after 20 hours and flags uncertain deliveries for review. [Resend documentation](https://resend.com/changelog/idempotency-keys)

Set `ZORA_DATABASE_URL` to an operator-managed PostgreSQL connection, `ZORA_DELIVERY_LEDGER` to a persistent SQLite file outside the repository, `RESEND_API_KEY`, `ZORA_NOTIFICATION_FROM` to a verified sender, and `NEXT_PUBLIC_SITE_URL` to the deployed site. Keep the database URL and provider key server-side. The same database connection enables the admin review-history page. The worker needs access to notification and account records, and the history page needs access to the review records.

Run `npm run notifications:deliver` for a read-only dry run. To enable delivery, schedule `npm run notifications:deliver -- --send` on one worker with a persistent ledger. The first send run starts at the current time. An explicit `--since <ISO timestamp>` initializes a new ledger from that point. A recipient must opt in after this feature is deployed. Saving preferences again starts eligibility from that save time. Review ledger entries in `review` state manually before any resend. No email was sent during development.

The review-history page combines assessment and company audit records with the latest saved AI evaluation review per attempt. It supports search, type and date filters, and pagination. AI evaluation records do not provide a complete decision history.

## Migration and validation

Apply missing migrations in ascending order. If 0001–0030 are already applied, manually run `supabase/migrations/0031_job_interview_settings.sql` once. This adds a defaulted job setting. Until 0031 is applied, interviews use the six-turn default and the settings editor is unavailable. No migration was run against a live project during development.

Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run build`. Unit tests cover settings, turn completion, evidence references, preferences, applicant filters and explicit match explanations. Live Supabase, OpenAI, email delivery and authenticated browser flows require separate validation.

## Integration findings

The configured Supabase project returned a missing-column error for `interview_settings` and did not have `user_notifications` in its schema cache. The candidate dashboard and assessment catalog opened in a signed-in browser. The interview workspace returned a database permission error, so its live flow could not be verified. No database changes were made.

A real synthetic OpenAI interview request returned HTTP 429 with `credit_balance_exhausted` and `insufficient_quota`. A successful interview or report could not be verified. Email delivery and the review-history database connection were not exercised against live services.
