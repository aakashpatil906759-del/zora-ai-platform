# Candidate-controlled introductions v0.1

Verified employers can request an introduction to a candidate only from the general talent directory and only for their own published job. The server re-checks company verification, candidate discovery opt-in and the candidate's latest human-reviewed qualification for the exact role family.

## Candidate decision and contact sharing

A request is initially pending. The candidate sees the verified company, job, employer message and request date in the candidate dashboard. The candidate may:
- Accept the introduction and explicitly share the email address on their Zora profile with that employer.
- Decline; no contact details are exposed.
- Revoke a previously accepted introduction; the employer can no longer retrieve the email through Zora.

Employer APIs return a contact email only for accepted requests and only while candidate discovery remains enabled. Pending, declined and revoked requests never return an email address. The private request tables have no direct authenticated table access; all operations use role-checked security-definer RPCs. Each request/response/revocation is recorded in an append-only event table. Both parties receive private in-app notifications.

A declined request cannot be repeated for 30 days. A pending or accepted request is not duplicated. Re-requests after the cooldown are retained as separate request records.

## Database

Apply `supabase/migrations/0029_candidate_controlled_introductions.sql` after migrations 0001–0028.

## Limits

This sends an in-app request only. It does not send email on the employer's behalf and it does not unlock a resume file. Candidate consent controls contact email visibility; the candidate can also disable profile discovery entirely.
