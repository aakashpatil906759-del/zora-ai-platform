import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

async function requireCandidate() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return { supabase, response: NextResponse.json({ error: "Please sign in to access assessments." }, { status: 401 }) };
  const { data: profile } = await supabase.from("profiles").select("role").eq("id", user.id).maybeSingle();
  if (profile?.role !== "candidate") return { supabase, response: NextResponse.json({ error: "Candidate access is required." }, { status: 403 }) };
  return { supabase, response: null };
}

export async function GET() {
  try {
    const { supabase, response } = await requireCandidate();
    if (response) return response;
    const { data, error } = await supabase.rpc("get_python_backend_assessment");
    if (error) {
      console.error("Assessment load failed:", error.message);
      return NextResponse.json({ error: "Assessment is not available. Apply Supabase migration 0006 and try again." }, { status: 503 });
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error("Assessment route error:", error);
    return NextResponse.json({ error: "Unable to load the assessment right now." }, { status: 500 });
  }
}

export async function POST() {
  try {
    const { supabase, response } = await requireCandidate();
    if (response) return response;
    const { data, error } = await supabase.rpc("start_python_backend_assessment");
    if (error) {
      console.error("Assessment start failed:", error.message);
      return NextResponse.json({ error: "Could not start the assessment. Refresh and try again." }, { status: 400 });
    }
    return NextResponse.json(data);
  } catch (error) {
    console.error("Assessment start route error:", error);
    return NextResponse.json({ error: "Unable to start the assessment right now." }, { status: 500 });
  }
}
