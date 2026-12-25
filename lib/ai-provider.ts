import { GoogleGenAI } from "@google/genai";
import { describeResumeProviderError } from "./ai-resume-review-provider.ts";
import { retryGeminiInterview503, type RetryDelay } from "./gemini-interview-retry.ts";

export type AiProvider = "gemini" | "openai";
export type AiFailure = "configuration" | "invalid_key" | "quota" | "rate_limit" | "timeout" | "model" | "invalid_response" | "unavailable" | "provider";
export type ProviderMetadata = { name: AiProvider; fallbackFrom?: AiProvider; primaryFailure?: AiFailure };
export type StructuredRequest = {
  instructions: string;
  input: { role: string; content: string }[];
  max_output_tokens: number;
  text: { format: { name: string; schema: object } };
};

const failureMessages: Record<AiFailure, string> = {
  configuration: "AI provider configuration is incomplete. Contact the workspace administrator.",
  invalid_key: "The AI provider key needs attention. Contact the workspace administrator.",
  quota: "The AI provider quota is exhausted. Contact the workspace administrator.",
  rate_limit: "The AI provider is busy. Please try again later.",
  timeout: "The AI provider took too long to respond. Please try again.",
  model: "The configured AI model is unavailable. Contact the workspace administrator.",
  invalid_response: "The AI provider returned an incomplete response. Please try again.",
  unavailable: "Gemini is temporarily unavailable. Please try again.",
  provider: "The AI provider could not complete the request. Please try again later.",
};

export class AiProviderError extends Error {
  provider: AiProvider;
  category: AiFailure;
  primaryFailure?: AiFailure;
  constructor(provider: AiProvider, category: AiFailure, primaryFailure?: AiFailure) {
    super((primaryFailure ? "The primary AI provider failed and the fallback also failed. " : "") + failureMessages[category]);
    this.provider = provider;
    this.category = category;
    this.primaryFailure = primaryFailure;
  }
  get status() { return this.category === "timeout" ? 504 : this.category === "rate_limit" ? 429 :
    ["configuration", "invalid_key", "quota", "model", "unavailable"].includes(this.category) ? 503 : 502; }
}

type Environment = Record<string, string | undefined>;
export function providerConfiguration(env: Environment = process.env) {
  const name = env.AI_PROVIDER || "gemini";
  const fallback = env.AI_FALLBACK_PROVIDER || "none";
  if ((name !== "gemini" && name !== "openai") || (fallback !== "none" && fallback !== "openai") ||
      (name === "openai" && fallback !== "none")) throw new AiProviderError("gemini", "configuration");
  return { name, fallback } as const;
}

export function providerConfigured(name: AiProvider, env: Environment = process.env) {
  return name === "gemini" ? Boolean(env.GEMINI_API_KEY && env.GEMINI_MODEL) : Boolean(env.OPENAI_API_KEY && env.OPENAI_MODEL);
}

export function assertAiConfigured() {
  const { name } = providerConfiguration();
  if (!providerConfigured(name)) throw new AiProviderError(name, "configuration");
}

// Gemini supports a subset of JSON Schema. Length limits are still enforced by the feature validators.
function geminiSchema(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(geminiSchema);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => !["maxLength", "minLength", "maxItems", "minItems"].includes(key))
    .map(([key, item]) => [key, geminiSchema(item)]));
}

export function buildGeminiRequest(request: StructuredRequest, model: string, signal: AbortSignal) {
  const contents: { role: "user" | "model"; parts: { text: string }[] }[] = [];
  for (const message of request.input) {
    const role = message.role === "assistant" ? "model" : "user";
    const last = contents.at(-1);
    if (last?.role === role) last.parts.push({ text: message.content });
    else contents.push({ role, parts: [{ text: message.content }] });
  }
  return { model, contents, config: { systemInstruction: request.instructions, responseMimeType: "application/json",
    responseJsonSchema: geminiSchema(request.text.format.schema), maxOutputTokens: request.max_output_tokens, abortSignal: signal } };
}

function openAiText(payload: unknown): string | null {
  const output = (payload as { output?: { content?: { type?: string; text?: string }[] }[] } | null)?.output;
  if (!Array.isArray(output)) return null;
  return output.flatMap(item => Array.isArray(item?.content) ? item.content : [])
    .find(part => part?.type === "output_text" && typeof part.text === "string")?.text ?? null;
}

function classifyGemini(error: unknown, signal: AbortSignal): AiFailure {
  if (signal.aborted || (error instanceof Error && error.name === "TimeoutError")) return "timeout";
  const detail = error as { status?: number; message?: string } | null;
  const status = detail?.status;
  const message = typeof detail?.message === "string" ? detail.message.toLowerCase() : "";
  if (status === 401 || status === 403 || /api.key.*(invalid|not valid|expired)|invalid.api.key/.test(message)) return "invalid_key";
  if (status === 429) {
    // RESOURCE_EXHAUSTED alone also covers short-term request throttling.
    if (/per[ _-]?(?:second|minute)|per[ _-]?\d+[ _-]?(?:seconds?|minutes?)/.test(message)) return "rate_limit";
    return /quota|billing|credits?|per[ _-]?day|daily/.test(message) ? "quota" : "rate_limit";
  }
  if (status === 404) return "model";
  if (status === 503) return "unavailable";
  return "provider";
}

type Transport = (request: StructuredRequest, env: Environment, signal: AbortSignal) => Promise<string | null>;
const geminiTransport: Transport = async (request, env, signal) => {
  const client = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY!, httpOptions: { retryOptions: { attempts: 1 } } });
  const response = await client.models.generateContent(buildGeminiRequest(request, env.GEMINI_MODEL!, signal));
  return response.text ?? null;
};
const openaiTransport: Transport = async (request, env, signal) => {
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST", headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
    cache: "no-store", signal, body: JSON.stringify({ ...request, model: env.OPENAI_MODEL, store: false,
      text: { format: { ...request.text.format, type: "json_schema", strict: true } } }),
  });
  if (!response.ok) {
    const diagnostic = describeResumeProviderError(response.status, await response.json().catch(() => null));
    const categories: Record<string, AiFailure> = { invalid_api_key: "invalid_key", quota_exceeded: "quota", model_unavailable: "model", rate_limited: "rate_limit", invalid_request: "provider", provider_error: "provider" };
    throw new AiProviderError("openai", categories[diagnostic.category]);
  }
  return openAiText(await response.json());
};

type Dependencies = { env?: Environment; transports?: Partial<Record<AiProvider, Transport>>; warn?: (event: object) => void;
  v3Interview?: boolean; retryDelay?: RetryDelay };
export async function generateStructured(request: StructuredRequest, deps: Dependencies = {}): Promise<{ value: unknown; provider: ProviderMetadata }> {
  const env = deps.env ?? process.env;
  const config = providerConfiguration(env);
  const transports = { gemini: geminiTransport, openai: openaiTransport, ...deps.transports };
  async function run(name: AiProvider) {
    if (!providerConfigured(name, env)) throw new AiProviderError(name, "configuration");
    const signal = AbortSignal.timeout(35_000);
    try {
      const call = () => transports[name](request, env, signal);
      const raw = name === "gemini" && deps.v3Interview ? await retryGeminiInterview503(call, signal, deps.retryDelay) : await call();
      if (!raw) throw new AiProviderError(name, "invalid_response");
      try { return JSON.parse(raw) as unknown; } catch { throw new AiProviderError(name, "invalid_response"); }
    } catch (error) {
      if (error instanceof AiProviderError) throw error;
      throw new AiProviderError(name, name === "gemini" ? classifyGemini(error, signal) : signal.aborted ||
        (error instanceof Error && error.name === "TimeoutError") ? "timeout" : "provider");
    }
  }
  try { return { value: await run(config.name), provider: { name: config.name } }; }
  catch (error) {
    const failure = error instanceof AiProviderError ? error : new AiProviderError(config.name, "provider");
    // A V3 turn must never switch providers during recovery, even if fallback is configured.
    const eligible = !deps.v3Interview && ["quota", "rate_limit", "timeout", "invalid_response", "unavailable", "provider"].includes(failure.category);
    if (config.fallback !== "openai" || !eligible) throw failure;
    (deps.warn ?? (event => console.warn("AI provider fallback", event)))({ from: config.name, to: "openai", category: failure.category });
    try { return { value: await run("openai"), provider: { name: "openai", fallbackFrom: config.name, primaryFailure: failure.category } }; }
    catch (fallbackError) {
      throw new AiProviderError("openai", fallbackError instanceof AiProviderError ? fallbackError.category : "provider", failure.category);
    }
  }
}

export function aiFailureResponse(error: AiProviderError) {
  return { error: error.message, category: error.category, provider: error.provider, ...(error.primaryFailure ? { primaryFailure: error.primaryFailure } : {}) };
}
