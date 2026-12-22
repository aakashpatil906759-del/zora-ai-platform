# Interview rescheduling and audit history v0.1

Employers can reschedule an existing interview for their own applications. This reuses the existing interview row rather than trying to create a duplicate for the same application.

When an employer changes the date/time, duration, timezone or meeting link, Zora resets the invitation to pending, clears the candidate's prior response and notifies the candidate. The candidate must accept or decline the new proposal. The employer must be verified and choose a time at least five minutes in the future.

The `job_interview_events` table stores append-only scheduling, rescheduling, acceptance, decline and cancellation events. Direct access is revoked; a security-definer trigger records the actor and time changes.

Apply `supabase/migrations/0030_interview_rescheduling_audit.sql` after migrations 0001–0029.
