import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { requireRole } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

export default async function CandidateJobsPage() {
  const profile = await requireRole("candidate");
  const supabase = await createClient();
  const { data: jobs, error } = await supabase.from("jobs")
    .select("id,title,role_family,employment_type,workplace_type,location,description,requirements,salary_min,salary_max,published_at")
    .eq("status", "published").order("published_at", { ascending: false });
  const money = (value: number | null) => value == null ? "Not disclosed" : "₹" + new Intl.NumberFormat("en-IN").format(value);
  return <DashboardShell profile={profile} role="candidate" title="Explore opportunities">
    <div className="page-title"><div><h1>Explore opportunities</h1><p>Browse openings published by verified employers on Zora.</p></div><span className="pill pill-blue">Candidate workspace</span></div>
    <div className="notice"><span aria-hidden="true">◆</span><div><strong>Transparent hiring</strong><br/>Only published openings from verified employers appear here. Applying to a job does not make your profile discoverable to other employers.</div></div>
    {error ? <div className="assessment-alert">Job listings are not available yet. Please try again after the platform database update.</div> : !jobs?.length ? <section className="panel assessment-review-empty"><strong>No open roles yet</strong><p>New opportunities from verified Zora employers will appear here.</p><Link href="/candidate/dashboard" className="button button-secondary">Back to dashboard</Link></section> :
      <div className="candidate-job-list">{jobs.map(job=><article className="panel candidate-job-card" key={job.id}>
        <div className="candidate-job-heading"><div><span className="ki-section-eyebrow">{job.role_family}</span><h2>{job.title}</h2><p>{job.location} · {job.workplace_type} · {job.employment_type==="full_time"?"Full-time":"Contract"}</p></div><span className="pill pill-green">Published</span></div>
        <p className="candidate-job-description">{job.description}</p>
        {job.requirements?.length>0&&<div><strong className="candidate-job-label">Key requirements</strong><ul>{job.requirements.map((item:string,i:number)=><li key={i}>{item}</li>)}</ul></div>}
        <div className="candidate-job-footer"><strong>{money(job.salary_min)} – {money(job.salary_max)} per year</strong><span>Applications are not enabled yet</span></div>
      </article>)}</div>}
  </DashboardShell>;
}
