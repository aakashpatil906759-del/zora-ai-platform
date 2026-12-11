import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type RouteContext = { params: Promise<{ attemptId: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { attemptId } = await context.params;
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(attemptId)) {
      return NextResponse.json({ error: "Invalid assessment attempt." }, { status: 400 });
    }
    const payload: unknown = await request.json();
    if (!payload || typeof payload !== "object" || !("answers" in payload)) {
      return NextResponse.json({ error: "Assessment answers are required." }, { status: 400 });
    }
    const answers = (payload as { answers: unknown }).answers;
    if (!answers || typeof answers !== "object" || Array.isArray(answers)) {
      return NextResponse.json({ error: "Answers must be a question-to-option map." }, { status: 400 });
    }
    const entries = Object.entries(answers as Record<string, unknown>);
    if (entries.length > 12 || entries.some(([key, value]) => typeof key !== "string" || typeof value !== "string" || !/^[A-D]$/.test(value))) {
      return NextResponse.json({ error: "The submitted answer format is invalid." }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Please sign in before submitting." }, { status: 401 });
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role !== "candidate") return NextResponse.json({ error: "Candidate access is required." }, { status: 403 });

    const { data, error } = await supabase.rpc("submit_python_backend_assessment", {
      p_attempt_id: attemptId,
      p_answers: answers,
    });
    if (error) {
      console.error("Assessment submission failed:", error.message);
      return NextResponse.json({ error: error.message.toLowerCase().includes("expired")
        ? "Your assessment time has expired."
        : "Your submission could not be accepted. Refresh and check your attempt status." }, { status: 400 });
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error("Assessment submission route error:", error);
    return NextResponse.json({ error: "Unable to submit the assessment right now." }, { status: 500 });
  }
}
