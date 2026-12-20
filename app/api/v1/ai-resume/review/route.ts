import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { resumeSections, type ResumeSuggestion } from "@/lib/resume-review";
import { buildResumeReviewRequest, describeResumeProviderError } from "@/lib/ai-resume-review-provider";

function outputText(payload: unknown) {
  const output = (payload as { output?: { content?: { type?: string; text?: string }[] }[] })?.output;
  return Array.isArray(output) ? output.flatMap(item => Array.isArray(item?.content) ? item.content : [])
    .find(part => part?.type === "output_text")?.text : undefined;
}

function validSuggestion(value: unknown, source: string): value is ResumeSuggestion {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  if (!resumeSections.some(section => section === item.section) || typeof item.before !== "string" ||
    typeof item.after !== "string" || typeof item.reason !== "string") return false;
  const start = source.indexOf(item.before);
  return item.before.trim().length >= 10 && item.before.length <= 1500 && start >= 0 &&
    source.indexOf(item.before, start + 1) === -1 && item.after.trim().length > 0 && item.after.length <= 2000 &&
    item.reason.trim().length > 0 && item.reason.length <= 500;
}

export async function POST(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  if (profile.role !== "candidate") return NextResponse.json({ error: "Candidate access required." }, { status: 403 });
  let body: Record<string, unknown>;
  try {
    const input: unknown = await request.json();
    if (!input || typeof input !== "object") throw new Error();
    body = input as Record<string, unknown>;
  } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const source = typeof body.text === "string" ? body.text.trim() : "";
  const role = typeof body.targetRole === "string" ? body.targetRole.trim() : "";
  if (body.consentAcknowledged !== true || source.length < 100 || source.length > 12000 || role.length < 2 || role.length > 100) {
    return NextResponse.json({ error: "Confirm consent and provide a target role and 100–12,000 characters of resume text." }, { status: 400 });
  }
  const apiKey = process.env.OPENAI_API_KEY;
  const model = process.env.OPENAI_MODEL;
  if (!apiKey || !model) return NextResponse.json({ error: "AI resume review is not configured." }, { status: 503 });

  try {
    const supabase = await createClient();
    const { data: allowed, error } = await supabase.rpc("consume_ai_profile_extract");
    if (error) return NextResponse.json({ error: "Resume review is unavailable. Check the existing Supabase migrations." }, { status: 503 });
    if (allowed !== true) return NextResponse.json({ error: "AI resume review limit reached. Try again later." }, { status: 429 });
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST", headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      cache: "no-store", signal: AbortSignal.timeout(35000),
      body: JSON.stringify(buildResumeReviewRequest(model, source, role, resumeSections)),
    });
    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => null);
      const diagnostic = describeResumeProviderError(response.status, payload);
      console.error("OpenAI resume review failed", diagnostic);
      return NextResponse.json({ error: diagnostic.message, category: diagnostic.category }, {
        status: diagnostic.category === "rate_limited" ? 429 : diagnostic.category === "quota_exceeded" ? 503 : 502,
      });
    }
    const raw = outputText(await response.json());
    if (!raw) return NextResponse.json({ error: "OpenAI returned no completed review. Please retry." }, { status: 502 });
    const parsed = JSON.parse(raw) as { suggestions?: unknown };
    if (!Array.isArray(parsed.suggestions)) throw new Error();
    const suggestions = parsed.suggestions.filter((item): item is ResumeSuggestion => validSuggestion(item, source)).slice(0, 10);
    return NextResponse.json({ suggestions }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof Error && error.name === "TimeoutError") {
      console.error("OpenAI resume review timed out");
      return NextResponse.json({ error: "OpenAI took too long to respond. Please retry." }, { status: 504 });
    }
    console.error("Resume review request or response processing failed");
    return NextResponse.json({ error: "Resume review could not be completed. Please retry." }, { status: 502 });
  }
}
