import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { PythonBackendAssessment } from "@/components/assessments/python-backend-assessment";
import { requireRole } from "@/lib/auth/guards";

export default async function CandidateAssessmentsPage() {
  const profile = await requireRole("candidate");
  return (
    <DashboardShell profile={profile} role="candidate" title="Role assessments">
      <div className="breadcrumb-row"><Link href="/candidate/dashboard" className="text-link">← Candidate overview</Link></div>
      <div className="page-title"><div><h1>Role assessments</h1><p>Choose a role track and demonstrate your skills through practical work.</p></div><span className="pill pill-blue">Skill-based evaluation</span></div>
      <section className="panel">
        <div className="panel-header"><div><h3>Full Stack Developer</h3><p className="muted" style={{ margin: 0 }}>Practise realistic frontend, API, database and debugging scenarios.</p></div><span className="pill pill-blue">Practice</span></div>
        <div className="profile-quick-grid">
          <div className="kv"><span>Format</span><strong>4 written exercises</strong></div>
          <div className="kv"><span>Time limit</span><strong>20 minutes</strong></div>
          <div className="kv"><span>Review</span><strong>Self-review rubric</strong></div>
        </div>
        <p className="muted">Practice is available now. It does not create a qualification.</p>
        <div className="panel-actions"><Link href="/candidate/full-stack-practice" className="button button-primary">Open practice →</Link></div>
      </section>
      <section className="panel">
        <div className="panel-header"><div><h3>AI Training &amp; Evaluation Specialist</h3><p className="muted" style={{ margin: 0 }}>For people who evaluate model responses, audit factuality and safety, and design robust AI tests.</p></div><span className="pill pill-blue">AI lab track</span></div>
        <div className="profile-quick-grid">
          <div className="kv"><span>Format</span><strong>3 practical tasks</strong></div>
          <div className="kv"><span>Time limit</span><strong>20 minutes</strong></div>
          <div className="kv"><span>Review</span><strong>Human-scored rubric</strong></div>
          <div className="kv"><span>Competencies</span><strong>Model judgment, factuality, evaluation design</strong></div>
        </div>
        <div className="panel-actions"><Link href="/candidate/ai-expert-assessment" className="button button-primary">View assessment →</Link></div>
      </section>
      <section className="panel">
        <div className="panel-header"><div><h3>Python Backend Developer</h3><p className="muted" style={{ margin: 0 }}>Technical assessment for backend engineering roles.</p></div><span className="pill pill-amber">Human review</span></div>
        <PythonBackendAssessment />
      </section>
    </DashboardShell>
  );
}
