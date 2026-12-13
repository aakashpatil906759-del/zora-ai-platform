"use client";

import { useCallback, useEffect, useState } from "react";
import { EmployerApplicantList } from "@/components/employer/applicant-list";

type Job = {
  id: string; title: string; role_family: string; employment_type: string;
  workplace_type: string; location: string; description: string;
  requirements: string[]; salary_min: number | null; salary_max: number | null;
  status: "draft" | "published" | "closed"; created_at: string;
};

const money = (value: number | null) => value == null ? "Not disclosed" : "₹" + new Intl.NumberFormat("en-IN").format(value);

export function EmployerJobsManager() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [title, setTitle] = useState("");
  const [roleFamily, setRoleFamily] = useState("Python Backend Developer");
  const [employmentType, setEmploymentType] = useState("full_time");
  const [workplaceType, setWorkplaceType] = useState("hybrid");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [requirements, setRequirements] = useState("");
  const [salaryMin, setSalaryMin] = useState("");
  const [salaryMax, setSalaryMax] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/v1/employer/jobs", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not load jobs.");
      setJobs(body.jobs ?? []);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load jobs."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  async function createJob(publish: boolean) {
    setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/v1/employer/jobs", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, roleFamily, employmentType, workplaceType, location, description, requirements: requirements.split("\n"), salaryMin, salaryMax, publish }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not save job.");
      setMessage(publish ? "Job published and visible to signed-in candidates." : "Job saved as a draft.");
      setTitle(""); setLocation(""); setDescription(""); setRequirements(""); setSalaryMin(""); setSalaryMax("");
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save job."); }
    finally { setSaving(false); }
  }

  return <section className="employer-jobs-manager">
    <div className="panel-header"><div><span className="ki-section-eyebrow">HIRING WORKSPACE</span><h3>Create a job</h3><p className="muted">Only verified employers can publish jobs. Hire across technology, business, operations and specialist roles.</p></div></div>
    {error && <div className="assessment-alert" role="alert">{error}</div>}
    {message && <div className="assessment-success" role="status">{message}</div>}
    <div className="employer-job-form">
      <label className="form-field"><span>Job title *</span><input value={title} onChange={e=>setTitle(e.target.value)} maxLength={140} placeholder="e.g. Senior Python Backend Engineer"/></label>
      <div className="employer-job-grid">
        <label className="form-field"><span>Role family *</span><select value={roleFamily} onChange={e=>setRoleFamily(e.target.value)}><option>Software Engineer</option><option>Python Backend Developer</option><option>Full Stack Developer</option><option>Frontend Developer</option><option>Backend Developer</option><option>Data Analyst</option><option>Data Scientist</option><option>Machine Learning Engineer</option><option>DevOps Engineer</option><option>QA Engineer</option><option>Product Manager</option><option>UI/UX Designer</option><option>Sales Executive</option><option>Marketing Specialist</option><option>Customer Support</option><option>Operations Associate</option><option>Accountant / Finance</option><option>Human Resources</option><option>AI Training & Evaluation Specialist</option><option>Other</option></select></label>
        <label className="form-field"><span>Employment type *</span><select value={employmentType} onChange={e=>setEmploymentType(e.target.value)}><option value="full_time">Full-time</option><option value="contract">Contract</option></select></label>
        <label className="form-field"><span>Workplace *</span><select value={workplaceType} onChange={e=>setWorkplaceType(e.target.value)}><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="onsite">On-site</option></select></label>
        <label className="form-field"><span>Location *</span><input value={location} onChange={e=>setLocation(e.target.value)} maxLength={120} placeholder="e.g. Pune, Maharashtra or India"/></label>
        <label className="form-field"><span>Minimum annual salary (INR)</span><input type="number" min="0" step="1" value={salaryMin} onChange={e=>setSalaryMin(e.target.value)} placeholder="e.g. 600000"/></label>
        <label className="form-field"><span>Maximum annual salary (INR)</span><input type="number" min="0" step="1" value={salaryMax} onChange={e=>setSalaryMax(e.target.value)} placeholder="e.g. 1200000"/></label>
      </div>
      <label className="form-field"><span>Job description * (minimum 80 characters)</span><textarea rows={7} value={description} onChange={e=>setDescription(e.target.value)} maxLength={10000} placeholder="Describe responsibilities, team context, expected outcomes and experience…"/></label>
      <label className="form-field"><span>Key requirements (one per line)</span><textarea rows={4} value={requirements} onChange={e=>setRequirements(e.target.value)} placeholder={"Python and FastAPI\nPostgreSQL and API design\nTesting and production debugging"}/></label>
      <div className="employer-job-actions"><span>Publishing makes this job visible to signed-in candidates. You can review applications and move candidates through your hiring stages below.</span><div><button className="button button-secondary" disabled={saving} onClick={()=>void createJob(false)}>{saving?"Saving…":"Save draft"}</button><button className="button button-primary" disabled={saving} onClick={()=>void createJob(true)}>{saving?"Saving…":"Publish job"}</button></div></div>
    </div>
    <div className="employer-job-list"><div className="panel-header"><h3>Your jobs</h3><button className="button button-secondary" onClick={()=>void load()}>Refresh</button></div>
      {loading ? <p className="muted">Loading jobs…</p> : jobs.length===0 ? <div className="empty-state">No jobs yet. Create a draft or publish your first opening.</div> : jobs.map(job=><article className="employer-job-card" key={job.id}><div><strong>{job.title}</strong><span className={"pill "+(job.status==="published"?"pill-green":"pill-amber")}>{job.status}</span></div><p>{job.role_family} · {job.employment_type==="full_time"?"Full-time":"Contract"} · {job.workplace_type} · {job.location}</p><small>{money(job.salary_min)} – {money(job.salary_max)} per year · Created {new Date(job.created_at).toLocaleDateString("en-IN")}</small><EmployerApplicantList jobId={job.id}/></article>)}
    </div>
  </section>;
}
