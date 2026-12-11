import { DashboardShell } from "@/components/dashboard-shell";
import { AssessmentReviewQueue } from "@/components/admin/assessment-review-queue";
import { requireRole } from "@/lib/auth/guards";

export default async function AdminDashboardPage() {
  const profile = await requireRole("admin");
  return <DashboardShell profile={profile} role="admin" title="Platform administration">
    <div className="page-title"><div><h1>Admin overview</h1><p>Administrative access is intended for explicitly provisioned platform operators.</p></div><span className="pill pill-green">Admin role</span></div>
    <div className="notice"><span aria-hidden="true">◆</span><div><strong>Admin access is not available through public signup.</strong><br/>Only explicitly provisioned administrators can review candidate assessment evidence. Every qualification decision requires written notes and is recorded in the audit table.</div></div>
    <div className="stats-grid"><div className="stat-card"><span>Pending verifications</span><strong>—</strong></div><div className="stat-card"><span>Assessment reviews</span><strong>Live queue</strong></div><div className="stat-card"><span>Open disputes</span><strong>—</strong></div></div>
    <div id="assessments"><AssessmentReviewQueue /></div>
    <section className="panel" id="verifications"><h3>Company verifications</h3><div className="empty-state">Verification queue will be implemented in a later sprint.</div></section>
    <section className="panel" id="audit"><h3>Audit log</h3><div className="empty-state">Every assessment decision is stored in <code>assessment_review_audit</code>. A searchable audit viewer and appeals workflow are planned for a later sprint.</div></section>
  </DashboardShell>;
}
