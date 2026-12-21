import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { missingInterviewSettingsColumn, parseInterviewSettings } from "@/lib/job-interview-v2";

async function employerContext() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null, response: NextResponse.json({ error: "Please sign in." }, { status: 401 }) };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "employer") return { supabase, user: null, response: NextResponse.json({ error: "Employer access required." }, { status: 403 }) };
  const { data: employer } = await supabase.from("employer_profiles").select("verification_status").eq("user_id", user.id).maybeSingle();
  if (employer?.verification_status !== "verified") return { supabase, user: null, response: NextResponse.json({ error: "Company verification is required to manage jobs." }, { status: 403 }) };
  return { supabase, user, response: null };
}

export async function GET() {
  try {
    const { supabase, user, response } = await employerContext();
    if (response) return response;
    const { data, error } = await supabase.from("jobs")
      .select("id,title,role_family,employment_type,workplace_type,location,description,requirements,salary_min,salary_max,status,published_at,created_at")
      .eq("employer_id", user!.id).order("created_at", { ascending: false });
    if (error) throw error;
    const settings = await supabase.from("jobs").select("id,interview_settings").eq("employer_id", user!.id);
    if (settings.error && !missingInterviewSettingsColumn(settings.error)) throw settings.error;
    const byId = new Map((settings.data ?? []).map(row => [row.id, row.interview_settings]));
    return NextResponse.json({ jobs: (data ?? []).map(job => ({ ...job, interview_settings: byId.get(job.id) })), interviewSettingsAvailable: !settings.error });
  } catch { return NextResponse.json({ error: "Could not load jobs. Check the database configuration." }, { status: 503 }); }
}

export async function POST(request: Request) {
  try {
    const { supabase, user, response } = await employerContext();
    if (response) return response;
    const body: unknown = await request.json();
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Job details are required." }, { status: 400 });
    const input = body as Record<string, unknown>;
    const title = typeof input.title === "string" ? input.title.trim() : "";
    const roleFamily = input.roleFamily;
    const employmentType = input.employmentType;
    const workplaceType = input.workplaceType;
    const location = typeof input.location === "string" ? input.location.trim() : "";
    const description = typeof input.description === "string" ? input.description.trim() : "";
    const requirements = Array.isArray(input.requirements) ? input.requirements.filter((x): x is string => typeof x === "string").map(x => x.trim()).filter(Boolean).slice(0, 20) : [];
    const salaryMin = input.salaryMin === "" || input.salaryMin == null ? null : Number(input.salaryMin);
    const salaryMax = input.salaryMax === "" || input.salaryMax == null ? null : Number(input.salaryMax);
    if (title.length < 5 || title.length > 140) return NextResponse.json({ error: "Job title must be 5–140 characters." }, { status: 400 });
    if (typeof roleFamily !== "string" || roleFamily.trim().length < 2 || roleFamily.trim().length > 100) return NextResponse.json({ error: "Choose a valid role family." }, { status: 400 });
    if (!["full_time", "contract"].includes(String(employmentType)) || !["remote", "hybrid", "onsite"].includes(String(workplaceType))) return NextResponse.json({ error: "Choose a valid employment and workplace type." }, { status: 400 });
    if (location.length < 2 || location.length > 120 || description.length < 80 || description.length > 10000) return NextResponse.json({ error: "Enter a location and a description of 80–10,000 characters." }, { status: 400 });
    if ((salaryMin !== null && (!Number.isSafeInteger(salaryMin) || salaryMin < 0)) || (salaryMax !== null && (!Number.isSafeInteger(salaryMax) || salaryMax < 0)) || (salaryMin !== null && salaryMax !== null && salaryMax < salaryMin)) return NextResponse.json({ error: "Enter a valid annual salary range in INR." }, { status: 400 });
    const interviewSettings = input.interviewSettings === undefined ? undefined : parseInterviewSettings(input.interviewSettings);
    if (interviewSettings === null) return NextResponse.json({ error: "Choose a valid interview length, difficulty and at least one focus area." }, { status: 400 });
    const details = { title, role_family: roleFamily.trim(), employment_type: employmentType, workplace_type: workplaceType, location, description, requirements, salary_min: salaryMin, salary_max: salaryMax, ...(interviewSettings ? { interview_settings: interviewSettings } : {}), updated_at: new Date().toISOString() };
    if (typeof input.jobId === "string") {
      const { data: current } = await supabase.from("jobs").select("id,status,published_at").eq("id", input.jobId).eq("employer_id", user!.id).maybeSingle();
      if (!current) return NextResponse.json({ error: "Job not found." }, { status: 404 });
      const status = input.publish === true ? "published" : current.status;
      const { data, error } = await supabase.from("jobs").update({ ...details, status, published_at: status === "published" ? current.published_at ?? new Date().toISOString() : current.published_at })
        .eq("id", current.id).eq("employer_id", user!.id).select("id,title,status").single();
      if (error) throw error;
      return NextResponse.json({ job: data });
    }
    const { data: company } = await supabase.from("employer_profiles").select("legal_company_name,company_name").eq("user_id", user!.id).maybeSingle();
    const { data, error } = await supabase.from("jobs").insert({ ...details, employer_id: user!.id,
      employer_company_name: company?.legal_company_name || company?.company_name || "Verified employer",
      status: input.publish === true ? "published" : "draft", published_at: input.publish === true ? new Date().toISOString() : null,
    }).select("id,title,status").single();
    if (error) throw error;
    return NextResponse.json({ job: data }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && missingInterviewSettingsColumn(error)) return NextResponse.json({ error: "Apply migration 0031 to save interview settings." }, { status: 503 });
    return NextResponse.json({ error: "Could not save the job. Check the details and database configuration." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { supabase, user, response } = await employerContext();
    if (response) return response;
    const body = await request.json() as { jobId?: unknown; status?: unknown };
    if (typeof body.jobId !== "string" || body.status !== "closed") return NextResponse.json({ error: "Choose a job to close." }, { status: 400 });
    const { data, error } = await supabase.from("jobs").update({ status: "closed", updated_at: new Date().toISOString() })
      .eq("id", body.jobId).eq("employer_id", user!.id).eq("status", "published").select("id,title,status").maybeSingle();
    if (error) throw error;
    if (!data) return NextResponse.json({ error: "Published job not found." }, { status: 404 });
    return NextResponse.json({ job: data });
  } catch { return NextResponse.json({ error: "Could not close the job." }, { status: 500 }); }
}
