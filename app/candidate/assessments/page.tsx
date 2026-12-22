import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { PythonBackendAssessment } from "@/components/assessments/python-backend-assessment";
import { roleWorkSampleTracks } from "@/lib/assessments/role-work-sample-tracks";
import { requireRole } from "@/lib/auth/guards";

export default async function CandidateAssessmentsPage() {
  const profile = await requireRole("candidate");
  return (
    <DashboardShell profile={profile} role="candidate" title="Role assessments">
      <div className="breadcrumb-row"><Link href="/candidate/dashboard" className="text-link">← Candidate overview</Link></div>
      <div className="page-title"><div><h1>Role assessments</h1><p>Choose a role track and demonstrate your skills through practical work.</p></div><span className="pill pill-blue">Skill-based evaluation</span></div>
      <section className="panel">
        <div className="panel-header"><div><h3>Full Stack Developer — official assessment</h3><p className="muted" style={{ margin: 0 }}>A short, difficult work sample covering frontend state, resilient APIs, database changes and production debugging.</p></div><span className="pill pill-amber">Human review required</span></div>
        <div className="profile-quick-grid">
          <div className="kv"><span>Format</span><strong>4 written work samples</strong></div>
          <div className="kv"><span>Time limit</span><strong>25 minutes</strong></div>
          <div className="kv"><span>Review</span><strong>Administrator rubric</strong></div>
        </div>
        <p className="muted">Your answers are stored securely and reviewed by a person. No automatic score or pass/fail is generated.</p>
        <div className="panel-actions"><Link href="/candidate/full-stack-assessment" className="button button-primary">Start official assessment →</Link></div>
      </section>
      <section className="panel">
        <div className="panel-header"><div><h3>Full Stack Developer — practice</h3><p className="muted" style={{ margin: 0 }}>Practise on separate frontend, API, database and debugging scenarios before the official assessment.</p></div><span className="pill pill-blue">Practice</span></div>
        <div className="profile-quick-grid">
          <div className="kv"><span>Format</span><strong>4 written exercises</strong></div>
          <div className="kv"><span>Time limit</span><strong>20 minutes</strong></div>
          <div className="kv"><span>Review</span><strong>Self-review rubric</strong></div>
        </div>
        <p className="muted">Practice does not create a qualification or affect employer discovery.</p>
        <div className="panel-actions"><Link href="/candidate/full-stack-practice" className="button button-secondary">Open practice →</Link></div>
      </section>
      <section className="panel">
        <div className="panel-header"><div><h3>More technology role tracks</h3><p className="muted" style={{ margin: 0 }}>Each track uses short, difficult work samples and human qualification review.</p></div><span className="pill pill-blue">Role-based</span></div>
        <div className="role-assessment-track-grid">
          {roleWorkSampleTracks.map(track => (
            <article className="role-assessment-track-card" key={track.slug}>
              <div><h4>{track.name}</h4><p>{track.summary}</p></div>
              <div className="role-assessment-track-meta"><span>{track.taskCount} work samples</span><span>{track.durationMinutes} minutes</span><span>Human review</span></div>
              <Link href={"/candidate/assessments/" + track.slug} className="button button-secondary">View assessment →</Link>
            </article>
          ))}
        </div>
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
