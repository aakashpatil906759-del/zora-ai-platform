import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function getContext() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null, role: null, response: NextResponse.json({ error: "Please sign in." }, { status: 401 }) };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "candidate" && profile?.role !== "employer") return { supabase, user: null, role: null, response: NextResponse.json({ error: "Candidate or employer access required." }, { status: 403 }) };
  return { supabase, user, role: profile.role as "candidate" | "employer", response: null };
}

export async function GET() {
  try {
    const { supabase, user, role, response } = await getContext();
    if (response) return response;
    const column = role === "candidate" ? "candidate_id" : "employer_id";
    const { data, error } = await supabase.from("job_interviews")
      .select("id,application_id,job_id,starts_at,duration_minutes,timezone,meeting_url,message,response_note,status,created_at,jobs(title,role_family,location)")
      .eq(column === "candidate_id" ? "candidate_id" : "employer_id", user!.id)
      .order("starts_at", { ascending: true }).limit(100);
    if (error) throw error;
    return NextResponse.json({ interviews: data ?? [] });
  } catch (error) {
    console.error("Interviews GET", error);
    return NextResponse.json({ error: "Could not load interviews. Check that migration 0016 is applied." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, user, role, response } = await getContext();
    if (response) return response;
    if (role !== "employer") return NextResponse.json({ error: "Only employers can propose interviews." }, { status: 403 });
    const body = await request.json() as Record<string, unknown>;
    const { applicationId, startsAt, durationMinutes, timezone, meetingUrl, message } = body;
    if (typeof applicationId !== "string" || typeof startsAt !== "string" ||
        ![15, 30, 45, 60, 90].includes(Number(durationMinutes)) ||
        (typeof meetingUrl !== "string" || meetingUrl.length > 2000) ||
        (typeof message === "string" && message.length > 2000) ||
        (typeof timezone !== "string" || timezone.length < 3 || timezone.length > 80)) {
      return NextResponse.json({ error: "Provide a valid application, future date, duration and timezone." }, { status: 400 });
    }
    const date = new Date(startsAt);
    if (!Number.isFinite(date.getTime()) || date.getTime() < Date.now() + 5 * 60 * 1000) {
      return NextResponse.json({ error: "Choose an interview time at least five minutes in the future." }, { status: 400 });
    }
    const { data: application, error: appError } = await supabase.from("job_applications")
      .select("id,job_id,candidate_id,status").eq("id", applicationId).maybeSingle();
    if (appError || !application || !["shortlisted", "interview"].includes(application.status)) {
      return NextResponse.json({ error: "Only shortlisted candidates can be invited to interview." }, { status: 400 });
    }
    const { data: job } = await supabase.from("jobs").select("id").eq("id", application.job_id).eq("employer_id", user!.id).maybeSingle();
    if (!job) return NextResponse.json({ error: "This application does not belong to your company." }, { status: 403 });
    const { data, error } = await supabase.from("job_interviews").insert({
      application_id: application.id, job_id: application.job_id, employer_id: user!.id,
      candidate_id: application.candidate_id, starts_at: date.toISOString(),
      duration_minutes: Number(durationMinutes), timezone, meeting_url: meetingUrl.trim(),
      message: typeof message === "string" ? message.trim() : "", status: "pending",
    }).select("id,status,starts_at").single();
    if (error) {
      if (error.code === "23505") return NextResponse.json({ error: "An interview has already been proposed for this application." }, { status: 409 });
      if (error.code === "42501") return NextResponse.json({ error: "Company verification is required to schedule interviews." }, { status: 403 });
      throw error;
    }
    return NextResponse.json({ interview: data }, { status: 201 });
  } catch (error) {
    console.error("Interviews POST", error);
    return NextResponse.json({ error: "Could not schedule interview." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { supabase, user, role, response } = await getContext();
    if (response) return response;
    const body = await request.json() as { interviewId?: unknown; status?: unknown; responseNote?: unknown };
    if (typeof body.interviewId !== "string") return NextResponse.json({ error: "Interview ID is required." }, { status: 400 });
    if (role === "candidate" && (body.status !== "accepted" && body.status !== "declined")) {
      return NextResponse.json({ error: "Choose accept or decline." }, { status: 400 });
    }
    if (role === "employer" && body.status !== "cancelled") {
      return NextResponse.json({ error: "Employers can only cancel a pending interview." }, { status: 400 });
    }
    if (typeof body.responseNote === "string" && body.responseNote.length > 1000) return NextResponse.json({ error: "Response note is too long." }, { status: 400 });
    const update: Record<string, unknown> = { status: body.status, updated_at: new Date().toISOString() };
    if (role === "candidate") {
      update.response_note = typeof body.responseNote === "string" ? body.responseNote.trim() : "";
      update.responded_at = new Date().toISOString();
    }
    const { data, error } = await supabase.from("job_interviews").update(update)
      .eq("id", body.interviewId).eq(role === "candidate" ? "candidate_id" : "employer_id", user!.id)
      .eq("status", "pending").select("id,status").maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Pending interview not found or you do not have permission." }, { status: 404 });
    return NextResponse.json({ interview: data });
  } catch (error) {
    console.error("Interviews PATCH", error);
    return NextResponse.json({ error: "Could not update interview response." }, { status: 500 });
  }
}
