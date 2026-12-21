import test from "node:test";
import assert from "node:assert/strict";
import { mayEmailNotification, notificationCategory, retryDelayMs } from "../lib/notification-delivery.ts";
import { parseReviewHistoryFilters } from "../lib/review-history-filters.ts";
import { interviewProviderError } from "../lib/job-interview-v2.ts";

test("email delivery requires a current category opt-in before the event", () => {
  const metadata = { zora_email_preferences: { interviews: true }, zora_email_preferences_updated_at: "2026-01-01T00:00:00Z" };
  assert.equal(notificationCategory("ai_interview_invited"), "interviews");
  assert.equal(notificationCategory("candidate_contact_request"), "introductions");
  assert.equal(mayEmailNotification("interview_scheduled", "2026-01-02T00:00:00Z", metadata), true);
  assert.equal(mayEmailNotification("application_stage_changed", "2026-01-02T00:00:00Z", metadata), false);
  assert.equal(mayEmailNotification("interview_scheduled", "2025-12-31T00:00:00Z", metadata), false);
  assert.equal(mayEmailNotification("interview_scheduled", "2026-01-02T00:00:00Z", {}), false);
});

test("retry delay grows and is capped", () => {
  assert.equal(retryDelayMs(1), 30000);
  assert.equal(retryDelayMs(2), 60000);
  assert.equal(retryDelayMs(20), 3600000);
});

test("review filters normalize invalid dates and page numbers", () => {
  assert.deepEqual(parseReviewHistoryFilters({ q: "  reviewer  ", kind: "company", from: "2026-02-31", page: "999" }),
    { query: "reviewer", kind: "company", from: "", page: 100 });
  assert.equal(parseReviewHistoryFilters({ from: "2026-02-28", page: "2" }).from, "2026-02-28");
});

test("interview provider distinguishes exhausted credits from a rate limit", () => {
  assert.equal(interviewProviderError(429, { error: { code: "credit_balance_exhausted", type: "insufficient_quota" } }).category, "quota");
  assert.equal(interviewProviderError(429, { error: { code: "rate_limit_exceeded" } }).category, "rate_limit");
});
