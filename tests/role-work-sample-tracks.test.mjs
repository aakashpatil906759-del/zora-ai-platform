import test from "node:test";
import assert from "node:assert/strict";
import { roleWorkSampleTracks } from "../lib/assessments/role-work-sample-tracks.ts";

test("common technology role tracks are unique and short", () => {
  const slugs=roleWorkSampleTracks.map(track=>track.slug);
  assert.equal(new Set(slugs).size,slugs.length);
  assert.equal(roleWorkSampleTracks.length,6);
  assert.ok(roleWorkSampleTracks.every(track=>track.durationMinutes===25&&track.taskCount===4));
});
test("role assessment slugs are URL-safe and descriptions are meaningful", () => {
  assert.ok(roleWorkSampleTracks.every(track=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(track.slug)));
  assert.ok(roleWorkSampleTracks.every(track=>track.name.length>3&&track.summary.length>20));
});
