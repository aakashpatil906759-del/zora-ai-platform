import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";
import { CandidateActivityUpdates } from "@/components/candidate/activity-updates";
import { CandidateApplications } from "@/components/candidate/applications";
import { CandidateInterviews } from "@/components/candidate/interviews";
import { CandidateJobAIInterviews } from "@/components/candidate/job-ai-interviews";
import { CandidateContactRequests } from "@/components/candidate/contact-requests";

export default async function CandidateDashboardPage() {
  const profile = await requireRole("candidate");
  const supabase = await createClient();
  const [details, eligibility, applications, interviews, attempts] = await Promise.all([
    supabase.from("candidate_profiles").select("city,headline,experience_years,skills,resume_path,github_url,portfolio_url,linkedin_url,is_discoverable").eq("user_id", profile.id).maybeSingle(),
    supabase.from("candidate_role_eligibility").select("status,role_family_slug").eq("candidate_id", profile.id),
    supabase.from("job_applications").select("id,status").eq("candidate_id", profile.id),
    supabase.from("job_interviews").select("id,status,starts_at").eq("candidate_id", profile.id).in("status", ["pending", "accepted"]).gte("starts_at", new Date().toISOString()),
    supabase.from("assessment_attempts").select("id,status,assessment_slug,expires_at").eq("candidate_id", profile.id).eq("status", "in_progress").gte("expires_at", new Date().toISOString()),
  ]);
  const data = details.data;
  const fields = [Boolean(data?.city), Boolean(data?.headline), data?.experience_years != null,
    Boolean(data?.skills?.length), Boolean(data?.resume_path), Boolean(data?.github_url || data?.portfolio_url || data?.linkedin_url)];
  const completion = Math.round(fields.filter(Boolean).length / fields.length * 100);
  const qualified = (eligibility.data ?? []).filter(item => item.status === "qualified").length;
  const discovery = qualified > 0 && data?.is_discoverable;
  return <DashboardShell profile={profile} role="candidate" title="Candidate overview">
    <div className="workspace-banner"><div><span className="eyebrow">CANDIDATE WORKSPACE</span>
      <h1>Hello, {profile.full_name.split(" ")[0]}.</h1><p>Track your applications, prepare for interviews and build your professional profile.</p>
      <div className="actions"><Link href="/candidate/jobs" className="button button-primary">Explore jobs →</Link>
        <Link href="/candidate/profile" className="button button-secondary">Edit profile</Link></div></div>
      <div className="banner-art" aria-hidden="true"><span>✳</span></div></div>
    <div className="stats-grid workspace-stats">
      <div className="stat-card"><span>Profile completion</span><strong>{details.error ? "—" : completion + "%"}</strong></div>
      <div className="stat-card"><span>Qualified roles</span><strong>{eligibility.error ? "—" : qualified}</strong></div>
      <div className="stat-card"><span>Applications</span><strong>{applications.error ? "—" : applications.data.length}</strong></div>
      <div className="stat-card"><span>Upcoming interviews</span><strong>{interviews.error ? "—" : interviews.data.length}</strong></div>
    </div>
    <section className="panel"><div className="panel-header"><div><span className="eyebrow">PROFILE</span><h3>Professional identity</h3></div>
      <span className="pill pill-blue">{discovery ? "Discovery enabled" : "Discovery limited"}</span></div>
      <p className="muted">{data?.headline || "Add a headline and skills to describe your experience."}{data?.experience_years != null ? " · " + data.experience_years + " years experience" : ""}</p>
      {!!data?.skills?.length && <div className="ai-expert-skills">{data.skills.map((skill: string) => <span key={skill}>{skill}</span>)}</div>}
      <p className="privacy-note">Employer discovery requires a human reviewed role qualification and your opt in.</p>
      <Link href="/candidate/profile" className="text-link">Open profile and resume workspace →</Link></section>
    <section className="panel" id="assessments"><div className="panel-header"><div><span className="eyebrow">SKILLS</span><h3>Role qualifications</h3>
      <p className="muted">Complete a practical technical screen and track human review.</p></div></div>
      {eligibility.error ? <p className="muted">Qualification status is unavailable.</p> : (eligibility.data ?? []).map(item => <p className="muted" key={item.role_family_slug}>{item.role_family_slug.replaceAll("-", " ")} · {item.status.replaceAll("_", " ")}</p>)}
      {attempts.data?.map(attempt => <p className="muted" key={attempt.id}>{attempt.assessment_slug.replaceAll("-", " ")} · Assessment in progress</p>)}
      <div className="panel-actions"><Link href="/candidate/assessments" className="button button-primary">View assessments →</Link>
        <Link href="/candidate/interview-practice" className="button button-secondary">Practise with AI</Link></div></section>
    <section className="panel" id="ai-interviews"><div className="panel-header"><div><span className="eyebrow">INTERVIEWS</span><h3>AI interview invitations</h3></div></div>
      <CandidateJobAIInterviews compact /></section>
    <section className="panel" id="interviews"><div className="panel-header"><h3>Scheduled interviews</h3></div><CandidateInterviews /></section>
    <section className="panel"><div className="panel-header"><div><span className="eyebrow">ACTIVITY</span><h3>Recent updates</h3></div></div><CandidateActivityUpdates /></section>
    <section className="panel" id="introductions"><div className="panel-header"><div><span className="eyebrow">YOUR CHOICE</span><h3>Employer introduction requests</h3><p className="muted">Accept to share your contact email, decline to keep it private, or revoke sharing later.</p></div></div><CandidateContactRequests /></section>
    <section className="panel" id="applications"><div className="panel-header"><h3>My applications</h3><Link href="/candidate/jobs" className="text-link">Explore jobs →</Link></div><CandidateApplications /></section>
  </DashboardShell>;
}
