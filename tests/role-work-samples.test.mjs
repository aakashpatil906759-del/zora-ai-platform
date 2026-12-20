import test from "node:test";
import assert from "node:assert/strict";
import { countCompleted, fullStackV1, secondsRemaining } from "../lib/assessments/role-work-samples.ts";

test("Full Stack blueprint covers four distinct competencies with matching rubric entries", () => {
  assert.equal(fullStackV1.durationMinutes, 20);
  assert.equal(fullStackV1.tasks.length, 4);
  const ids = fullStackV1.tasks.map(task => task.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(fullStackV1.rubric.map(item => item.id), ids);
  assert.ok(fullStackV1.tasks.every(task => task.prompt.length > 100));
  assert.ok(fullStackV1.rubric.every(item => item.evidence.length > 20));
});

test("progress counts nonempty responses for known exercises only", () => {
  assert.equal(countCompleted(fullStackV1, { frontend: "  ", api: "retry", other: "text" }), 1);
  assert.equal(countCompleted(fullStackV1, {}), 0);
});

test("practice timer rounds up and stops at zero", () => {
  assert.equal(secondsRemaining(2001, 1000), 2);
  assert.equal(secondsRemaining(2000, 2000), 0);
  assert.equal(secondsRemaining(2000, 5000), 0);
});
