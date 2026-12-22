"use client";

import { useCallback, useEffect, useState } from "react";
import { JobInterviewEvidence, type InterviewMessage } from "@/components/interview/job-interview-evidence";
import { InterviewReportEvidence } from "@/components/interview/interview-report-evidence";
import type { InterviewReport, InterviewSettings } from "@/lib/job-interview-v2";

type Report = InterviewReport;
type Scores = { technical_reasoning: number; practical_execution: number; tradeoff_judgment: number };
type HumanReview = { notes: string; scores: Scores };
type Result = {
  id: string; status: string; answer_count: number; ai_report: Report | null;
  employer_review: HumanReview | null; employer_reviewed_at: string | null;
  transcript: InterviewMessage[]; submitted_at: string | null; jobs: { title: string } | null;
  interview_settings?: InterviewSettings;
};
const scoreFields = [
  ["technical_reasoning", "Technical reasoning"],
  ["practical_execution", "Practical execution"],
  ["tradeoff_judgment", "Trade-off judgment"],
] as const;

export function JobAIInterviewResults({ jobId }: { jobId: string }) {
  const [items, setItems] = useState<Result[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [scores, setScores] = useState<Record<string, Partial<Scores>>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/v1/job-ai-interviews?jobId=" + encodeURIComponent(jobId), { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not load interview results.");
      setItems(body.interviews ?? []); setError("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load results."); }
    finally { setLoading(false); }
  }, [jobId]);
  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function action(id: string, body: object, success: string) {
    setSaving(id); setMessage(""); setError("");
    try {
      const response = await fetch("/api/v1/job-ai-interviews", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...body, interviewId: id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not update the interview.");
      setMessage(success);
      if ("scores" in body) {
        setScores(value => { const next = { ...value }; delete next[id]; return next; });
        setNotes(value => { const next = { ...value }; delete next[id]; return next; });
      }
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update the interview."); }
    finally { setSaving(null); }
  }

  return <div className="job-ai-results">
    <div className="panel-header"><div><h4>AI interview activity</h4><p className="muted">Review saved answers and record your own assessment.</p></div>
      <button className="button button-secondary" onClick={() => void load()}>Refresh</button></div>
    {error && <p className="assessment-alert" role="alert">{error}</p>}
    {message && <p className="assessment-success" role="status">{message}</p>}
    {loading ? <p className="muted">Loading interview activity…</p> : !items.length ? <p className="muted">No AI interview invitations for this job yet.</p> :
      items.map(item => {
        const current = scores[item.id] ?? item.employer_review?.scores ?? {};
        const note = notes[item.id] ?? item.employer_review?.notes ?? "";
        const complete = scoreFields.every(([key]) => Boolean(current[key]));
        return <article className="job-ai-result-card" key={item.id}>
          <div className="evidence-meta"><div><strong>{item.jobs?.title ?? "Job interview"}</strong>
            <p className="muted">{item.answer_count}/{item.interview_settings?.length ?? 6} answers · {item.submitted_at ? new Date(item.submitted_at).toLocaleDateString("en-IN") : "Not submitted"}</p></div>
            <span className="pill pill-blue">{item.status.replaceAll("_", " ")}</span></div>
          {item.status === "submitted" && <button className="button button-secondary" onClick={() => setExpanded(expanded === item.id ? null : item.id)}>{expanded === item.id ? "Hide review" : "Review evidence"}</button>}
          {(item.status === "invited" || item.status === "in_progress") && <button className="button button-secondary" disabled={saving === item.id}
            onClick={() => void action(item.id, { action: "cancel" }, "Interview invitation cancelled.")}>Cancel invitation</button>}
          {expanded === item.id && item.status === "submitted" && <>
            <section className="employer-ai-report"><span className="eyebrow">AI SUMMARY</span><h5>Interview observations</h5>
              <p>{item.ai_report?.summary ?? "No saved summary available."}</p>
              <div className="feedback-columns"><div><h5>Strengths</h5><ul>{(item.ai_report?.strengths ?? []).map((v,i) => <li key={i}>{v}</li>)}</ul></div>
                <div><h5>Areas to explore</h5><ul>{(item.ai_report?.improvement_areas ?? []).map((v,i) => <li key={i}>{v}</li>)}</ul></div></div>
              <h5>Suggested follow-up</h5><ul>{(item.ai_report?.next_steps ?? []).map((v,i) => <li key={i}>{v}</li>)}</ul>
              <InterviewReportEvidence report={item.ai_report} />
              <p className="privacy-note">AI observations support review. A human makes the hiring decision.</p>
            </section>
            <section className="panel evidence-panel"><h5>Question and answer evidence</h5><JobInterviewEvidence transcript={item.transcript} /></section>
            <section className="employer-human-scorecard"><h5>Human reviewer scorecard</h5><p>Use the saved answers to rate each job related competency and record specific evidence.</p>
              {scoreFields.map(([key, label]) => <label key={key}><span>{label}</span>
                <select value={current[key] ?? ""} onChange={e => setScores(value => ({ ...value, [item.id]: { ...current, [key]: Number(e.target.value) } }))}>
                  <option value="" disabled>Select a rating</option><option value={1}>1 · Limited evidence</option>
                  <option value={2}>2 · Developing</option><option value={3}>3 · Meets expectations</option>
                  <option value={4}>4 · Strong evidence</option><option value={5}>5 · Exceptional evidence</option>
                </select></label>)}
              <label className="reviewer-notes-field"><span>Reviewer notes</span><textarea rows={4} maxLength={3000} value={note}
                onChange={e => setNotes(value => ({ ...value, [item.id]: e.target.value }))} placeholder="Record evidence and follow-up areas." /></label>
              <button className="button button-primary" disabled={saving === item.id || !complete || note.trim().length < 10}
                onClick={() => void action(item.id, { action: "employer_review", scores: current, notes: note }, "Human review saved.")}>
                {saving === item.id ? "Saving…" : item.employer_review ? "Update human review" : "Save human review"}</button>
              {item.employer_review && item.employer_reviewed_at && <p className="muted">Last reviewed {new Date(item.employer_reviewed_at).toLocaleString("en-IN")}</p>}
            </section>
          </>}
        </article>;
      })}
  </div>;
}
