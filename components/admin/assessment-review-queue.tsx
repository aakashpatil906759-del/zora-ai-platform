"use client";

import { useCallback, useEffect, useState } from "react";

type Evidence = {
  questionId: string;
  competency: string;
  selectedOption?: string;
  correctOption?: string;
  isCorrect?: boolean;
  explanation?: string;
  pointsEarned?: number;
  pointsAvailable?: number;
  prompt?: string;
  candidateResponse?: string;
  reviewerGuidance?: string;
};
type Review = {
  attemptId: string;
  candidateId: string;
  candidateName: string;
  candidateEmail: string;
  assessmentSlug: string;
  assessmentVersion: number;
  startedAt: string;
  submittedAt: string | null;
  score: number | null;
  maxScore: number | null;
  feedback: Evidence[];
};
type Queue = { reviews: Review[]; pendingCount: number };

const dateLabel = (value: string | null) => value
  ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
  : "—";

export function AssessmentReviewQueue() {
  const [queue, setQueue] = useState<Queue>({ reviews: [], pendingCount: 0 });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/admin/assessment-reviews", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not load review queue.");
      setQueue(body as Queue);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load review queue.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function decide(review: Review, decision: "qualified" | "rejected") {
    const reviewerNotes = (notes[review.attemptId] || "").trim();
    if (reviewerNotes.length < 10) {
      setError("Add at least 10 characters of evidence-based reviewer notes before deciding.");
      return;
    }
    const label = decision === "qualified" ? "qualify" : "reject";
    const roleName = review.assessmentSlug.replaceAll("-", " ");
    if (!window.confirm("Confirm that you want to " + label + " " + review.candidateName + " for " + roleName + "?")) return;
    setBusyId(review.attemptId);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/v1/admin/assessment-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptId: review.attemptId, decision, notes: reviewerNotes }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Decision could not be saved.");
      setMessage("Review saved. The candidate's role status is now " + (decision === "qualified" ? "qualified." : "rejected."));
      setNotes((current) => { const next = { ...current }; delete next[review.attemptId]; return next; });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Decision could not be saved.");
    } finally {
      setBusyId("");
    }
  }

  return <section className="assessment-review-queue">
    <div className="assessment-review-toolbar">
      <div><span className="ki-section-eyebrow">HUMAN-IN-THE-LOOP</span><h2>Assessment review queue</h2><p>Review objective results or candidate-written work samples. Record a reasoned decision for every attempt.</p></div>
      <div className="assessment-review-count"><strong>{queue.pendingCount}</strong><span>awaiting review</span></div>
    </div>
    {error && <div className="assessment-alert" role="alert">{error}</div>}
    {message && <div className="assessment-success" role="status">{message}</div>}
    {loading ? <div className="panel"><p className="muted">Loading submissions…</p></div>
      : queue.reviews.length === 0 ? <div className="panel assessment-review-empty"><strong>No pending submissions</strong><p>New candidate submissions will appear here after they complete an assessment.</p><button className="button button-secondary" onClick={() => void load()}>Refresh queue</button></div>
      : <div className="assessment-review-list">{queue.reviews.map((review) => <article className="panel assessment-review-card" key={review.attemptId}>
        <div className="assessment-review-candidate">
          <div><span className="ki-section-eyebrow">{review.assessmentSlug.replaceAll("-", " ").toUpperCase()} · VERSION {review.assessmentVersion}</span><h3>{review.candidateName}</h3><p>{review.candidateEmail}</p></div>
          <div className="assessment-review-score"><strong>{review.score == null || review.maxScore == null ? "Manual review" : review.score + "/" + review.maxScore}</strong><span>{review.score == null ? "written evidence" : "objective score"}</span></div>
        </div>
        <div className="assessment-review-meta"><span>Submitted: {dateLabel(review.submittedAt)}</span><span>Started: {dateLabel(review.startedAt)}</span><span>Attempt: {review.attemptId.slice(0, 8)}</span></div>
        <details className="assessment-review-evidence" open>
          <summary>Answer evidence ({review.feedback?.length ?? 0} questions)</summary>
          <div className="assessment-feedback-list">{(review.feedback || []).map((item) => <div className="assessment-feedback-item" key={item.questionId}>
            <div className="assessment-feedback-top"><strong>{item.questionId.toUpperCase()} · {item.competency}</strong>{item.candidateResponse !== undefined ? <span className="pill pill-amber">Human review</span> : <span className={item.isCorrect ? "assessment-correct" : "assessment-incorrect"}>{item.isCorrect ? "Correct" : "Incorrect"} · {item.pointsEarned}/{item.pointsAvailable}</span>}</div>
            {item.candidateResponse !== undefined ? <>
              <p>{item.prompt}</p>
              <div className="evidence-answer"><strong>Candidate response</strong><p>{item.candidateResponse}</p></div>
              <p><strong>Reviewer guidance:</strong> {item.reviewerGuidance}</p>
            </> : <>
              <p>Candidate answer: {item.selectedOption || "Not answered"} · Expected answer: {item.correctOption}</p>
              <p>{item.explanation}</p>
            </>}
          </div>)}</div>
        </details>
        <label className="assessment-review-notes"><strong>Reviewer notes (required)</strong><textarea rows={3} minLength={10} maxLength={3000} placeholder="Describe the evidence reviewed, strengths, gaps and rationale for your decision…" value={notes[review.attemptId] || ""} onChange={(event) => setNotes((current) => ({ ...current, [review.attemptId]: event.target.value }))} /></label>
        <div className="assessment-review-actions"><span>Decision is recorded with your admin identity and timestamp.</span><div><button className="button button-secondary" disabled={Boolean(busyId)} onClick={() => void decide(review, "rejected")}>{busyId === review.attemptId ? "Saving…" : "Reject qualification"}</button><button className="button button-primary" disabled={Boolean(busyId)} onClick={() => void decide(review, "qualified")}>{busyId === review.attemptId ? "Saving…" : "Approve qualification"}</button></div></div>
      </article>)}</div>}
  </section>;
}
