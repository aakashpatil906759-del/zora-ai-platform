"use client";
import { useCallback, useEffect, useState } from "react";
import { ScheduleInterview } from "@/components/employer/schedule-interview";
import { JobAIInterviewInvite } from "@/components/employer/job-ai-interview-invite";
import { JobAIInterviewResults } from "@/components/employer/job-ai-interview-results";
import { filterApplicants } from "@/lib/applicant-filters";

type ApplicationEvent = {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  actorRole: string;
  createdAt: string;
};
type QualificationEvidence = { applicationId: string; role: string; reviewedAt: string; score: number | null; maxScore: number | null; competencies: { name: string; earned: number | null; available: number | null }[] };

type Applicant = {
  applicationId: string;
  candidateId: string;
  candidateName: string;
  candidateEmail: string;
  headline: string | null;
  city: string | null;
  experienceYears: number | null;
  skills: string[];
  portfolioUrl: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  availability: string | null;
  coverNote: string;
  status: string;
  appliedAt: string;
  events: ApplicationEvent[];
};
const labels: Record<string, string> = {
  applied: "Applied",
  shortlisted: "Shortlisted",
  interview: "Interview",
  rejected: "Not selected",
  hired: "Hired",
  withdrawn: "Withdrawn",
};
const nextStages: Record<string, string[]> = {
  applied: ["shortlisted", "rejected"],
  shortlisted: ["interview", "hired", "rejected"],
  interview: ["hired", "rejected"],
};
const actionLabels: Record<string, string> = {
  shortlisted: "Shortlist",
  interview: "Move to interview",
  rejected: "Not selected",
  hired: "Mark hired",
};

export function EmployerApplicantList({ jobId }: { jobId: string }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Applicant[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [evidence, setEvidence] = useState<QualificationEvidence[] | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const filtered = filterApplicants(items, query, statusFilter);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/employer/applications?jobId=" + encodeURIComponent(jobId), { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not load applicants.");
      setItems(body.applications ?? []);
      setEvidence(body.qualificationEvidenceAvailable ? body.qualificationEvidence ?? [] : null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load applicants.");
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [open, load]);

  async function update(applicationId: string, status: string) {
    const note = notes[applicationId]?.trim() ?? "";
    if ((status === "hired" || status === "rejected") && note.length < 10) {
      setError("Add at least 10 characters of candidate-visible feedback before recording a hire or rejection.");
      return;
    }
    setBusy(applicationId);
    setError("");
    try {
      const response = await fetch("/api/v1/employer/applications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId, status, note }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not update stage.");
      setItems((current) => current.map((applicant) => applicant.applicationId === applicationId
        ? { ...applicant, status: body.status, events: [...(applicant.events ?? []), body.event] }
        : applicant));
      setNotes((current) => ({ ...current, [applicationId]: "" }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update stage.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="employer-applicant-section">
      <button className="button button-secondary" onClick={() => setOpen((value) => !value)}>
        {open ? "Hide applicants" : "View applicants"}
      </button>
      {open && (
        <div className="employer-applicant-list">
          {error && <div className="assessment-alert" role="alert">{error}</div>}
          {!loading && items.length > 0 && <div className="applicant-filters">
            <label className="form-field"><span>Find an applicant</span><input value={query} maxLength={100} onChange={e => setQuery(e.target.value)} placeholder="Name, skill or city" /></label>
            <label className="form-field"><span>Application stage</span><select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
              <option value="">All stages</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <span className="muted">Showing {filtered.length} of {items.length}</span>
          </div>}
          {loading ? <p className="muted">Loading applications…</p> : items.length === 0
            ? <div className="empty-state">No applications for this job yet.</div>
            : filtered.length === 0 ? <div className="empty-state">No applicants match these filters. <button className="button button-secondary" onClick={() => { setQuery(""); setStatusFilter(""); }}>Clear filters</button></div>
            : filtered.map((applicant) => {
              const availableStages = nextStages[applicant.status] ?? [];
              const qualification = evidence?.find(item => item.applicationId === applicant.applicationId);
              return (
                <article className="employer-applicant-card" key={applicant.applicationId}>
                  <div className="ai-expert-card-heading">
                    <div>
                      <h4>{applicant.candidateName}</h4>
                      <p>{applicant.headline || "Candidate"}{applicant.city ? " · " + applicant.city : ""}</p>
                    </div>
                    <span className={"pill " + (applicant.status === "hired" || applicant.status === "shortlisted"
                      ? "pill-green" : applicant.status === "rejected" ? "pill-amber" : "pill-blue")}>
                      {labels[applicant.status] ?? applicant.status}
                    </span>
                  </div>
                  <div className="ai-expert-meta">
                    <span>{applicant.candidateEmail}</span>
                    {applicant.experienceYears !== null && <span>{applicant.experienceYears} years experience</span>}
                    {applicant.availability && <span>{applicant.availability.replaceAll("_", " ")}</span>}
                  </div>
                  {applicant.skills?.length > 0 && <div className="ai-expert-skills">{applicant.skills.map((skill) => <span key={skill}>{skill}</span>)}</div>}
                  <section className="qualification-evidence"><span className="field-caption">Qualification evidence</span>
                    {qualification ? <><strong>{qualification.role} · Human reviewed</strong>
                      <p className="muted">Reviewed {new Date(qualification.reviewedAt).toLocaleDateString("en-IN")} · {qualification.score == null || qualification.maxScore == null ? "Written evidence reviewed" : `Objective result ${qualification.score}/${qualification.maxScore}`}</p>
                      <div className="ai-expert-skills">{qualification.competencies.map(c => <span key={c.name}>{c.name}: {c.available == null ? "Written evidence" : `${c.earned ?? 0}/${c.available}`}</span>)}</div></> :
                      <p className="muted">{evidence === null ? "Qualification evidence is unavailable. Check the workspace configuration." : "No shared qualification evidence for this role."}</p>}
                  </section>
                  {applicant.coverNote && <p className="candidate-job-description">{applicant.coverNote}</p>}
                  <div className="ai-expert-links">
                    {applicant.portfolioUrl && <a href={applicant.portfolioUrl} target="_blank" rel="noreferrer">Portfolio ↗</a>}
                    {applicant.linkedinUrl && <a href={applicant.linkedinUrl} target="_blank" rel="noreferrer">LinkedIn ↗</a>}
                    {applicant.githubUrl && <a href={applicant.githubUrl} target="_blank" rel="noreferrer">GitHub ↗</a>}
                  </div>
                  {(applicant.status === "shortlisted" || applicant.status === "interview") && (
                    <>
                      <ScheduleInterview applicationId={applicant.applicationId}/>
                      <JobAIInterviewInvite applicationId={applicant.applicationId}/>
                    </>
                  )}
                  <div className="employer-stage-controls">
                    {availableStages.length > 0 ? (
                      <>
                        <label className="form-field">
                          <span>Feedback shared with the candidate{availableStages.includes("hired") || availableStages.includes("rejected") ? " (required for a final outcome)" : ""}</span>
                          <textarea
                            rows={2}
                            maxLength={2000}
                            value={notes[applicant.applicationId] ?? ""}
                            onChange={(event) => setNotes((current) => ({ ...current, [applicant.applicationId]: event.target.value }))}
                            placeholder="Add role-related context the candidate can use."
                          />
                        </label>
                        <div className="employer-stage-actions">
                          {availableStages.map((status) => (
                            <button
                              className={status === "rejected" ? "button button-secondary" : "button button-primary"}
                              key={status}
                              disabled={busy === applicant.applicationId}
                              onClick={() => void update(applicant.applicationId, status)}
                            >
                              {busy === applicant.applicationId ? "Saving…" : actionLabels[status]}
                            </button>
                          ))}
                        </div>
                        <small>Stage changes are human decisions. AI interview summaries never advance an application.</small>
                      </>
                    ) : <p className="muted">This application is at a final stage.</p>}
                  </div>
                  {applicant.events?.length > 0 && (
                    <div className="application-activity" aria-label="Application activity">
                      <h5>Application history</h5>
                      <ol>
                        {applicant.events.map((event) => (
                          <li key={event.id}>
                            <div className="application-activity-heading">
                              <strong>{labels[event.toStatus] ?? event.toStatus}</strong>
                              <time dateTime={event.createdAt}>
                                {new Date(event.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                              </time>
                            </div>
                            {event.note && <p>{event.note}</p>}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                  <small>Applied {new Date(applicant.appliedAt).toLocaleDateString("en-IN")}</small>
                </article>
              );
            })}
        </div>
      )}
      {open && <JobAIInterviewResults jobId={jobId}/>}
    </div>
  );
}
