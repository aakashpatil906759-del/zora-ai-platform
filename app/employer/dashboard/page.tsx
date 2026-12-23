import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { EmployerVerificationForm } from "@/components/employer/verification-form";
import { EmployerJobsManager } from "@/components/employer/jobs-manager";
import { EmployerAIExpertDiscovery } from "@/components/employer/ai-expert-discovery";
import { EmployerTalentDiscovery } from "@/components/employer/talent-discovery";
import { requireRole } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

export default async function EmployerDashboardPage() {
  const profile = await requireRole("employer");
  const supabase = await createClient();
  const [{ data }, jobs] = await Promise.all([
    supabase.from("employer_profiles").select("legal_company_name,business_email,website,industry,company_size,gstin,verification_status,verification_notes,verification_document_path").eq("user_id", profile.id).maybeSingle(),
    supabase.from("jobs").select("status").eq("employer_id", profile.id),
  ]);
  let documentUrl: string | null = null;
  if (data?.verification_document_path) {
    const { data: signed } = await supabase.storage.from("employer-verification-docs").createSignedUrl(data.verification_document_path, 300);
    documentUrl = signed?.signedUrl ?? null;
  }
  const status = data?.verification_status ?? "pending";
  const label = status === "verified" ? "Verified" : status === "under_review" ? "Under review" : status === "rejected" ? "Changes requested" : "Verification needed";
  return <DashboardShell profile={profile} role="employer" title="Employer overview">
    <div className="workspace-banner"><div><span className="eyebrow">EMPLOYER WORKSPACE</span><h1>Welcome, {profile.full_name.split(" ")[0]}.</h1>
      <p>Manage job openings, review applications and make informed hiring decisions.</p>
      <div className="actions"><a href="#jobs" className="button button-primary">Manage jobs →</a><a href="#talent" className="button button-secondary">Explore talent</a><Link href="/pilot/guide" className="button button-secondary">Pilot walkthrough</Link></div>
      </div><div className="banner-art" aria-hidden="true"><span>✳</span></div></div>
    <div className="stats-grid workspace-stats">
      <div className="stat-card"><span>Company status</span><strong>{label}</strong></div>
      <div className="stat-card"><span>Published jobs</span><strong>{jobs.error ? "—" : jobs.data.filter(j => j.status === "published").length}</strong></div>
      <div className="stat-card"><span>Draft jobs</span><strong>{jobs.error ? "—" : jobs.data.filter(j => j.status === "draft").length}</strong></div>
      <div className="stat-card"><span>Closed jobs</span><strong>{jobs.error ? "—" : jobs.data.filter(j => j.status === "closed").length}</strong></div>
    </div>
    <section className="panel employer-verification-panel" id="company"><EmployerVerificationForm userId={profile.id} initial={data} documentUrl={documentUrl} /></section>
    <section className="panel employer-verification-panel" id="jobs">
      {status === "verified" ? <EmployerJobsManager /> : <><h3>Job publishing</h3><div className="empty-state">Your company must be approved by a Zora administrator before you can create or publish jobs.</div></>}
    </section>
    <section className="panel" id="talent">
      {status === "verified" ? <><EmployerTalentDiscovery /><details className="legacy-track-discovery"><summary>AI Training &amp; Evaluation Specialist · role track</summary><EmployerAIExpertDiscovery /></details></> : <><h3>Find qualified talent</h3><div className="empty-state">Company verification is required before searching the candidate directory.</div></>}
    </section>
    <p className="muted">Open a job to review applications, schedule interviews and update hiring stages. <Link href="/employer/dashboard#jobs" className="text-link">Job workspace ↑</Link></p>
  </DashboardShell>;
}
