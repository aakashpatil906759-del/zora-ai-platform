import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role !== "candidate") return NextResponse.json({ error: "Candidate access required." }, { status: 403 });
    const params = new URL(request.url).searchParams;
    const q = (params.get("q") ?? "").trim().replace(/[^a-zA-Z0-9 ._+-]/g, " ").slice(0, 100);
    const location = (params.get("location") ?? "").trim().slice(0, 80);
    let query = supabase.from("jobs").select("id,title,role_family,employment_type,workplace_type,location,description,requirements,salary_min,salary_max,published_at,employer_company_name")
      .eq("status", "published").order("published_at", { ascending: false }).limit(50);
    if (location) query = query.ilike("location", `%${location}%`);
    if (q) query = query.or(`title.ilike.%${q}%,role_family.ilike.%${q}%,description.ilike.%${q}%`);
    const { data, error } = await query;
    if (error) throw error;
    const jobs = (data ?? []).map(({ employer_company_name, ...job }) => ({ ...job, companyName: employer_company_name || "Verified employer" }));
    const { data: applications, error: applicationError } = await supabase.from("job_applications").select("job_id").eq("candidate_id", user.id);
    if (applicationError) throw applicationError;
    return NextResponse.json({ jobs, appliedJobIds: (applications ?? []).map(item => item.job_id) });
  } catch (error) {
    console.error("Candidate jobs GET", error);
    return NextResponse.json({ error: "Could not load jobs." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role !== "candidate") return NextResponse.json({ error: "Candidate access required." }, { status: 403 });
    const body = await request.json() as { jobId?: unknown; coverNote?: unknown; consent?: unknown; shareQualification?: unknown };
    if (typeof body.jobId !== "string" || body.consent !== true || (typeof body.coverNote === "string" && body.coverNote.length > 3000))
      return NextResponse.json({ error: "Confirm consent and provide valid application details." }, { status: 400 });
    const { data, error } = await supabase.from("job_applications").insert({
      job_id: body.jobId, candidate_id: user.id, ...(body.shareQualification === true ? { qualification_sharing_consent_at: new Date().toISOString() } : {}), cover_note: typeof body.coverNote === "string" ? body.coverNote.trim() : "",
    }).select("id,status").single();
    if (error) {
      if (body.shareQualification === true && (error.code === "PGRST204" || error.code === "42703")) return NextResponse.json({ error: "Qualification sharing requires migration 0024. Uncheck sharing to apply without it." }, { status: 503 });
      if (error.code === "23505") return NextResponse.json({ error: "You have already applied to this job." }, { status: 409 });
      throw error;
    }
    return NextResponse.json({ application: data }, { status: 201 });
  } catch (error) {
    console.error("Candidate apply POST", error);
    return NextResponse.json({ error: "Could not submit application. Please check that migration 0015 is applied." }, { status: 500 });
  }
}
