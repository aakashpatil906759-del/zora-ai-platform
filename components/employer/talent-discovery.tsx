"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { explainTalentMatch } from "@/lib/talent-match-explanation";

type Job = {
  id: string;
  title: string;
  role_family: string;
  location: string;
  requirements: string[];
};

type Competency = {
  name: string;
  earned: number | null;
  available: number | null;
};

type Candidate = {
  candidateId: string;
  fullName: string;
  city: string | null;
  headline: string | null;
  profileSummary: string | null;
  experienceYears: number | null;
  skills: string[];
  availability: string | null;
  portfolioUrl: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  qualifiedAt: string;
  competencies: Competency[];
  contactRequestId: string | null;
  contactRequestStatus: "pending" | "accepted" | "declined" | "revoked" | null;
  contactEmail: string | null;
};

type SearchResult = {
  jobTitle?: string;
  roleFamily?: string;
  qualificationAvailable?: boolean;
  message?: string;
  count?: number;
  candidates?: Candidate[];
};

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Recently reviewed"
    : new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

export function EmployerTalentDiscovery() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobId, setJobId] = useState("");
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [qualificationAvailable, setQualificationAvailable] = useState(true);
  const [resultMessage, setResultMessage] = useState("");
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);
  const [requestingId, setRequestingId] = useState("");
  const [requestMessage, setRequestMessage] = useState("");

  const loadJobs = useCallback(async () => {
    setLoadingJobs(true);
    setError("");
    try {
      const response = await fetch("/api/v1/employer/talent", { cache: "no-store" });
      const body = await response.json() as { jobs?: Job[]; error?: string };
      if (!response.ok) throw new Error(body.error || "Could not load published jobs.");
      const nextJobs = body.jobs ?? [];
      setJobs(nextJobs);
      setJobId(current => current && nextJobs.some(job => job.id === current) ? current : nextJobs[0]?.id ?? "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load published jobs.");
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  const search = useCallback(async (selectedJobId: string, nextQuery: string, nextCity: string) => {
    if (!selectedJobId) return;
    setLoading(true);
    setError("");
    setResultMessage("");
    try {
      const params = new URLSearchParams({ jobId: selectedJobId });
      if (nextQuery.trim()) params.set("q", nextQuery.trim());
      if (nextCity.trim()) params.set("city", nextCity.trim());
      const response = await fetch(`/api/v1/employer/talent?${params.toString()}`, { cache: "no-store" });
      const body = await response.json() as SearchResult & { error?: string };
      if (!response.ok) throw new Error(body.error || "Could not search qualified candidates.");
      setCandidates(body.candidates ?? []);
      setQualificationAvailable(body.qualificationAvailable !== false);
      setResultMessage(body.message ?? "");
      setSearched(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not search qualified candidates.");
      setCandidates([]);
      setSearched(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadJobs(); }, 0);
    return () => window.clearTimeout(timer);
  }, [loadJobs]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void search(jobId, query, city);
  }

  const activeJob = jobs.find(job => job.id === jobId);

  async function requestIntroduction(candidate: Candidate) {
    if (!activeJob || requestingId) return;
    setRequestingId(candidate.candidateId);
    setRequestMessage("");
    setError("");
    try {
      const response = await fetch("/api/v1/employer/talent/introductions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jobId: activeJob.id,
          candidateId: candidate.candidateId,
          message: `We would like to discuss your experience for ${activeJob.title}. Please review this request in your Zora workspace and choose whether to share your contact details.`,
        }),
      });
      const body = await response.json() as { requestId?: string; status?: Candidate["contactRequestStatus"]; error?: string };
      if (!response.ok) throw new Error(body.error || "Could not request an introduction.");
      setCandidates(current => current.map(item => item.candidateId === candidate.candidateId
        ? { ...item, contactRequestId: body.requestId ?? item.contactRequestId, contactRequestStatus: body.status ?? "pending" }
        : item));
      setRequestMessage("Introduction request sent. The candidate controls whether to share contact details.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not request an introduction.");
    } finally {
      setRequestingId("");
    }
  }

  return (
    <section className="employer-jobs-manager">
      <div className="panel-header">
        <div>
          <span className="ki-section-eyebrow">ROLE-QUALIFIED TALENT</span>
          <h3>Discover candidates for your opening</h3>
          <p className="muted">Search is limited to candidates who passed a human-reviewed assessment for this role and opted in to employer discovery.</p>
        </div>
        <span className="pill pill-green">Verified-employer access</span>
      </div>

      {error && <div className="assessment-alert" role="alert">{error}</div>}

      {loadingJobs ? <p className="muted">Loading your published jobs…</p> : jobs.length === 0 ? (
        <div className="empty-state">Publish a job first. Zora will then search for candidates qualified for that exact role family.</div>
      ) : (
        <>
          <form className="ai-expert-search employer-job-form" onSubmit={submit}>
            <label className="form-field">
              <span>Published job</span>
              <select value={jobId} onChange={event => { setJobId(event.target.value); setCandidates([]); setSearched(false); }}
                style={{ width: "100%", minHeight: 44, padding: "10px 12px", border: "1px solid var(--line)", borderRadius: 10, background: "#fff" }}>
                {jobs.map(job => <option value={job.id} key={job.id}>{job.title} · {job.role_family}</option>)}
              </select>
            </label>
            <label className="form-field">
              <span>Skill or experience keywords</span>
              <input value={query} onChange={event => setQuery(event.target.value)} maxLength={100} placeholder="e.g. Python, APIs, React" />
            </label>
            <label className="form-field">
              <span>Candidate city</span>
              <input value={city} onChange={event => setCity(event.target.value)} maxLength={80} placeholder="e.g. Pune" />
            </label>
            <button className="button button-primary" type="submit" disabled={loading || !jobId}>
              {loading ? "Searching…" : "Find qualified candidates"}
            </button>
          </form>

          {activeJob && <p className="muted">Role filter: <strong>{activeJob.role_family}</strong> · {activeJob.location}. Candidates from other role families are not included.</p>}
          {resultMessage && <div className="assessment-alert" role="status">{resultMessage}</div>}
          {requestMessage && <div className="assessment-success" role="status">{requestMessage}</div>}
          {searched && qualificationAvailable && <p className="ai-expert-result-count">{candidates.length} qualified candidate{candidates.length === 1 ? "" : "s"} found</p>}

          <div className="ai-expert-results">
            {loading ? <p className="muted">Checking current qualifications and candidate consent…</p> : candidates.map(candidate => (
              <article className="ai-expert-card" key={candidate.candidateId}>
                <div className="ai-expert-card-heading">
                  <div>
                    <h4>{candidate.fullName}</h4>
                    <p>{candidate.headline || "Technology professional"}{candidate.city ? ` · ${candidate.city}` : ""}</p>
                  </div>
                  <span className="pill pill-green">Human qualified</span>
                </div>
                <div className="ai-expert-meta">
                  <span>{candidate.experienceYears == null ? "Experience not specified" : `${candidate.experienceYears} years experience`}</span>
                  <span>{candidate.availability || "Availability not specified"}</span>
                  <span>Reviewed {dateLabel(candidate.qualifiedAt)}</span>
                </div>
                {candidate.profileSummary && <p className="muted">{candidate.profileSummary}</p>}
                {activeJob && <div className="talent-match-explanation"><strong>Why this result appears</strong>
                  <ul>{explainTalentMatch(activeJob, candidate).map((reason, index) => <li key={index}>{reason}</li>)}</ul>
                  <small>Profile skills and location are self-reported. Review the qualification evidence below.</small></div>}
                {!!candidate.skills?.length && <div className="ai-expert-skills">{candidate.skills.map(skill => <span key={skill}>{skill}</span>)}</div>}
                {!!candidate.competencies?.length && (
                  <div className="ai-expert-scorecard">
                    <strong>Role assessment evidence · human reviewed</strong>
                    <div>{candidate.competencies.map(item => (
                      <span key={item.name}>{item.name}: <b>{item.available && item.available > 0 ? `${item.earned ?? 0}/${item.available}` : "written evidence reviewed"}</b></span>
                    ))}</div>
                  </div>
                )}
                <div className="ai-expert-links">
                  {candidate.portfolioUrl && <a href={candidate.portfolioUrl} target="_blank" rel="noopener noreferrer">Portfolio ↗</a>}
                  {candidate.linkedinUrl && <a href={candidate.linkedinUrl} target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>}
                  {candidate.githubUrl && <a href={candidate.githubUrl} target="_blank" rel="noopener noreferrer">GitHub ↗</a>}
                </div>
                <div className="candidate-introduction-action">
                  {candidate.contactRequestStatus === "accepted" ? (
                    candidate.contactEmail
                      ? <p><strong>Contact shared by candidate:</strong> <a href={`mailto:${candidate.contactEmail}`}>{candidate.contactEmail}</a></p>
                      : <p className="muted">The candidate previously accepted, but contact sharing is currently disabled because discovery consent is off.</p>
                  ) : candidate.contactRequestStatus === "pending" ? (
                    <span className="pill pill-amber">Introduction requested · awaiting candidate</span>
                  ) : candidate.contactRequestStatus === "declined" ? (
                    <span className="pill pill-amber">Candidate declined introduction</span>
                  ) : candidate.contactRequestStatus === "revoked" ? (
                    <span className="pill pill-amber">Contact sharing revoked</span>
                  ) : (
                    <button className="button button-secondary" type="button" disabled={requestingId === candidate.candidateId}
                      onClick={() => void requestIntroduction(candidate)}>
                      {requestingId === candidate.candidateId ? "Sending request…" : "Request introduction →"}
                    </button>
                  )}
                </div>
              </article>
            ))}

            {searched && !loading && qualificationAvailable && candidates.length === 0 && (
              <div className="empty-state">No candidates match this opening yet. Results exclude people who are not currently qualified for this role or have not opted in. Try another keyword or city.</div>
            )}
          </div>
        </>
      )}

      <p className="ai-expert-consent-note">Privacy by design: this directory never returns private resume files or candidate email addresses. Candidates can turn discovery off from their profile at any time. Zora does not generate an opaque match score or make hiring decisions.</p>
    </section>
  );
}
