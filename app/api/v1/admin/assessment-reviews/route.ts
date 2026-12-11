import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase, response: NextResponse.json({ error: "Please sign in." }, { status: 401 }) };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "admin") return { supabase, response: NextResponse.json({ error: "Administrator access is required." }, { status: 403 }) };
  return { supabase, response: null };
}

export async function GET() {
  try {
    const { supabase, response } = await requireAdmin();
    if (response) return response;
    const { data, error } = await supabase.rpc("get_pending_assessment_reviews");
    if (error) {
      console.error("Assessment review queue failed:", error.message);
      return NextResponse.json({ error: "Review queue unavailable. Apply Supabase migration 0007 and retry." }, { status: 503 });
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error("Assessment review queue error:", error);
    return NextResponse.json({ error: "Unable to load the review queue." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, response } = await requireAdmin();
    if (response) return response;
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") return NextResponse.json({ error: "A review decision is required." }, { status: 400 });
    const payload = body as { attemptId?: unknown; decision?: unknown; notes?: unknown };
    if (typeof payload.attemptId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.attemptId)) {
      return NextResponse.json({ error: "Invalid assessment attempt." }, { status: 400 });
    }
    if (payload.decision !== "qualified" && payload.decision !== "rejected") return NextResponse.json({ error: "Choose qualified or rejected." }, { status: 400 });
    if (typeof payload.notes !== "string" || payload.notes.trim().length < 10 || payload.notes.length > 3000) {
      return NextResponse.json({ error: "Add reviewer notes between 10 and 3000 characters." }, { status: 400 });
    }
    const { data, error } = await supabase.rpc("review_assessment_attempt", {
      p_attempt_id: payload.attemptId,
      p_decision: payload.decision,
      p_notes: payload.notes.trim(),
    });
    if (error) {
      console.error("Assessment decision failed:", error.message);
      return NextResponse.json({ error: error.message.includes("already been reviewed") ? "This attempt has already been reviewed." : "The review decision could not be saved." }, { status: 400 });
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error("Assessment decision route error:", error);
    return NextResponse.json({ error: "Unable to save the review decision." }, { status: 500 });
  }
}
