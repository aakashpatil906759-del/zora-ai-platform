import { DashboardShell } from "@/components/dashboard-shell";
import Link from "next/link";
import { AssessmentReviewQueue } from "@/components/admin/assessment-review-queue";
import { AiExpertReviewQueue } from "@/components/admin/ai-expert-review-queue";
import { EmployerVerificationQueue } from "@/components/admin/employer-verification-queue";
import { requireRole } from "@/lib/auth/guards";

export default async function AdminDashboardPage() {
  const profile = await requireRole("admin");
  return <DashboardShell profile={profile} role="admin" title="Platform administration">
    <div className="page-title"><div><span className="eyebrow">REVIEW WORKSPACE</span><h1>Admin overview</h1>
      <p>Review company submissions and role evidence with an accountable human decision.</p></div><span className="pill pill-green">Admin role</span></div>
    <div className="admin-review-links">
      <a href="#verifications"><strong>Company verification</strong><span>Review submitted company evidence →</span></a>
      <a href="#assessments"><strong>Role assessments</strong><span>Review candidate work samples →</span></a>
      <a href="#ai-assessments"><strong>AI evaluation track</strong><span>Review specialist submissions →</span></a>
    </div>
    <div className="notice"><span aria-hidden="true">◆</span><div><strong>Human review required.</strong><br />Record evidence-based notes for each decision. AI does not qualify candidates.</div></div>
    <div id="verifications"><EmployerVerificationQueue /></div>
    <div id="assessments"><AssessmentReviewQueue /></div>
    <div id="ai-assessments"><AiExpertReviewQueue /></div>
    <section className="panel" id="audit"><h3>Review records</h3><p className="muted">Search recorded decisions and reviewer notes in the review history.</p><Link className="button button-secondary" href="/admin/review-history">Browse review history</Link></section>
  </DashboardShell>;
}
