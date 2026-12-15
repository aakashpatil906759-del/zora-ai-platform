import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role !== "candidate") return NextResponse.json({ error: "Candidate access required." }, { status: 403 });

    const { data, error: queryError } = await supabase.from("job_applications")
      .select("id,status,cover_note,created_at,status_updated_at,jobs(id,title,role_family,location,workplace_type,employment_type)")
      .eq("candidate_id", user.id).order("created_at", { ascending: false });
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
