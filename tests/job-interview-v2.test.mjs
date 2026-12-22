import test from "node:test";
import assert from "node:assert/strict";
import { defaultInterviewSettings as defaults, parseInterviewSettings, questionKindAt, settingsFromTranscript, parseInterviewTurn } from "../lib/job-interview-v2.ts";
import { defaultEmailPreferences, parseEmailPreferences } from "../lib/notification-preferences.ts";
import { explainTalentMatch } from "../lib/talent-match-explanation.ts";

test("interview settings validate and cycle chosen focus areas", () => {
  const settings = { version: 2, length: 3, difficulty: "advanced", focus: ["technical", "problem_solving"] };
  assert.deepEqual(parseInterviewSettings(settings), settings);
  assert.equal(questionKindAt(settings, 2), "technical");
  assert.equal(questionKindAt(settings, 3), "problem_solving");
  for (const value of [{ ...settings, length: 7 }, { ...settings, focus: [] }, { ...settings, focus: ["technical", "technical"] }, { ...settings, difficulty: "unknown" }]) {
    assert.equal(parseInterviewSettings(value), null);
  }
  assert.deepEqual(settingsFromTranscript([{ interview_config: settings }]), settings);
  assert.equal(settingsFromTranscript([{ role: "assistant" }]), null);
});

test("interview turns require completion at the configured length and valid answer references", () => {
  const question = { question: "How would you investigate?", competency: "Diagnosis", session_complete: false,
    feedback_summary: "", strengths: [], improvement_areas: [], next_steps: [], evidence: [], unanswered_areas: [] };
  assert.deepEqual(parseInterviewTurn(question, 0, defaults), question);
  assert.equal(parseInterviewTurn(question, 6, defaults), null);
  const report = { ...question, question: "", competency: "", session_complete: true, feedback_summary: "Explained a trade-off.",
    evidence: [{ answer_number: 2, observation: "Compared two approaches." }] };
  assert.deepEqual(parseInterviewTurn(report, 6, defaults), report);
  assert.equal(parseInterviewTurn({ ...report, evidence: [{ answer_number: 7, observation: "Unknown" }] }, 6, defaults), null);
  assert.equal(parseInterviewTurn({ ...report, evidence: [] }, 6, defaults), null);
});

test("email preferences require every category and discard unknown fields", () => {
  assert.deepEqual(parseEmailPreferences({ ...defaultEmailPreferences, interviews: true, extra: true }), { ...defaultEmailPreferences, interviews: true });
  assert.equal(parseEmailPreferences({ interviews: true }), null);
  assert.equal(parseEmailPreferences(null), null);
});

test("match explanations use only explicit role, skill and location evidence", () => {
  const job = { role_family: "Backend Developer", location: "Pune", requirements: ["PostgreSQL", "React"] };
  assert.deepEqual(explainTalentMatch(job, { city: "pune", skills: ["postgresql"] }), [
    "Human-reviewed qualification for Backend Developer", "Profile lists required skill: PostgreSQL", "Profile city matches the job location",
  ]);
  assert.deepEqual(explainTalentMatch(job, { city: null, skills: [] }), ["Human-reviewed qualification for Backend Developer"]);
});
