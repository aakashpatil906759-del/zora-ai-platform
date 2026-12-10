import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/lib/auth/guards";

export default async function EmployerDashboardPage() {
  const profile = await requireRole("employer");
  return <DashboardShell profile={profile} role="employer" title="Employer overview">
    <div className="page-title"><div><h1>Welcome, {profile.full_name.split(" ")[0]}.</h1><p>Your hiring workspace is ready for company setup.</p></div><span className="pill pill-amber">Verification pending</span></div>
    <div className="notice"><span aria-hidden="true">◆</span><div><strong>Employer verification is required</strong><br/>A company verification workflow will be added before employers can publish jobs or view private candidate information.</div></div>
    <div className="stats-grid"><div className="stat-card"><span>Active jobs</span><strong>0</strong></div><div className="stat-card"><span>Applications</span><strong>0</strong></div><div className="stat-card"><span>Shortlisted talent</span><strong>0</strong></div></div>
    <section className="panel" id="company"><h3>Company profile</h3><p className="muted">The next employer module will collect company name, website, work email, industry, size and hiring contact details.</p><div className="empty-state">Company profile setup is not enabled yet.</div></section>
    <section className="panel" id="jobs"><h3>Jobs</h3><div className="empty-state">Job creation will be enabled after company verification is implemented.</div></section>
    <section className="panel" id="talent"><h3>Find talent</h3><div className="empty-state">Talent search is locked until the employer is verified and candidates have passed the relevant assessment with discovery consent.</div></section>
  </DashboardShell>;
}
