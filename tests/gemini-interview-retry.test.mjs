import test from "node:test";
import assert from "node:assert/strict";
import { generateStructured, AiProviderError } from "../lib/ai-provider.ts";
import { generateAndSaveInterviewTurn, interviewRecovery } from "../lib/job-interview-recovery.ts";
import { retryGeminiInterview503 } from "../lib/gemini-interview-retry.ts";

const request = { instructions: "Ask one question", input: [{ role: "user", content: "Fictional job" }],
  max_output_tokens: 100, text: { format: { name: "test", schema: { type: "object" } } } };
const env = { GEMINI_API_KEY: "test", GEMINI_MODEL: "test", AI_FALLBACK_PROVIDER: "openai", OPENAI_API_KEY: "test", OPENAI_MODEL: "test" };
const failure = (status, message = "unavailable") => Object.assign(new Error(message), { status });

test("V3 retries SDK HTTP 503 twice with exponential delays and saves once", async t => {
  let calls = 0, saves = 0;
  const delays = [];
  t.mock.method(globalThis, "fetch", async () => {
    calls++;
    return calls < 3 ? Response.json({ error: { code: 503, message: "Unavailable", status: "UNAVAILABLE" } }, { status: 503 })
      : Response.json({ candidates: [{ content: { role: "model", parts: [{ text: '{"question":"Synthetic?"}' }] }, finishReason: "STOP" }] });
  });
  const result = await generateAndSaveInterviewTurn(
    () => generateStructured(request, { env, v3Interview: true, retryDelay: async ms => { delays.push(ms); } }),
    async turn => { saves++; return turn.value; },
  );
  assert.equal(calls, 3);
  assert.deepEqual(delays, [500, 1000]);
  assert.equal(saves, 1);
  assert.deepEqual(result.saved, { question: "Synthetic?" });
  assert.equal(result.generated.provider.name, "gemini");
});

test("503 exhaustion does not save or switch providers", async () => {
  let calls = 0, saves = 0, fallback = 0;
  const delays = [];
  await assert.rejects(generateAndSaveInterviewTurn(
    () => generateStructured(request, { env, v3Interview: true, retryDelay: async ms => { delays.push(ms); },
      transports: { gemini: async () => { calls++; throw failure(503); }, openai: async () => { fallback++; return "{}"; } }, warn: () => assert.fail("no fallback") }),
    async () => { saves++; },
  ), error => error instanceof AiProviderError && error.category === "unavailable" && error.status === 503);
  assert.deepEqual([calls, saves, fallback], [3, 0, 0]);
  assert.deepEqual(delays, [500, 1000]);
});

test("quota and rate limits are distinct and never automatically retried in V3", async () => {
  for (const [message, category] of [["quota exhausted", "quota"], ["quota exceeded for requests per minute", "rate_limit"],
    ["RESOURCE_EXHAUSTED", "rate_limit"], ["daily quota exhausted", "quota"], ["too many requests", "rate_limit"]]) {
    let calls = 0, fallback = 0;
    await assert.rejects(generateStructured(request, { env, v3Interview: true,
      retryDelay: async () => assert.fail("no delay for 429"),
      transports: { gemini: async () => { calls++; throw failure(429, message); }, openai: async () => { fallback++; return "{}"; } } }),
    error => error.category === category);
    assert.deepEqual([calls, fallback], [1, 0]);
  }
});

test("aborted backoff stops before another request", async () => {
  const controller = new AbortController();
  let calls = 0;
  await assert.rejects(retryGeminiInterview503(async () => { calls++; throw failure(503); }, controller.signal,
    async () => { controller.abort(); }));
  assert.equal(calls, 1);
});

test("interrupted sessions reconcile saved answers, changed progress and unsaved drafts", () => {
  const transcript = [{ role: "assistant", content: "Question" }, { role: "user", content: "First answer" }];
  assert.equal(interviewRecovery(transcript, 1, 0, " First answer "), "saved");
  assert.equal(interviewRecovery(transcript, 1, 0, "Different answer"), "changed");
  assert.equal(interviewRecovery([], 0, 0, "Draft answer"), "unsaved");
});
