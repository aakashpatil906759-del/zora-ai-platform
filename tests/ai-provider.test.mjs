import test from "node:test";
import assert from "node:assert/strict";
import { AiProviderError, buildGeminiRequest, generateStructured, providerConfiguration } from "../lib/ai-provider.ts";
import { providerFallbackNotice } from "../lib/ai-provider-notice.ts";

const request = { instructions: "Ask a question", input: [{ role: "user", content: "Job" },
  { role: "assistant", content: "Question" }, { role: "user", content: "Answer" }], max_output_tokens: 1000,
  text: { format: { name: "test", schema: { type: "object", additionalProperties: false,
    properties: { question: { type: "string", maxLength: 100 } }, required: ["question"] } } } };
const env = { GEMINI_API_KEY: "test-gemini-key", GEMINI_MODEL: "test-gemini-model", OPENAI_API_KEY: "test-openai-key", OPENAI_MODEL: "test-openai-model" };

test("defaults to Gemini and adapts structured conversation requests", () => {
  assert.deepEqual(providerConfiguration({}), { name: "gemini", fallback: "none" });
  assert.throws(() => providerConfiguration({ AI_PROVIDER: "unknown" }), AiProviderError);
  const signal = new AbortController().signal;
  const built = buildGeminiRequest(request, "model", signal);
  assert.equal(built.config.systemInstruction, request.instructions);
  assert.equal(built.config.responseMimeType, "application/json");
  assert.equal(built.config.abortSignal, signal);
  assert.equal(built.config.responseJsonSchema.properties.question.maxLength, undefined);
  assert.deepEqual(built.contents.map(c => c.role), ["user", "model", "user"]);
});

test("uses Gemini by default and rejects malformed responses", async () => {
  const result = await generateStructured(request, { env, transports: { gemini: async () => '{"question":"Why?"}' } });
  assert.deepEqual(result, { value: { question: "Why?" }, provider: { name: "gemini" } });
  await assert.rejects(generateStructured(request, { env, transports: { gemini: async () => "not-json" } }),
    error => error instanceof AiProviderError && error.category === "invalid_response");
});

test("Google SDK transport requests structured output using a mocked HTTP response", async t => {
  let called = false;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    called = true;
    assert.match(String(url), /generativelanguage\.googleapis\.com/);
    const body = JSON.parse(options.body);
    assert.equal(body.generationConfig.responseMimeType, "application/json");
    assert.equal(body.generationConfig.responseJsonSchema.type, "object");
    return Response.json({ candidates: [{ content: { role: "model", parts: [{ text: '{"question":"SDK reply"}' }] }, finishReason: "STOP" }] });
  });
  const result = await generateStructured(request, { env });
  assert.equal(called, true);
  assert.deepEqual(result.value, { question: "SDK reply" });
});

test("classifies failures without exposing provider messages or keys", async () => {
  for (const [status, message, category] of [[429, "quota exceeded", "quota"], [429, "private throttling detail", "rate_limit"],
    [403, "private details", "invalid_key"], [404, "not found", "model"]]) {
    await assert.rejects(generateStructured(request, { env, transports: { gemini: async () => { throw Object.assign(new Error(message), { status }); } } }),
      error => error.category === category && !error.message.includes(message) && !error.message.includes(env.GEMINI_API_KEY));
  }
  await assert.rejects(generateStructured(request, { env, transports: { gemini: async () => { throw new DOMException("private", "TimeoutError"); } } }),
    error => error.category === "timeout");
});

test("fallback is opt-in, reported, and never hides configuration failures", async () => {
  const failure = async () => { throw Object.assign(new Error("quota exceeded"), { status: 429 }); };
  let calls = 0; const events = [];
  const transports = { gemini: failure, openai: async () => { calls++; return '{"question":"Fallback"}'; } };
  await assert.rejects(generateStructured(request, { env, transports }), error => error.category === "quota");
  assert.equal(calls, 0);
  const result = await generateStructured(request, { env: { ...env, AI_FALLBACK_PROVIDER: "openai" }, transports, warn: e => events.push(e) });
  assert.deepEqual(result.provider, { name: "openai", fallbackFrom: "gemini", primaryFailure: "quota" });
  assert.deepEqual(events, [{ from: "gemini", to: "openai", category: "quota" }]);
  assert.match(providerFallbackNotice(result.provider), /Gemini.*OpenAI/);
  await assert.rejects(generateStructured(request, { env: { AI_FALLBACK_PROVIDER: "openai" }, transports }), error => error.category === "configuration");
  assert.equal(calls, 1);
  await assert.rejects(generateStructured(request, { env: { ...env, AI_FALLBACK_PROVIDER: "openai" }, warn: () => {},
    transports: { ...transports, openai: async () => { throw new Error("private"); } } }),
    error => error.primaryFailure === "quota" && !error.message.includes("private"));
});

test("OpenAI can be explicitly selected without Gemini configuration", async () => {
  const result = await generateStructured(request, { env: { AI_PROVIDER: "openai", OPENAI_API_KEY: "test", OPENAI_MODEL: "test" },
    transports: { openai: async () => '{"question":"OpenAI"}' } });
  assert.deepEqual(result.provider, { name: "openai" });
});

test("an unavailable primary is surfaced when fallback is disabled or enabled", async () => {
  const transports = {
    gemini: async () => { throw Object.assign(new Error("upstream unavailable"), { status: 503 }); },
    openai: async () => '{"question":"Fallback"}',
  };
  await assert.rejects(generateStructured(request, { env, transports }), error =>
    error instanceof AiProviderError && error.category === "unavailable" && error.status === 503 && !error.message.includes("upstream unavailable"));
  const events = [];
  const result = await generateStructured(request, { env: { ...env, AI_FALLBACK_PROVIDER: "openai" }, transports, warn: event => events.push(event) });
  assert.deepEqual(result.provider, { name: "openai", fallbackFrom: "gemini", primaryFailure: "unavailable" });
  assert.deepEqual(events, [{ from: "gemini", to: "openai", category: "unavailable" }]);
  assert.match(providerFallbackNotice(result.provider), /Gemini.*\(unavailable\).*OpenAI/);
});
