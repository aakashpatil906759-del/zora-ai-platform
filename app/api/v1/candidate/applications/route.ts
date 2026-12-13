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
    return NextResponse.json({ applications: data ?? [] });
  } catch (error) {
    console.error("Candidate applications GET", error);
    return NextResponse.json({ error: "Could not load your applications." }, { status: 500 });
  }
}
