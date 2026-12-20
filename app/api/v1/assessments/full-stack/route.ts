import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fullStackOfficialV1 } from "@/lib/assessments/full-stack-official-v1";

async function requireCandidate() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) {
    return { supabase, user: null, response: NextResponse.json({ error: "Please sign in to access assessments." }, { status: 401 }) };
  }
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "candidate") {
    return { supabase, user: null, response: NextResponse.json({ error: "Candidate access is required." }, { status: 403 }) };
  }
  return { supabase, user, response: null };
}

export async function GET() {
  try {
    const { supabase, user, response } = await requireCandidate();
    if (response) return response;

    const [eligibilityResult, attemptResult] = await Promise.all([
      supabase.from("candidate_role_eligibility").select("status,updated_at,review_notes")
        .eq("candidate_id", user!.id).eq("role_family_slug", "full-stack").maybeSingle(),
      supabase.from("assessment_attempts").select("id,started_at,expires_at,status")
        .eq("candidate_id", user!.id).eq("assessment_slug", "full-stack")
        .eq("status", "in_progress").gt("expires_at", new Date().toISOString())
        .order("started_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (eligibilityResult.error) throw eligibilityResult.error;
    if (attemptResult.error) throw attemptResult.error;

    const active = attemptResult.data;
    return NextResponse.json({
      assessment: {
        slug: fullStackOfficialV1.slug,
        version: fullStackOfficialV1.version,
        title: fullStackOfficialV1.title,
        durationMinutes: fullStackOfficialV1.durationMinutes,
        instructions: fullStackOfficialV1.instructions,
        tasks: fullStackOfficialV1.tasks.map(({ id, title, competency, prompt, minimumCharacters }) => ({
          id, title, competency, prompt, minimumCharacters,
        })),
      },
      eligibility: eligibilityResult.data ? {
        status: eligibilityResult.data.status,
        updatedAt: eligibilityResult.data.updated_at,
        reviewNotes: eligibilityResult.data.review_notes,
      } : null,
      activeAttempt: active ? {
        id: active.id,
        startedAt: active.started_at,
        expiresAt: active.expires_at,
        status: active.status,
      } : null,
    });
  } catch (error) {
    console.error("Full Stack assessment GET:", error);
    return NextResponse.json({ error: "Could not load the Full Stack assessment." }, { status: 500 });
  }
}

export async function POST() {
  try {
    const { supabase, response } = await requireCandidate();
    if (response) return response;

    const { data, error } = await supabase.rpc("start_full_stack_assessment");
    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("awaiting review") || message.includes("already qualified")) {
        return NextResponse.json({ error: "This role assessment is awaiting review or is already qualified." }, { status: 409 });
      }
      if (message.includes("function") || message.includes("schema cache")) {
        return NextResponse.json({ error: "Official Full Stack assessment is not configured yet. Apply migration 0026 and retry." }, { status: 503 });
      }
      console.error("Full Stack assessment start:", error.message);
      return NextResponse.json({ error: "Could not start the Full Stack assessment." }, { status: 400 });
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error("Full Stack assessment POST:", error);
    return NextResponse.json({ error: "Unable to start the assessment right now." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { supabase, response } = await requireCandidate();
    if (response) return response;

    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Assessment submission is required." }, { status: 400 });
    }
    const payload = body as { attemptId?: unknown; answers?: unknown };
    if (typeof payload.attemptId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.attemptId)) {
      return NextResponse.json({ error: "Invalid assessment attempt." }, { status: 400 });
    }
    if (!payload.answers || typeof payload.answers !== "object" || Array.isArray(payload.answers)) {
      return NextResponse.json({ error: "Answers must be a work-sample response map." }, { status: 400 });
    }

    const required = ["ui-state", "api-reliability", "data-consistency", "incident-response"];
    const entries = Object.entries(payload.answers as Record<string, unknown>);
    if (entries.length !== required.length || entries.some(([key, value]) =>
      !required.includes(key) || typeof value !== "string" || value.trim().length < 40 || value.length > 8000)) {
      return NextResponse.json({ error: "Complete all four responses. Each response must contain 40–8,000 characters." }, { status: 400 });
    }

    const { data, error } = await supabase.rpc("submit_full_stack_assessment", {
      p_attempt_id: payload.attemptId,
      p_answers: payload.answers,
    });
    if (error) {
      const message = error.message.toLowerCase();
      return NextResponse.json({
        error: message.includes("expired") ? "Your assessment time has expired." : "Your submission could not be accepted. Refresh and check your attempt status.",
      }, { status: 400 });
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error("Full Stack assessment PATCH:", error);
    return NextResponse.json({ error: "Unable to submit the assessment right now." }, { status: 500 });
  }
}
