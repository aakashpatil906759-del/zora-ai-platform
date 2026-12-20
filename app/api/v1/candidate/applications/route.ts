import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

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
    const { supabase, user, response } = await candidateContext();
    if (response) return response;

    const { data, error: queryError } = await supabase.from("job_applications")
      .select("id,status,cover_note,created_at,status_updated_at,jobs(id,title,role_family,location,workplace_type,employment_type,status)")
      .eq("candidate_id", user!.id).order("created_at", { ascending: false });
    if (queryError) throw queryError;

    const applications = data ?? [];
    const eventsByApplication = new Map<string, Array<{
      id: string; fromStatus: string | null; toStatus: string; note: string | null;
      actorRole: string; createdAt: string;
    }>>();
    if (applications.length > 0) {
      const { data: events, error: eventsError } = await supabase.from("job_application_events")
        .select("id,application_id,from_status,to_status,note,actor_role,created_at")
        .in("application_id", applications.map((application) => application.id))
        .order("created_at", { ascending: true });
      if (eventsError) throw eventsError;
      for (const event of events ?? []) {
        const list = eventsByApplication.get(event.application_id) ?? [];
        list.push({
          id: event.id,
          fromStatus: event.from_status,
          toStatus: event.to_status,
          note: event.note,
          actorRole: event.actor_role,
          createdAt: event.created_at,
        });
        eventsByApplication.set(event.application_id, list);
      }
    }

    return NextResponse.json({
      applications: applications.map((application) => ({
        ...application,
        events: eventsByApplication.get(application.id) ?? [],
      })),
    });
  } catch (error) {
    console.error("Candidate applications GET", error);
    return NextResponse.json({ error: "Could not load your applications. Check migrations 0015 and 0023." }, { status: 503 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { supabase, user, response } = await candidateContext();
    if (response) return response;

    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "An application action is required." }, { status: 400 });
    }
    const input = body as { applicationId?: unknown; action?: unknown; coverNote?: unknown };
    if (typeof input.applicationId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.applicationId)) {
      return NextResponse.json({ error: "Choose a valid application." }, { status: 400 });
    }

    if (input.action === "withdraw") {
      const { data, error } = await supabase.rpc("candidate_withdraw_job_application", {
        p_application_id: input.applicationId,
      });
      if (error) {
        const message = error.message.toLowerCase();
        if (message.includes("application not found")) return NextResponse.json({ error: "Application not found." }, { status: 404 });
        if (message.includes("can no longer be withdrawn")) return NextResponse.json({ error: "This application is already at a final stage and cannot be withdrawn." }, { status: 409 });
        throw error;
      }
      return NextResponse.json(data);
    }

    if (input.action === "reapply") {
      if (input.coverNote !== undefined && typeof input.coverNote !== "string") {
        return NextResponse.json({ error: "Cover note must be text." }, { status: 400 });
      }
      const coverNote = typeof input.coverNote === "string" ? input.coverNote.trim() : "";
      if (coverNote.length > 3000) return NextResponse.json({ error: "Cover note must be 3,000 characters or fewer." }, { status: 400 });
      const { data, error } = await supabase.rpc("candidate_reapply_job_application", {
        p_application_id: input.applicationId,
        p_cover_note: coverNote,
      });
      if (error) {
        const message = error.message.toLowerCase();
        if (message.includes("application not found")) return NextResponse.json({ error: "Application not found." }, { status: 404 });
        if (message.includes("no longer accepting")) return NextResponse.json({ error: "This job is closed and is no longer accepting applications." }, { status: 409 });
        if (message.includes("only a withdrawn")) return NextResponse.json({ error: "Only a withdrawn application can be submitted again." }, { status: 409 });
        throw error;
      }
      return NextResponse.json(data);
    }

    return NextResponse.json({ error: "Choose withdraw or reapply." }, { status: 400 });
  } catch (error) {
    console.error("Candidate applications PATCH", error);
    return NextResponse.json({ error: "Could not update your application. Check that migration 0027 is applied." }, { status: 503 });
  }
}
