import { DashboardShell } from "@/components/dashboard-shell";
import { EmployerVerificationForm } from "@/components/employer/verification-form";
import { EmployerJobsManager } from "@/components/employer/jobs-manager";
import { EmployerAIExpertDiscovery } from "@/components/employer/ai-expert-discovery";
import { requireRole } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

export default async function EmployerDashboardPage() {
  const profile = await requireRole("employer");
  const supabase = await createClient();
  const { data } = await supabase.from("employer_profiles")
    .select("legal_company_name,business_email,website,industry,company_size,gstin,verification_status,verification_notes,verification_document_path")
    .eq("user_id", profile.id).maybeSingle();

  let documentUrl: string | null = null;
  if (data?.verification_document_path) {
    const { data: signed } = await supabase.storage.from("employer-verification-docs")
      .createSignedUrl(data.verification_document_path, 300);
    documentUrl = signed?.signedUrl ?? null;
  }

  const status = data?.verification_status ?? "pending";
  const label = status === "verified" ? "Verified" : status === "under_review" ? "Under review" : status === "rejected" ? "Changes requested" : "Verification needed";

  return (
    <DashboardShell profile={profile} role="employer" title="Employer overview">
      <div className="page-title">
        <div><h1>Welcome, {profile.full_name.split(" ")[0]}.</h1><p>Find proven talent through practical assessments, not resumes alone.</p></div>
        <span className={status === "verified" ? "pill pill-green" : "pill pill-amber"}>{label}</span>
      </div>
      <div className="notice"><span aria-hidden="true">◆</span><div><strong>Verified employers only</strong><br/>Job publishing and private candidate discovery remain locked until administrator verification. Candidate profiles appear only after qualification and explicit discovery opt-in.</div></div>
      <div className="stats-grid">
        <div className="stat-card"><span>Company status</span><strong>{label}</strong></div>
        <div className="stat-card"><span>Active jobs</span><strong>0</strong></div>
        <div className="stat-card"><span>Applications</span><strong>0</strong></div>
      </div>
      <section className="panel employer-verification-panel" id="company">
        <EmployerVerificationForm userId={profile.id} initial={data} documentUrl={documentUrl}/>
      </section>
      <section className="panel employer-verification-panel" id="jobs">
        {status === "verified" ? <EmployerJobsManager/> : <><h3>Job publishing is locked</h3><div className="empty-state">Your company must be approved by a Zora administrator before you can create or publish jobs.</div></>}
      </section>
      <section className="panel" id="talent">
        {status === "verified" ? <EmployerAIExpertDiscovery/> : <><h3>Find qualified AI experts</h3><div className="empty-state">Company verification is required before searching the candidate directory. Candidate consent and a human-reviewed qualification are also required for every result.</div></>}
      </section>
    </DashboardShell>
  );
}
