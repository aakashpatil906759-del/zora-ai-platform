import { NextResponse } from "next/server";

export async function GET() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const issues: string[] = [];

  if (!rawUrl) issues.push("NEXT_PUBLIC_SUPABASE_URL is missing.");
  if (!publishableKey) issues.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is missing.");

  let projectHost: string | null = null;
  if (rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      projectHost = parsed.host;
      if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") {
        issues.push("Supabase Project URL should use HTTPS.");
      }
      if (!parsed.hostname.endsWith("supabase.co") && parsed.hostname !== "localhost") {
        issues.push("The configured URL does not look like a Supabase project URL.");
      }
    } catch {
      issues.push("NEXT_PUBLIC_SUPABASE_URL is not a valid URL.");
    }
  }

  return NextResponse.json(
    {
      app: "zora",
      status: issues.length === 0 ? "configured" : "needs_configuration",
      supabase: { configured: Boolean(rawUrl && publishableKey && projectHost), projectHost, issues },
      aiProfileAssistant: { configured: Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL) },
      aiInterviewPractice: { configured: Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL) },
      note: "This endpoint checks environment configuration only. It does not expose API keys, test upstream connectivity, or verify database migrations.",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
