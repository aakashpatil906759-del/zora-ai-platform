"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type Candidate = {
  candidateId: string;
  fullName: string;
  city: string | null;
  headline: string | null;
  experienceYears: number | null;
  skills: string[];
  availability: string | null;
  portfolioUrl: string | null;
  linkedinUrl: string | null;
  githubUrl: string | null;
  reviewerScores: Record<string, number>;
  qualifiedAt: string;
};

const scoreLabels: Record<string, string> = {
  model_judgment: "Model judgment",
  factuality_safety: "Factuality & safety",
  evaluation_design: "Evaluation design",
};

export function EmployerAIExpertDiscovery() {
  const [query, setQuery] = useState("");
  const [city, setCity] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  const search = useCallback(async (nextQuery: string, nextCity: string) => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (nextQuery.trim()) params.set("q", nextQuery.trim());
      if (nextCity.trim()) params.set("city", nextCity.trim());
      const response = await fetch(`/api/v1/employer/ai-experts?${params.toString()}`, { cache: "no-store" });
      const body = await response.json() as { candidates?: Candidate[]; error?: string };
      if (!response.ok) throw new Error(body.error || "Could not search experts.");
      setCandidates(body.candidates ?? []);
      setSearched(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not search experts.");
      setCandidates([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void search("", ""); }, 0);
    return () => window.clearTimeout(timer);
  }, [search]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void search(query, city);
  }

  return (
    <section className="employer-ai-discovery">
      <div className="panel-header">
        <div>
          <span className="ki-section-eyebrow">QUALIFIED AI TALENT</span>
          <h3>Find AI training & evaluation experts</h3>
          <p className="muted">Candidates appear only after passing Zora&apos;s practical assessment and opting in to employer discovery.</p>
        </div>
        <span className="pill pill-green">Human-reviewed</span>
      </div>

      <form className="ai-expert-search" onSubmit={submit}>
        <label className="form-field">
          <span>Search skills or expertise</span>
          <input value={query} onChange={e => setQuery(e.target.value)} maxLength={100} placeholder="e.g. model evaluation, Python, factuality"/>
        </label>
        <label className="form-field">
          <span>City (optional)</span>
          <input value={city} onChange={e => setCity(e.target.value)} maxLength={80} placeholder="e.g. Pune, Bengaluru"/>
        </label>
        <button className="button button-primary" type="submit" disabled={loading}>{loading ? "Searching…" : "Search experts"}</button>
      </form>

      {error && <div className="assessment-alert" role="alert">{error}</div>}
      {loading ? <p className="muted">Loading qualified experts…</p> : candidates.length === 0 ? (
        <div className="empty-state">
          {searched ? "No opted-in, human-qualified AI experts match these filters yet. Try a broader search or check back as more candidates complete review." : "No qualified experts are available yet."}
        </div>
      ) : (
        <div className="ai-expert-results">
          <div className="ai-expert-result-count">{candidates.length} qualified expert{candidates.length === 1 ? "" : "s"} shown</div>
          {candidates.map(candidate => (
            <article className="ai-expert-card" key={candidate.candidateId}>
              <div className="ai-expert-card-heading">
                <div>
                  <h4>{candidate.fullName}</h4>
                  <p>{candidate.headline || "AI Training & Evaluation Specialist"}{candidate.city ? ` · ${candidate.city}` : ""}</p>
                </div>
                <span className="pill pill-green">Qualified</span>
              </div>
              <div className="ai-expert-meta">
                {candidate.experienceYears !== null && <span>{candidate.experienceYears} years experience</span>}
                {candidate.availability && <span>{candidate.availability.replaceAll("_", " ")}</span>}
                <span>Reviewed {new Date(candidate.qualifiedAt).toLocaleDateString("en-IN")}</span>
              </div>
              {candidate.skills?.length > 0 && <div className="ai-expert-skills">{candidate.skills.map(skill => <span key={skill}>{skill}</span>)}</div>}
              <div className="ai-expert-scorecard">
                <strong>Assessment evidence</strong>
                <div>{Object.entries(scoreLabels).map(([key, label]) => <span key={key}>{label}: <b>{candidate.reviewerScores?.[key] ?? "—"}/5</b></span>)}</div>
              </div>
              <div className="ai-expert-links">
                {candidate.portfolioUrl && <a href={candidate.portfolioUrl} target="_blank" rel="noreferrer">Portfolio ↗</a>}
                {candidate.linkedinUrl && <a href={candidate.linkedinUrl} target="_blank" rel="noreferrer">LinkedIn ↗</a>}
                {candidate.githubUrl && <a href={candidate.githubUrl} target="_blank" rel="noreferrer">GitHub ↗</a>}
              </div>
              <p className="ai-expert-consent-note">Contact details and private resume are not shared in this directory. Candidate contact requires a separate consent-based introduction flow.</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
