"use client";

import { useCallback, useEffect, useState } from "react";
import { EmployerApplicantList } from "@/components/employer/applicant-list";
import { defaultInterviewSettings, parseInterviewSettings, questionKinds, type InterviewSettings } from "@/lib/job-interview-v2";

type Job = {
  id: string; title: string; role_family: string; employment_type: string; workplace_type: string;
  location: string; description: string; requirements: string[]; salary_min: number | null; salary_max: number | null;
  status: "draft" | "published" | "closed"; created_at: string;
  interview_settings?: InterviewSettings;
};
const focusLabels = { technical: "Technical", behavioural: "Behavioural", problem_solving: "Problem-solving" };
const roles = ["Software Engineer", "Python Backend Developer", "Full Stack Developer", "Frontend Developer", "Backend Developer",
  "Data Analyst", "Data Scientist", "Machine Learning Engineer", "DevOps Engineer", "QA Engineer", "Product Manager",
  "UI/UX Designer", "Sales Executive", "Marketing Specialist", "Customer Support", "Operations Associate",
  "Accountant / Finance", "Human Resources", "AI Training & Evaluation Specialist", "Other"];
const money = (value: number | null) => value == null ? "Not disclosed" : "₹" + new Intl.NumberFormat("en-IN").format(value);

export function EmployerJobsManager() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [editing, setEditing] = useState<Job | null>(null);
  const [title, setTitle] = useState("");
  const [roleFamily, setRoleFamily] = useState("Python Backend Developer");
  const [employmentType, setEmploymentType] = useState("full_time");
  const [workplaceType, setWorkplaceType] = useState("hybrid");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [requirements, setRequirements] = useState("");
  const [salaryMin, setSalaryMin] = useState("");
  const [salaryMax, setSalaryMax] = useState("");
  const [interviewSettings, setInterviewSettings] = useState<InterviewSettings>(defaultInterviewSettings);
  const [interviewSettingsAvailable, setInterviewSettingsAvailable] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/v1/employer/jobs", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not load jobs.");
      setJobs(body.jobs ?? []);
      setInterviewSettingsAvailable(body.interviewSettingsAvailable === true);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load jobs."); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  function reset() {
    setEditing(null); setTitle(""); setRoleFamily("Python Backend Developer"); setEmploymentType("full_time");
    setWorkplaceType("hybrid"); setLocation(""); setDescription(""); setRequirements(""); setSalaryMin(""); setSalaryMax("");
    setInterviewSettings(defaultInterviewSettings);
  }
  function edit(job: Job) {
    setEditing(job); setTitle(job.title); setRoleFamily(job.role_family); setEmploymentType(job.employment_type);
    setWorkplaceType(job.workplace_type); setLocation(job.location); setDescription(job.description);
    setRequirements(job.requirements.join("\n")); setSalaryMin(job.salary_min?.toString() ?? ""); setSalaryMax(job.salary_max?.toString() ?? "");
    setInterviewSettings(parseInterviewSettings(job.interview_settings) ?? defaultInterviewSettings);
    setError(""); setMessage("");
    document.getElementById("job-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  async function save(publish: boolean) {
    setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/v1/employer/jobs", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: editing?.id, title, roleFamily, employmentType, workplaceType, location,
          description, requirements: requirements.split("\n"), salaryMin, salaryMax, ...(interviewSettingsAvailable ? { interviewSettings } : {}), publish }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not save job.");
      setMessage(publish ? "Job published." : editing ? "Job changes saved." : "Job saved as a draft.");
      reset(); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save job."); }
    finally { setSaving(false); }
  }
  async function close(job: Job) {
    setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/v1/employer/jobs", { method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: job.id, status: "closed" }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not close job.");
      if (editing?.id === job.id) reset();
      setMessage("Job closed. Existing applications remain available."); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not close job."); }
    finally { setSaving(false); }
  }

  return <section className="employer-jobs-manager">
    <div className="panel-header" id="job-editor"><div><span className="eyebrow">HIRING WORKSPACE</span>
      <h3>{editing ? "Edit job" : "Create a job"}</h3><p className="muted">Manage openings and review applications from your job list.</p></div>
      {editing && <button className="button button-secondary" onClick={reset}>Cancel edit</button>}</div>
    {error && <p className="assessment-alert" role="alert">{error}</p>}
    {message && <p className="assessment-success" role="status">{message}</p>}
    <div className="employer-job-form">
      <label className="form-field"><span>Job title *</span><input value={title} onChange={e => setTitle(e.target.value)} maxLength={140} placeholder="e.g. Senior Python Backend Engineer" /></label>
      <div className="employer-job-grid">
        <label className="form-field"><span>Role family *</span><select value={roleFamily} onChange={e => setRoleFamily(e.target.value)}>
          {!roles.includes(roleFamily) && <option>{roleFamily}</option>}{roles.map(role => <option key={role}>{role}</option>)}</select></label>
        <label className="form-field"><span>Employment type *</span><select value={employmentType} onChange={e => setEmploymentType(e.target.value)}><option value="full_time">Full-time</option><option value="contract">Contract</option></select></label>
        <label className="form-field"><span>Workplace *</span><select value={workplaceType} onChange={e => setWorkplaceType(e.target.value)}><option value="remote">Remote</option><option value="hybrid">Hybrid</option><option value="onsite">On-site</option></select></label>
        <label className="form-field"><span>Location *</span><input value={location} onChange={e => setLocation(e.target.value)} maxLength={120} placeholder="e.g. Pune, Maharashtra" /></label>
        <label className="form-field"><span>Minimum annual salary (INR)</span><input type="number" min="0" step="1" value={salaryMin} onChange={e => setSalaryMin(e.target.value)} /></label>
        <label className="form-field"><span>Maximum annual salary (INR)</span><input type="number" min="0" step="1" value={salaryMax} onChange={e => setSalaryMax(e.target.value)} /></label>
      </div>
      <label className="form-field"><span>Job description * (minimum 80 characters)</span><textarea rows={7} value={description} onChange={e => setDescription(e.target.value)} maxLength={10000} /></label>
      <label className="form-field"><span>Key requirements (one per line)</span><textarea rows={4} value={requirements} onChange={e => setRequirements(e.target.value)} /></label>
      {interviewSettingsAvailable ? <fieldset className="interview-settings"><legend>AI interview settings</legend>
        <p className="muted">These settings apply when a candidate starts. Existing interviews keep their original settings.</p>
        <div className="employer-job-grid">
          <label className="form-field"><span>Answer turns</span><select value={interviewSettings.length} onChange={e => setInterviewSettings(s => ({ ...s, length: Number(e.target.value) }))}>
            {[3, 4, 5, 6].map(n => <option key={n} value={n}>{n} turns</option>)}</select></label>
          <label className="form-field"><span>Difficulty</span><select value={interviewSettings.difficulty} onChange={e => setInterviewSettings(s => ({ ...s, difficulty: e.target.value as InterviewSettings["difficulty"] }))}>
            <option value="standard">Standard</option><option value="advanced">Advanced</option></select></label>
        </div>
        <div className="interview-focus-options">{questionKinds.map(kind => <label key={kind}><input type="checkbox" checked={interviewSettings.focus.includes(kind)}
          disabled={interviewSettings.focus.length === 1 && interviewSettings.focus.includes(kind)} onChange={e => setInterviewSettings(s => ({ ...s,
            focus: e.target.checked ? [...s.focus, kind] : s.focus.filter(x => x !== kind) }))} />{focusLabels[kind]}</label>)}</div>
      </fieldset> : <p className="muted">Interviews use the six-turn default. Apply migration 0031 to configure job interview settings.</p>}
      <div className="employer-job-actions"><span>{editing ? "Changes apply to this job. Publish to make a draft or closed job visible." : "Publishing makes this job visible to signed-in candidates."}</span>
        <div><button className="button button-secondary" disabled={saving} onClick={() => void save(false)}>{saving ? "Saving…" : editing ? "Save changes" : "Save draft"}</button>
          {editing?.status !== "published" && <button className="button button-primary" disabled={saving} onClick={() => void save(true)}>Publish job</button>}</div></div>
    </div>
    <div className="employer-job-list"><div className="panel-header"><h3>Your jobs</h3><button className="button button-secondary" onClick={() => void load()}>Refresh</button></div>
      {loading ? <p className="muted">Loading jobs…</p> : !jobs.length ? <div className="empty-state">No jobs yet. Create a draft or publish your first opening.</div> :
        jobs.map(job => <article className="employer-job-card" key={job.id}>
          <div><strong>{job.title}</strong><span className={"pill " + (job.status === "published" ? "pill-green" : "pill-amber")}>{job.status}</span></div>
          <p>{job.role_family} · {job.employment_type === "full_time" ? "Full-time" : "Contract"} · {job.workplace_type} · {job.location}</p>
          <small>{money(job.salary_min)} – {money(job.salary_max)} per year · Created {new Date(job.created_at).toLocaleDateString("en-IN")}</small>
          <div className="suggestion-actions"><button className="button button-secondary" onClick={() => edit(job)}>Edit job</button>
            {job.status === "published" && <button className="button button-secondary" disabled={saving} onClick={() => void close(job)}>Close job</button>}</div>
          <EmployerApplicantList jobId={job.id} />
        </article>)}
    </div>
  </section>;
}
