import test from "node:test";
import assert from "node:assert/strict";
import { fullStackOfficialV1 } from "../lib/assessments/full-stack-official-v1.ts";

test("official Full Stack assessment is short, versioned and covers four separate competencies", () => {
  assert.equal(fullStackOfficialV1.slug, "full-stack");
  assert.equal(fullStackOfficialV1.version, 1);
  assert.equal(fullStackOfficialV1.durationMinutes, 25);
  assert.equal(fullStackOfficialV1.tasks.length, 4);
  assert.equal(new Set(fullStackOfficialV1.tasks.map(task => task.id)).size, 4);
  assert.ok(fullStackOfficialV1.tasks.every(task => task.prompt.length > 180));
});

test("every official work sample has a reviewer rubric entry and a candidate response minimum", () => {
  const taskIds = fullStackOfficialV1.tasks.map(task => task.id).sort();
  const rubricIds = fullStackOfficialV1.reviewerRubric.map(item => item.id).sort();
  assert.deepEqual(rubricIds, taskIds);
  assert.ok(fullStackOfficialV1.tasks.every(task => task.minimumCharacters === 40));
  assert.ok(fullStackOfficialV1.reviewerRubric.every(item => item.guidance.length > 80));
});
