import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

    const { data: profile, error: profileError } = await supabase
      .from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profileError || profile?.role !== "employer") {
      return NextResponse.json({ error: "Employer access required." }, { status: 403 });
    }

    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Introduction details are required." }, { status: 400 });
    }
    const input = body as { jobId?: unknown; candidateId?: unknown; message?: unknown };
    if (typeof input.jobId !== "string" || !UUID_PATTERN.test(input.jobId) ||
        typeof input.candidateId !== "string" || !UUID_PATTERN.test(input.candidateId)) {
      return NextResponse.json({ error: "Choose a valid job and candidate." }, { status: 400 });
    }
    if (typeof input.message !== "string" || input.message.trim().length < 10 || input.message.length > 1000) {
      return NextResponse.json({ error: "Introduction message must be between 10 and 1,000 characters." }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("employer_request_candidate_introduction", {
      p_job_id: input.jobId,
      p_candidate_id: input.candidateId,
      p_message: input.message.trim(),
    });
    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("verification")) return NextResponse.json({ error: "Company verification is required." }, { status: 403 });
      if (message.includes("published job")) return NextResponse.json({ error: "This job is no longer available for introductions." }, { status: 404 });
      if (message.includes("not currently available") || message.includes("does not have a current human-reviewed")) {
        return NextResponse.json({ error: "This candidate is no longer eligible for discovery." }, { status: 409 });
      }
      if (message.includes("declined recently")) return NextResponse.json({ error: "The candidate declined recently. Please respect their decision and try again later." }, { status: 409 });
      if (message.includes("employer_request_candidate_introduction") || message.includes("schema cache") || message.includes("function")) {
        return NextResponse.json({ error: "Introduction requests are not configured yet. Apply migration 0029." }, { status: 503 });
      }
      console.error("Employer introduction request:", error.message);
      return NextResponse.json({ error: "Could not send introduction request." }, { status: 400 });
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error("Employer introduction POST:", error);
    return NextResponse.json({ error: "Could not send introduction request." }, { status: 500 });
  }
}
