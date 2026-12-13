import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function employerContext() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase, user: null, response: NextResponse.json({ error: "Please sign in." }, { status: 401 }) };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "employer") return { supabase, user: null, response: NextResponse.json({ error: "Employer access required." }, { status: 403 }) };
  const { data: employer } = await supabase.from("employer_profiles").select("verification_status").eq("user_id", user.id).maybeSingle();
  if (employer?.verification_status !== "verified") return { supabase, user: null, response: NextResponse.json({ error: "Company verification must be approved before creating or managing jobs." }, { status: 403 }) };
  return { supabase, user, response: null };
}

export async function GET() {
  try {
    const { supabase, user, response } = await employerContext();
    if (response) return response;
    const { data, error } = await supabase.from("jobs").select("id,title,role_family,employment_type,workplace_type,location,description,requirements,salary_min,salary_max,status,published_at,created_at").eq("employer_id", user!.id).order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json({ jobs: data ?? [] });
  } catch (error) {
    console.error("Employer jobs GET", error);
    return NextResponse.json({ error: "Could not load jobs. Apply migration 0011 and retry." }, { status: 503 });
  }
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
    if (!["full_time", "contract"].includes(String(employmentType))) return NextResponse.json({ error: "Choose full-time or contract." }, { status: 400 });
    if (!["remote", "hybrid", "onsite"].includes(String(workplaceType))) return NextResponse.json({ error: "Choose remote, hybrid or onsite." }, { status: 400 });
    if (location.length < 2 || location.length > 120) return NextResponse.json({ error: "Enter a job location." }, { status: 400 });
    if (description.length < 80 || description.length > 10000) return NextResponse.json({ error: "Job description must be 80–10,000 characters." }, { status: 400 });
    if ((salaryMin !== null && (!Number.isSafeInteger(salaryMin) || salaryMin < 0)) || (salaryMax !== null && (!Number.isSafeInteger(salaryMax) || salaryMax < 0)) || (salaryMin !== null && salaryMax !== null && salaryMax < salaryMin)) return NextResponse.json({ error: "Enter a valid annual salary range in INR." }, { status: 400 });
    const { data: company } = await supabase.from("employer_profiles").select("legal_company_name,company_name").eq("user_id", user!.id).maybeSingle();
    const companyName = company?.legal_company_name || company?.company_name || "Verified employer";
    const { data, error } = await supabase.from("jobs").insert({ employer_id: user!.id, employer_company_name: companyName, title, role_family: roleFamily.trim(), employment_type: employmentType, workplace_type: workplaceType, location, description, requirements, salary_min: salaryMin, salary_max: salaryMax, status: input.publish === true ? "published" : "draft", published_at: input.publish === true ? new Date().toISOString() : null }).select("id,title,status").single();
    if (error) throw error;
    return NextResponse.json({ job: data }, { status: 201 });
  } catch (error) {
    console.error("Employer jobs POST", error);
    return NextResponse.json({ error: "Could not save this job. Check the details and database migration." }, { status: 500 });
  }
}
