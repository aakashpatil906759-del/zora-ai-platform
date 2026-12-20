# Application lifecycle and notifications v0.1

Zora now supports candidate withdrawal and reapplication using the existing application record. Candidates may withdraw applications in the applied, shortlisted or interview stages. A withdrawn application can be submitted again only while the job remains published. Reapplication resets the application submission timestamp and consent timestamp and records a new stage event; it does not create a duplicate row.

Withdrawing an application also cancels pending or accepted scheduled interviews and invited or in-progress job-specific AI interviews. The cancellation is visible to the other participant through the notification center.

## In-app notifications

The notification center appears in the workspace top bar for candidates, employers and administrators. It displays the latest 30 notifications, an unread count, individual read state and a mark-all-read action.

Database triggers create in-app notifications for:
- New job applications sent to the employer.
- Candidate withdrawal/reapplication sent to the employer.
- Employer application-stage changes sent to the candidate.
- Scheduled interviews, candidate acceptance/decline and interview cancellations.
- Job-specific AI interview invitations, submissions and cancellations.

Notifications are private to the recipient under row-level security. Authenticated users can only update their own `read_at` timestamp. Notification rows are created only by database triggers; the browser cannot insert or modify their content.

## Limits

This milestone is in-app only. It does not send email, SMS, push notifications or calendar invitations. Interview rescheduling is not included. Notification delivery relies on the user's next workspace load or opening the notification panel; it does not use realtime subscriptions.

## Database

Apply `supabase/migrations/0027_notifications_and_application_lifecycle.sql` after migrations 0001–0026.
