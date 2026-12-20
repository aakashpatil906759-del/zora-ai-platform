import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || profile?.role !== "employer") {
      return NextResponse.json({ error: "Employer access required." }, { status: 403 });
    }

    const { data: employer } = await supabase
      .from("employer_profiles")
      .select("verification_status")
      .eq("user_id", user.id)
      .maybeSingle();

    if (employer?.verification_status !== "verified") {
      return NextResponse.json({
        error: "Company verification is required before searching qualified talent.",
      }, { status: 403 });
    }

    const params = new URL(request.url).searchParams;
    const jobId = (params.get("jobId") ?? "").trim();
    if (!jobId) {
      const { data, error } = await supabase
        .from("jobs")
        .select("id,title,role_family,location,requirements,published_at")
        .eq("employer_id", user.id)
        .eq("status", "published")
        .order("published_at", { ascending: false });

      if (error) throw error;
      return NextResponse.json({ jobs: data ?? [] });
    }

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(jobId)) {
      return NextResponse.json({ error: "Choose a valid published job." }, { status: 400 });
    }

    const query = (params.get("q") ?? "").trim().slice(0, 100);
    const city = (params.get("city") ?? "").trim().slice(0, 80);
    const { data, error } = await supabase.rpc("search_qualified_candidates", {
      p_job_id: jobId,
      p_query: query || null,
      p_city: city || null,
      p_limit: 30,
    });

    if (error) {
      const message = error.message.toLowerCase();
      if (message.includes("verification")) {
        return NextResponse.json({ error: "Company verification is required before talent discovery." }, { status: 403 });
      }
      if (message.includes("employer access")) {
        return NextResponse.json({ error: "Employer access required." }, { status: 403 });
      }
      if (message.includes("published job")) {
        return NextResponse.json({ error: "That published job could not be found in your workspace." }, { status: 404 });
      }
      if (message.includes("search_qualified_candidates") || message.includes("schema cache") || message.includes("function")) {
        return NextResponse.json({
          error: "Qualified talent discovery is not configured yet. Apply migration 0025 and retry.",
        }, { status: 503 });
      }
      console.error("Qualified talent discovery RPC:", error.message);
      return NextResponse.json({ error: "Could not search qualified candidates." }, { status: 500 });
    }

    const result = (data ?? { candidates: [], count: 0 }) as {
      candidates?: Array<Record<string, unknown>>;
      [key: string]: unknown;
    };
    const { data: introductions, error: introductionError } = await supabase.rpc(
      "employer_list_candidate_introductions",
      { p_job_id: jobId }
    );
    if (introductionError) {
      const message = introductionError.message.toLowerCase();
      if (message.includes("employer_list_candidate_introductions") || message.includes("schema cache") || message.includes("function")) {
        return NextResponse.json({
          error: "Candidate introductions are not configured yet. Apply migration 0029 and retry.",
        }, { status: 503 });
      }
      console.error("Employer introduction statuses:", introductionError.message);
      return NextResponse.json({ error: "Could not load introduction request statuses." }, { status: 500 });
    }

    const requestRows = (introductions as { requests?: Array<{
      requestId: string;
      candidateId: string;
      status: "pending" | "accepted" | "declined" | "revoked";
      contactEmail: string | null;
    }> } | null)?.requests ?? [];
    const requestByCandidate = new Map(requestRows.map(item => [item.candidateId, item]));
    const candidates = (result.candidates ?? []).map(candidate => {
      const request = requestByCandidate.get(String(candidate.candidateId));
      return {
        ...candidate,
        contactRequestId: request?.requestId ?? null,
        contactRequestStatus: request?.status ?? null,
        contactEmail: request?.status === "accepted" ? request.contactEmail : null,
      };
    });
    return NextResponse.json({ ...result, candidates });
  } catch (error) {
    console.error("Qualified talent discovery GET:", error);
    return NextResponse.json({ error: "Could not load qualified talent." }, { status: 500 });
  }
}
