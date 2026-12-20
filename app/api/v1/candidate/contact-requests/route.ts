import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function candidateContext() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null, response: NextResponse.json({ error: "Please sign in." }, { status: 401 }) };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "candidate") return { supabase, user: null, response: NextResponse.json({ error: "Candidate access required." }, { status: 403 }) };
  return { supabase, user, response: null };
}

export async function GET() {
  try {
    const { supabase, response } = await candidateContext();
    if (response) return response;
    const { data, error } = await supabase.rpc("candidate_list_contact_requests");
    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("candidate_list_contact_requests") || message.includes("schema cache") || message.includes("function")) {
        return NextResponse.json({ error: "Introduction requests are not configured yet. Apply migration 0029." }, { status: 503 });
      }
      throw error;
    }
    return NextResponse.json(data ?? { requests: [] });
  } catch (error) {
    console.error("Candidate introduction GET:", error);
    return NextResponse.json({ error: "Could not load introduction requests." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { supabase, response } = await candidateContext();
    if (response) return response;
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "An introduction decision is required." }, { status: 400 });
    }
    const input = body as { requestId?: unknown; decision?: unknown; responseNote?: unknown };
    if (typeof input.requestId !== "string" || !UUID_PATTERN.test(input.requestId)) {
      return NextResponse.json({ error: "Choose a valid introduction request." }, { status: 400 });
    }
    if (input.decision !== "accepted" && input.decision !== "declined" && input.decision !== "revoked") {
      return NextResponse.json({ error: "Choose accept, decline or revoke." }, { status: 400 });
    }
    if (input.responseNote !== undefined && typeof input.responseNote !== "string") {
      return NextResponse.json({ error: "Response note must be text." }, { status: 400 });
    }
    const responseNote = typeof input.responseNote === "string" ? input.responseNote.trim() : null;
    if (responseNote && responseNote.length > 1000) return NextResponse.json({ error: "Response note must be at most 1,000 characters." }, { status: 400 });

    const { data, error } = await supabase.rpc("candidate_respond_to_contact_request", {
      p_request_id: input.requestId,
      p_decision: input.decision,
      p_response_note: responseNote,
    });
    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("not found")) return NextResponse.json({ error: "Introduction request not found." }, { status: 404 });
      if (message.includes("discovery")) return NextResponse.json({ error: "Enable employer discovery in your profile before accepting." }, { status: 409 });
      if (message.includes("already been answered") || message.includes("only an accepted")) return NextResponse.json({ error: "This introduction request has already been updated." }, { status: 409 });
      if (message.includes("candidate_respond_to_contact_request") || message.includes("schema cache") || message.includes("function")) {
        return NextResponse.json({ error: "Introduction requests are not configured yet. Apply migration 0029." }, { status: 503 });
      }
      console.error("Candidate introduction decision:", error.message);
      return NextResponse.json({ error: "Could not update introduction request." }, { status: 400 });
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error("Candidate introduction PATCH:", error);
    return NextResponse.json({ error: "Could not update introduction request." }, { status: 500 });
  }
}
