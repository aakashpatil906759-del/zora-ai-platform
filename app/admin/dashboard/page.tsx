import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/lib/auth/guards";

export default async function AdminDashboardPage() {
  const profile = await requireRole("admin");
  return <DashboardShell profile={profile} role="admin" title="Platform administration">
    <div className="page-title"><div><h1>Admin overview</h1><p>Administrative access is intended for explicitly provisioned platform operators.</p></div><span className="pill pill-green">Admin role</span></div>
    <div className="notice"><span aria-hidden="true">◆</span><div><strong>Admin access is not available through public signup.</strong><br/>Promote a trusted operator using a controlled Supabase SQL migration or secure administrative process. Never expose a service-role key in the browser.</div></div>
    <div className="stats-grid"><div className="stat-card"><span>Pending verifications</span><strong>—</strong></div><div className="stat-card"><span>Assessment reviews</span><strong>—</strong></div><div className="stat-card"><span>Open disputes</span><strong>—</strong></div></div>
    <section className="panel" id="verifications"><h3>Company verifications</h3><div className="empty-state">Verification queue will be implemented in a later sprint.</div></section>
    <section className="panel" id="assessments"><h3>Assessment reviews</h3><div className="empty-state">Human review queue will be implemented with the assessment module.</div></section>
    <section className="panel" id="audit"><h3>Audit log</h3><div className="empty-state">Administrative audit viewer is planned; access and retention policies must be defined before production.</div></section>
  </DashboardShell>;
}
