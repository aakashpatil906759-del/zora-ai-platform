import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function candidateContext() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase, response: NextResponse.json({ error: "Please sign in." }, { status: 401 }) };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "candidate") return { supabase, response: NextResponse.json({ error: "Candidate access required." }, { status: 403 }) };
  return { supabase, response: null };
}
const validSlug = (value: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 80;

export async function GET(request: Request) {
  try {
    const { supabase, response } = await candidateContext();
    if (response) return response;
    const slug = new URL(request.url).searchParams.get("slug")?.trim() ?? "";
    if (!validSlug(slug)) return NextResponse.json({ error: "Choose a valid role assessment." }, { status: 400 });
    const { data, error } = await supabase.rpc("get_role_work_sample", { p_role_slug: slug });
    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("not available")) return NextResponse.json({ error: "This role assessment is not available yet." }, { status: 404 });
      if (message.includes("function") || message.includes("schema cache")) return NextResponse.json({ error: "Apply migration 0028 to enable these role assessments." }, { status: 503 });
      throw error;
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error("Role work sample GET:", error);
    return NextResponse.json({ error: "Could not load this role assessment." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { supabase, response } = await candidateContext();
    if (response) return response;
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof (body as { slug?: unknown }).slug !== "string") {
      return NextResponse.json({ error: "Choose a role assessment." }, { status: 400 });
    }
    const slug = (body as { slug: string }).slug.trim();
    if (!validSlug(slug)) return NextResponse.json({ error: "Choose a valid role assessment." }, { status: 400 });
    const { data, error } = await supabase.rpc("start_role_work_sample", { p_role_slug: slug });
    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("awaiting review") || message.includes("already qualified")) return NextResponse.json({ error: "This role assessment is awaiting review or already qualified." }, { status: 409 });
      if (message.includes("not available")) return NextResponse.json({ error: "This role assessment is not available yet." }, { status: 404 });
      if (message.includes("function") || message.includes("schema cache")) return NextResponse.json({ error: "Apply migration 0028 to enable these role assessments." }, { status: 503 });
      console.error("Role work sample start:", error.message);
      return NextResponse.json({ error: "Could not start the assessment." }, { status: 400 });
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error("Role work sample POST:", error);
    return NextResponse.json({ error: "Could not start the assessment." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const { supabase, response } = await candidateContext();
    if (response) return response;
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ error: "Submission data is required." }, { status: 400 });
    const input = body as { slug?: unknown; attemptId?: unknown; answers?: unknown };
    if (typeof input.slug !== "string" || !validSlug(input.slug) || typeof input.attemptId !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.attemptId)) {
      return NextResponse.json({ error: "Invalid assessment attempt." }, { status: 400 });
    }
    if (!input.answers || typeof input.answers !== "object" || Array.isArray(input.answers)) return NextResponse.json({ error: "Answers must be a work-sample response map." }, { status: 400 });
    const entries = Object.entries(input.answers as Record<string, unknown>);
    if (entries.length < 2 || entries.length > 8 || entries.some(([, value]) => typeof value !== "string" || value.trim().length < 40 || value.length > 8000)) {
      return NextResponse.json({ error: "Complete each work sample with a response of 40–8,000 characters." }, { status: 400 });
    }
    const { data, error } = await supabase.rpc("submit_role_work_sample", {
      p_role_slug: input.slug, p_attempt_id: input.attemptId, p_answers: input.answers,
    });
    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("expired")) return NextResponse.json({ error: "Your assessment time has expired." }, { status: 409 });
      if (message.includes("attempt not found")) return NextResponse.json({ error: "Assessment attempt not found." }, { status: 404 });
      console.error("Role work sample submit:", error.message);
      return NextResponse.json({ error: "Your submission could not be accepted. Refresh and check the attempt status." }, { status: 400 });
    }
    if ((data as { status?: string } | null)?.status === "expired") return NextResponse.json({ error: "Your assessment time expired before submission." }, { status: 409 });
    return NextResponse.json(data);
  } catch (error) {
    console.error("Role work sample PATCH:", error);
    return NextResponse.json({ error: "Could not submit the assessment." }, { status: 500 });
  }
}
