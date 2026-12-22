import test from "node:test";
import assert from "node:assert/strict";
import { mayEmailNotification, notificationCategory, retryDelayMs, parseDeliveryOptions, requiresDeliveryReview, canRetryDelivery } from "../lib/notification-delivery.ts";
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

test("actual introduction events use the introductions preference", () => {
  const metadata = { zora_email_preferences: { introductions: true }, zora_email_preferences_updated_at: "2026-01-01T00:00:00Z" };
  for (const event of ["intro_requested", "intro_accepted", "intro_declined", "intro_revoked"]) {
    assert.equal(notificationCategory(event), "introductions");
    assert.equal(mayEmailNotification(event, "2026-01-02T00:00:00Z", metadata), true);
  }
});

test("delivery defaults to dry run and rejects ambiguous options", () => {
  assert.deepEqual(parseDeliveryOptions([]), { send: false, since: null });
  assert.deepEqual(parseDeliveryOptions(["--send", "--since", "2026-01-01T00:00:00Z"]), { send: true, since: "2026-01-01T00:00:00Z" });
  for (const args of [["--since"], ["--since", "--send"], ["--send", "--send"], ["--unknown"], ["--since", "yesterday"]]) {
    assert.throws(() => parseDeliveryOptions(args));
  }
});

test("uncertain or changed deliveries require review and permanent errors do not retry", () => {
  const claim = { previousHash: "same", currentHash: "same", firstAt: 0, now: 1000, attempts: 2 };
  assert.equal(requiresDeliveryReview(claim), false);
  assert.equal(requiresDeliveryReview({ ...claim, currentHash: "changed" }), true);
  assert.equal(requiresDeliveryReview({ ...claim, now: 21 * 3600000 }), true);
  assert.equal(requiresDeliveryReview({ ...claim, attempts: 9 }), true);
  for (const status of [null, 408, 429, 503]) assert.equal(canRetryDelivery(status), true);
  for (const status of [400, 401, 409, 422]) assert.equal(canRetryDelivery(status), false);
});
