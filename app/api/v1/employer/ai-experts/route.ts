import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

    const params = new URL(request.url).searchParams;
    const query = (params.get("q") ?? "").trim().slice(0, 100);
    const city = (params.get("city") ?? "").trim().slice(0, 80);
    const { data, error } = await supabase.rpc("search_discoverable_ai_experts", {
      p_query: query || null,
      p_city: city || null,
      p_limit: 30,
    });
    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("verification")) return NextResponse.json({ error: "Company verification is required before viewing qualified talent." }, { status: 403 });
      if (message.includes("employer access")) return NextResponse.json({ error: "Employer access required." }, { status: 403 });
      if (message.includes("function") || message.includes("schema cache")) return NextResponse.json({ error: "Talent discovery is not configured yet. Apply migration 0014 and retry." }, { status: 503 });
      console.error("AI expert discovery:", error.message);
      return NextResponse.json({ error: "Could not search qualified AI experts." }, { status: 500 });
    }
    return NextResponse.json(data ?? { candidates: [], count: 0 });
  } catch (error) {
    console.error("AI expert discovery GET", error);
    return NextResponse.json({ error: "Could not search qualified AI experts." }, { status: 500 });
  }
}
