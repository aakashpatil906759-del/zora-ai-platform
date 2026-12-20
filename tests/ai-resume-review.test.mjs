import test from "node:test";
import assert from "node:assert/strict";
import { buildResumeReviewRequest, describeResumeProviderError } from "../lib/ai-resume-review-provider.ts";
import { resumeSections } from "../lib/resume-review.ts";

test("classifies provider errors and preserves recognized diagnostics", () => {
  const cases = [
    [401, "invalid_api_key", "authentication_error", "invalid_api_key"],
    [429, "credit_balance_exhausted", "insufficient_quota", "quota_exceeded"],
    [404, "model_not_found", "invalid_request_error", "model_unavailable"],
    [400, "invalid_json_schema", "invalid_request_error", "invalid_request"],
    [429, "rate_limit_exceeded", "rate_limit_error", "rate_limited"],
    [500, "server_error", "server_error", "provider_error"],
  ];
  for (const [status, code, type, category] of cases) {
    const result = describeResumeProviderError(status, { error: { code, type, message: "Provider details" } });
    assert.equal(result.status, status);
    assert.equal(result.code, code);
    assert.equal(result.type, type);
    assert.equal(result.category, category);
  }
});

test("does not return unrecognized provider text", () => {
  const result = describeResumeProviderError(500, { error: { code: "private-value", type: "private-value", message: "private-value" } });
  assert.equal(result.code, "unknown");
  assert.equal(result.type, "unknown");
  assert.ok(!JSON.stringify(result).includes("private-value"));
  assert.equal(describeResumeProviderError(502, null).category, "provider_error");
});

test("builds a strict Responses schema with all object properties required", () => {
  const request = buildResumeReviewRequest("example-model", "Example resume", "Developer", resumeSections);
  assert.equal(request.store, false);
  assert.equal(request.text.format.type, "json_schema");
  assert.equal(request.text.format.strict, true);
  const root = request.text.format.schema;
  const item = root.properties.suggestions.items;
  for (const object of [root, item]) {
    assert.equal(object.additionalProperties, false);
    assert.deepEqual([...object.required].sort(), Object.keys(object.properties).sort());
  }
  assert.deepEqual(item.properties.section.enum, [...resumeSections]);
});
