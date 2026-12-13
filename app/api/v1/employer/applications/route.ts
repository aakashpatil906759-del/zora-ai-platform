import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function context() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null, response: NextResponse.json({ error: "Please sign in." }, { status: 401 }) };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "employer") return { supabase, user: null, response: NextResponse.json({ error: "Employer access required." }, { status: 403 }) };
  const { data: employer } = await supabase.from("employer_profiles").select("verification_status").eq("user_id", user.id).maybeSingle();
  if (employer?.verification_status !== "verified") return { supabase, user: null, response: NextResponse.json({ error: "Company verification is required." }, { status: 403 }) };
  return { supabase, user, response: null };
}
export async function GET(request: Request) {
  try {
    const { supabase, response } = await context();
    if (response) return response;
    const jobId = new URL(request.url).searchParams.get("jobId");
    if (!jobId) return NextResponse.json({ error: "A job ID is required." }, { status: 400 });
    const { data, error } = await supabase.rpc("employer_list_job_applications", { p_job_id: jobId });
    if (error) {
      if (error.message.toLowerCase().includes("job not found")) return NextResponse.json({ error: "Job not found." }, { status: 404 });
      console.error(error.message);
      return NextResponse.json({ error: "Could not load applicants. Apply migration 0015." }, { status: 503 });
    }
    return NextResponse.json(data);
  } catch (error) { console.error(error); return NextResponse.json({ error: "Could not load applicants." }, { status: 500 }); }
}
export async function PATCH(request: Request) {
  try {
    const { supabase, response } = await context();
    if (response) return response;
    const body = await request.json() as { applicationId?: unknown; status?: unknown };
    if (typeof body.applicationId !== "string" || typeof body.status !== "string") return NextResponse.json({ error: "Application and status are required." }, { status: 400 });
    const { data, error } = await supabase.rpc("employer_update_application_status", { p_application_id: body.applicationId, p_status: body.status });
    if (error) {
      console.error(error.message);
      return NextResponse.json({ error: "Could not update application status." }, { status: 400 });
    }
    return NextResponse.json(data);
  } catch (error) { console.error(error); return NextResponse.json({ error: "Could not update applicant." }, { status: 500 }); }
}
