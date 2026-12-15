import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { CandidateApplications } from "@/components/candidate/applications";
import { CandidateInterviews } from "@/components/candidate/interviews";
import { CandidateJobAIInterviews } from "@/components/candidate/job-ai-interviews";

export default async function CandidateDashboardPage() {
  const profile = await requireRole("candidate");
  const supabase = await createClient();
  const { data } = await supabase
    .from("candidate_profiles")
    .select("city, headline, experience_years, skills, resume_path, github_url, portfolio_url, linkedin_url")
    .eq("user_id", profile.id)
    .maybeSingle();

  const values = [
    Boolean(data?.city),
    Boolean(data?.headline),
    data?.experience_years !== null && data?.experience_years !== undefined,
    Boolean(data?.skills?.length),
    Boolean(data?.resume_path),
    Boolean(data?.github_url || data?.portfolio_url || data?.linkedin_url),
  ];
  const completion = Math.round((values.filter(Boolean).length / values.length) * 100);

  return (
    <DashboardShell profile={profile} role="candidate" title="Candidate overview">
      <div className="page-title"><div><h1>Hello, {profile.full_name.split(" ")[0]}.</h1><p>Your Zora profile is the starting point for a role-specific skill journey.</p></div><span className="pill pill-blue">Candidate workspace</span></div>
      <div className="notice"><span aria-hidden="true">◆</span><div><strong>Zora qualification rule</strong><br/>You will appear in employer talent searches only after passing the relevant role-specific assessment and enabling employer discovery. You can build your profile and practise now.</div></div>
      <div className="stats-grid"><div className="stat-card"><span>Profile completion</span><strong>{completion}%</strong></div><div className="stat-card"><span>Role qualifications</span><strong>0</strong></div><div className="stat-card"><span>Applications</span><strong>0</strong></div></div>
      <section className="panel"><div className="panel-header"><div><h3>Build your professional profile</h3><p className="muted" style={{ margin: 0 }}>Add your skills, experience, portfolio and resume. You can review and edit everything Zora stores.</p></div><span className="pill pill-blue">Step 1</span></div><div className="profile-quick-grid"><div className="kv"><span>Full name</span><strong>{profile.full_name}</strong></div><div className="kv"><span>Email</span><strong>{profile.email}</strong></div><div className="kv"><span>Resume</span><strong>{data?.resume_path ? "Uploaded" : "Not uploaded"}</strong></div><div className="kv"><span>Discovery</span><strong>Locked until role qualification</strong></div></div><div className="panel-actions"><Link href="/candidate/profile" className="button button-primary">Complete my profile →</Link></div></section>
      <section className="panel" id="assessments"><div className="panel-header"><div><h3>Your role qualification</h3><p className="muted" style={{ margin: 0 }}>Complete a role-specific technical screen. Human review is required before any qualification.</p></div><span className="pill pill-amber">Review required</span></div><div className="empty-state">Start with the Python Backend technical screen. Your profile remains hidden from employer search until you are qualified and have enabled discovery.<br/><br/><Link href="/candidate/assessments" className="button button-primary">View role assessments →</Link> <Link href="/candidate/interview-practice" className="button button-secondary">Practise with AI →</Link></div></section>
      <section className="panel" id="ai-interviews"><div className="panel-header"><div><h3>AI job interview invitations</h3><p className="muted">Complete employer-invited, job-specific interviews.</p></div><Link href="/candidate/ai-interviews" className="text-link">Open interview room →</Link></div><CandidateJobAIInterviews/></section><section className="panel" id="interviews"><div className="panel-header"><h3>Live interview invitations</h3></div><CandidateInterviews/></section>
      <section className="panel" id="applications"><div className="panel-header"><h3>My applications</h3><Link href="/candidate/jobs" className="text-link">Explore jobs →</Link></div><CandidateApplications/></section>
    </DashboardShell>
  );
}
