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

export async function GET(request: Request) {
  try {
    const { supabase, user, role, response } = await getContext();
    if (response) return response;
    const column = role === "candidate" ? "candidate_id" : "employer_id";
    const params = new URL(request.url).searchParams;
    const applicationId = params.get("applicationId");
    let query = supabase.from("job_interviews")
      .select("id,application_id,job_id,starts_at,duration_minutes,timezone,meeting_url,message,response_note,status,created_at,jobs(title,role_family,location)")
      .eq(column, user!.id)
      .order("starts_at", { ascending: true }).limit(100);
    if (applicationId) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(applicationId)) {
        return NextResponse.json({ error: "Invalid application." }, { status: 400 });
      }
      query = query.eq("application_id", applicationId);
    }
    const { data, error } = await query;
    if (error) throw error;
    return NextResponse.json({ interviews: data ?? [] });
  } catch (error) {
    console.error("Interviews GET", error);
    return NextResponse.json({ error: "Could not load interviews. Check that migration 0016 is applied." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, role, response } = await getContext();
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
    const { data, error } = await supabase.rpc("employer_schedule_interview", {
      p_application_id: applicationId,
      p_starts_at: date.toISOString(),
      p_duration_minutes: Number(durationMinutes),
      p_timezone: timezone,
      p_meeting_url: meetingUrl.trim(),
      p_message: typeof message === "string" ? message.trim() : "",
    });
    if (error) {
      if (error.code === "23505") return NextResponse.json({ error: "An interview has already been proposed for this application." }, { status: 409 });
      if (error.message.toLowerCase().includes("verification")) return NextResponse.json({ error: "Company verification is required." }, { status: 403 });
      if (error.message.toLowerCase().includes("application")) return NextResponse.json({ error: "Only shortlisted applications owned by your company can receive interview invitations." }, { status: 400 });
      console.error(error.message);
      return NextResponse.json({ error: "Could not schedule interview." }, { status: 400 });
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
    if (role === "employer" && body.status === "reschedule") {
      const { startsAt, durationMinutes, timezone, meetingUrl, message } = body as {
        startsAt?: unknown; durationMinutes?: unknown; timezone?: unknown; meetingUrl?: unknown; message?: unknown;
      };
      if (typeof startsAt !== "string" || !Number.isFinite(new Date(startsAt).getTime()) ||
          ![15,30,45,60,90].includes(Number(durationMinutes)) ||
          typeof timezone !== "string" || timezone.length < 3 || timezone.length > 80 ||
          typeof meetingUrl !== "string" || meetingUrl.length > 2000 ||
          (typeof message !== "string" || message.length > 2000)) {
        return NextResponse.json({ error: "Provide a valid new date, duration, timezone and interview details." }, { status: 400 });
      }
      if (new Date(startsAt).getTime() < Date.now() + 5 * 60 * 1000) {
        return NextResponse.json({ error: "Choose a new interview time at least five minutes in the future." }, { status: 400 });
      }
      const { data, error } = await supabase.rpc("employer_reschedule_interview", {
        p_interview_id: body.interviewId,
        p_starts_at: new Date(startsAt).toISOString(),
        p_duration_minutes: Number(durationMinutes),
        p_timezone: timezone,
        p_meeting_url: meetingUrl.trim(),
        p_message: message.trim(),
      });
      if (error) {
        const lower = error.message.toLowerCase();
        if (lower.includes("verification")) return NextResponse.json({ error: "Company verification is required." }, { status: 403 });
        if (lower.includes("not found")) return NextResponse.json({ error: "Interview not found." }, { status: 404 });
        if (lower.includes("rescheduled")) return NextResponse.json({ error: "This interview can no longer be rescheduled." }, { status: 409 });
        if (lower.includes("function") || lower.includes("schema cache")) return NextResponse.json({ error: "Apply migration 0030 to enable interview rescheduling." }, { status: 503 });
        console.error("Interview reschedule:", error.message);
        return NextResponse.json({ error: "Could not reschedule interview." }, { status: 400 });
      }
      return NextResponse.json({ interview: data });
    }
    if (role === "employer" && body.status !== "cancelled") {
      return NextResponse.json({ error: "Employers can cancel or reschedule an interview." }, { status: 400 });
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
