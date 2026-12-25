export function providerFallbackNotice(value: unknown): string {
  if (!value || typeof value !== "object") return "";
  const metadata = value as Record<string, unknown>;
  return metadata.name === "openai" && metadata.fallbackFrom === "gemini"
    ? `Gemini could not complete the request (${["quota", "rate_limit", "timeout", "invalid_response", "unavailable", "provider"].includes(String(metadata.primaryFailure)) ? metadata.primaryFailure : "provider error"}). OpenAI completed it as the configured fallback.` : "";
}
