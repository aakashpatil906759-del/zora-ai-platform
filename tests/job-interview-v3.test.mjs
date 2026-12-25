import test from "node:test";
import assert from "node:assert/strict";
import { defaultInterviewSettings } from "../lib/job-interview-v2.ts";
import { hasSavedAnswer, interviewerVersion, planV3Question, parseV3Turn } from "../lib/job-interview-v3.ts";
import { askJobInterviewer } from "../lib/job-interview-provider.ts";

const settings = { ...defaultInterviewSettings, length: 3 };
const question = (kind, strategy = "new_topic") => ({ role: "assistant", content: "Describe your approach.", question_kind: kind, strategy });
const turn = { question: "How would you verify the result?", competency: "Testing", session_complete: false,
  feedback_summary: "", strengths: [], improvement_areas: [], next_steps: [], evidence: [], unanswered_areas: [] };

test("new sessions use V3 and unmarked sessions stay on V2", () => {
  assert.equal(interviewerVersion([], true), 3);
  assert.equal(interviewerVersion([question("technical")]), 2);
  assert.equal(interviewerVersion([{ ...question("technical"), interviewer_version: 3 }]), 3);
});

test("short interviews reserve enough turns for every selected focus", () => {
  const transcript = [question("technical"), { role: "user", content: "First answer" }];
  const plan = planV3Question(settings, transcript, 1);
  assert.deepEqual(plan.options.map(option => option.kind), ["behavioural", "problem_solving"]);
  transcript.push(question("behavioural"), { role: "user", content: "Second answer" });
  assert.deepEqual(planV3Question(settings, transcript, 2).options, [{ kind: "problem_solving", strategy: "new_topic" }]);
  assert.deepEqual(planV3Question(settings, transcript, 3), { complete: true, options: [] });
});

test("follow-ups require spare time and cannot occur consecutively", () => {
  const longer = { ...settings, length: 6 };
  const transcript = [question("technical"), { role: "user", content: "A trade-off" }];
  assert.ok(planV3Question(longer, transcript, 1).options.some(option => option.strategy === "follow_up" && option.kind === "technical"));
  transcript.push(question("technical", "follow_up"), { role: "user", content: "More detail" });
  assert.ok(planV3Question(longer, transcript, 2).options.every(option => option.strategy !== "follow_up"));
});

test("V3 rejects questions outside the plan and incomplete evidence reports", () => {
  const plan = planV3Question(settings, [], 0);
  const valid = { ...turn, question_kind: "technical", strategy: "new_topic" };
  assert.deepEqual(parseV3Turn(valid, 0, settings, plan), valid);
  assert.equal(parseV3Turn({ ...valid, strategy: "follow_up" }, 0, settings, plan), null);
  const report = { ...turn, question: "", competency: "", session_complete: true, feedback_summary: "Compared approaches.",
    question_kind: "", strategy: "", evidence: [1, 2, 3].map(answer_number => ({ answer_number, observation: "Explained an approach." })) };
  const complete = planV3Question(settings, [], 3);
  assert.deepEqual(parseV3Turn(report, 3, settings, complete), report);
  assert.equal(parseV3Turn({ ...report, evidence: [report.evidence[0], report.evidence[0], report.evidence[2]] }, 3, settings, complete), null);
});

test("recovery acknowledges only the exact answer at the expected position", () => {
  const transcript = [question("technical"), { role: "user", content: "First answer" }, question("behavioural"), { role: "user", content: "Second answer" }];
  assert.equal(hasSavedAnswer(transcript, 1, " Second answer "), true);
  assert.equal(hasSavedAnswer(transcript, 0, "Second answer"), false);
  assert.equal(hasSavedAnswer(transcript, 2, "Third answer"), false);
});

test("provider requests and validates V3 structured output without a live API", async t => {
  const previousKey = process.env.OPENAI_API_KEY, previousModel = process.env.OPENAI_MODEL;
  const previousProvider = process.env.AI_PROVIDER, previousFallback = process.env.AI_FALLBACK_PROVIDER;
  process.env.AI_PROVIDER = "openai"; process.env.AI_FALLBACK_PROVIDER = "none";
  process.env.OPENAI_API_KEY = "test-placeholder";
  process.env.OPENAI_MODEL = "test-model";
  t.after(() => {
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY; else process.env.OPENAI_API_KEY = previousKey;
    if (previousModel === undefined) delete process.env.OPENAI_MODEL; else process.env.OPENAI_MODEL = previousModel;
    if (previousProvider === undefined) delete process.env.AI_PROVIDER; else process.env.AI_PROVIDER = previousProvider;
    if (previousFallback === undefined) delete process.env.AI_FALLBACK_PROVIDER; else process.env.AI_FALLBACK_PROVIDER = previousFallback;
  });
  const valid = { ...turn, question_kind: "technical", strategy: "new_topic" };
  let request;
  t.mock.method(globalThis, "fetch", async (_url, options) => {
    request = JSON.parse(options.body);
    return Response.json({ output: [{ content: [{ type: "output_text", text: JSON.stringify(valid) }] }] });
  });
  const job = { title: "Backend Developer", role_family: "Backend", description: "Build APIs", requirements: ["SQL"] };
  const result = await askJobInterviewer(job, [], 0, settings, planV3Question(settings, [], 0));
  assert.deepEqual(result.turn, valid);
  assert.deepEqual(result.provider, { name: "openai" });
  assert.equal(request.text.format.name, "zora_job_interview_v3");
  assert.equal(request.store, false);
  valid.strategy = "follow_up";
  await assert.rejects(askJobInterviewer(job, [], 0, settings, planV3Question(settings, [], 0)), /incomplete response/);
});
