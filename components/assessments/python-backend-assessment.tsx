"use client";

import { useCallback, useEffect, useState } from "react";
import type { AssessmentAttempt, AssessmentQuestion, AssessmentSubmissionResult, PythonBackendAssessment as AssessmentDefinition } from "@/lib/assessments/python-backend-v1";
import { getRemainingSeconds } from "@/lib/assessments/python-backend-v1";

type Payload = { assessment: AssessmentDefinition; activeAttempt: AssessmentAttempt | null; eligibility: { status: string; updatedAt: string; reviewNotes?: string | null } | null };
const fmt = (s: number) => ("0" + Math.floor(s / 60)).slice(-2) + ":" + ("0" + (s % 60)).slice(-2);

export function PythonBackendAssessment() {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [attempt, setAttempt] = useState<AssessmentAttempt | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<AssessmentSubmissionResult | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/v1/assessments/python-backend", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Assessment unavailable.");
      setPayload(body as Payload);
      setAttempt((body.activeAttempt as AssessmentAttempt | null) ?? null);
      if (body.activeAttempt) setRemaining(getRemainingSeconds(body.activeAttempt.expiresAt));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load assessment.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);
  useEffect(() => {
    if (!attempt || result) return;
    const timer = window.setInterval(() => setRemaining(getRemainingSeconds(attempt.expiresAt)), 1000);
    return () => window.clearInterval(timer);
  }, [attempt, result]);

  async function start() {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/v1/assessments/python-backend", { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not start assessment.");
      setAttempt(body as AssessmentAttempt);
      setRemaining(getRemainingSeconds(body.expiresAt));
      setAnswers({}); setResult(null);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not start assessment."); }
    finally { setBusy(false); }
  }

  async function submit() {
    if (!attempt || busy || !payload) return;
    const unanswered = payload.assessment.questions.length - Object.keys(answers).length;
    const message = unanswered ? "You have " + unanswered + " unanswered questions. Submit anyway? They receive zero points." : "Submit now? You cannot change answers afterwards.";
    if (!window.confirm(message)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/v1/assessments/python-backend/" + attempt.id + "/submit", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answers })
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Submission failed.");
      setResult(body as AssessmentSubmissionResult); setAttempt(null);
    } catch (e) { setError(e instanceof Error ? e.message : "Submission failed."); }
    finally { setBusy(false); }
  }

  if (loading) return <section className="panel"><p className="muted">Loading assessment...</p></section>;
  if (!payload) return <section className="panel"><div className="assessment-alert">{error || "Assessment unavailable."}</div><button className="button button-primary" onClick={() => void load()}>Try again</button></section>;

  const questions = payload.assessment.questions;
  const answered = Object.keys(answers).length;
  const eligibility = payload.eligibility?.status ?? "not_started";
  const eligibilityLabel = eligibility === "pending_review" ? "Pending human review" : eligibility === "qualified" ? "Qualified for this role" : eligibility === "rejected" ? "Review completed" : "Not yet qualified";

  if (result) {
    const pct = result.maxScore ? Math.round(result.score * 100 / result.maxScore) : 0;
    return <div className="assessment-page">
      <div className="assessment-title-row"><div><span className="ki-section-eyebrow">SUBMISSION RECEIVED</span><h1>Technical screen submitted</h1><p>Your objective result is ready. A human review is still required before qualification.</p></div><span className="pill pill-amber">Pending human review</span></div>
      <section className="panel assessment-result-summary">
        <div><span className="assessment-metric-label">Objective result</span><strong>{result.score}/{result.maxScore}</strong><small>{pct}% · scenario questions</small></div>
        <div className="assessment-review-note"><strong>What happens next?</strong><p>A reviewer must check the evidence and approve or reject role qualification. This score alone does not make your profile searchable.</p></div>
      </section>
      <section className="panel"><h3>Answer explanations</h3><div className="assessment-feedback-list">
        {result.feedback.map((item) => <article className="assessment-feedback-item" key={item.questionId}>
          <div className="assessment-feedback-top"><strong>{item.questionId.toUpperCase()} · {item.competency}</strong><span className={item.isCorrect ? "assessment-correct" : "assessment-incorrect"}>{item.isCorrect ? "Correct" : "Review this concept"}</span></div>
          <p>{item.explanation}</p>
        </article>)}
      </div></section>
      <button className="button button-secondary" onClick={() => { setResult(null); void load(); }}>Back to assessments</button>
    </div>;
  }

  if (attempt) return <div className="assessment-page">
    <div className="assessment-title-row"><div><span className="ki-section-eyebrow">ROLE QUALIFICATION · ROUND 1</span><h1>{payload.assessment.title}</h1><p>Choose the strongest engineering response in each production-oriented scenario.</p></div><div className={remaining <= 300 ? "assessment-timer is-warning" : "assessment-timer"}><small>TIME REMAINING</small><strong>{fmt(remaining)}</strong></div></div>
    {error && <div className="assessment-alert">{error}</div>}
    <div className="assessment-progress"><span style={{ width: (questions.length ? answered * 100 / questions.length : 0) + "%" }} /></div>
    <div className="assessment-progress-label"><span>{answered} of {questions.length} answered</span><span>{questions.length - answered} remaining</span></div>
    <div className="assessment-question-list">{questions.map((q: AssessmentQuestion, index) => <section className="panel assessment-question-card" key={q.id}>
      <div className="assessment-question-meta"><span>QUESTION {index + 1} / {questions.length}</span><span>{q.competency}</span><span>{q.points} point</span></div>
      <h3>{q.prompt}</h3>
      <div className="assessment-options">{q.options.map((option, i) => {
        const letter = String.fromCharCode(65 + i);
        return <label className={answers[q.id] === letter ? "assessment-option selected" : "assessment-option"} key={letter}>
          <input type="radio" name={q.id} value={letter} checked={answers[q.id] === letter} onChange={() => setAnswers((current) => ({ ...current, [q.id]: letter }))} />
          <span className="assessment-option-letter">{letter}</span><span>{option}</span>
        </label>;
      })}</div>
    </section>)}</div>
    <div className="assessment-submit-bar"><p>{answered} answers selected. Unanswered questions receive zero points.</p><button className="button button-primary" disabled={busy} onClick={() => void submit()}>{busy ? "Submitting..." : "Submit technical screen"}</button></div>
  </div>;

  return <div className="assessment-page">
    <div className="assessment-title-row"><div><span className="ki-section-eyebrow">ZORA ROLE ASSESSMENTS</span><h1>Demonstrate your <span>engineering judgement.</span></h1><p>Start with a Python Backend technical screen built around decisions developers face in production systems.</p></div><span className={eligibility === "qualified" ? "pill pill-green" : "pill pill-amber"}>{eligibilityLabel}</span></div>
    {eligibility === "rejected" && payload.eligibility?.reviewNotes && <section className="panel assessment-instructions">
      <span className="ki-section-eyebrow">HUMAN REVIEW FEEDBACK</span>
      <h3>What the reviewer noted</h3>
      <p>{payload.eligibility.reviewNotes}</p>
      <p className="muted">This feedback is from a human reviewer. Use it to prepare before attempting the role assessment again.</p>
    </section>}
    <section className="assessment-hero-card">
      <div className="assessment-hero-main"><span className="ki-section-eyebrow">ASSESSMENT 01 · PYTHON BACKEND</span><h2>{payload.assessment.title}</h2><p>Scenario questions covering Python correctness, async behaviour, transactions, API reliability, database performance, security, concurrency and testing.</p><div className="assessment-facts"><span>◷ {payload.assessment.durationMinutes} minutes</span><span>▤ {payload.assessment.questionCount} questions</span><span>◈ Human review required</span></div></div>
      <div className="assessment-hero-side"><strong>Evidence over guesswork</strong><p>Your objective score is one part of an evidence-based review, not an automatic hiring decision.</p><span className="pill pill-blue">Version {payload.assessment.version}</span></div>
    </section>
    <section className="panel assessment-instructions"><h3>Before you begin</h3><ul>{payload.assessment.instructions.map((line) => <li key={line}>{line}</li>)}</ul>
      <div className="assessment-trust-note"><strong>Trust commitment</strong><p>Zora does not use accent, facial expression, eye contact or inferred emotion to assess technical ability. A score will not automatically pass or reject you.</p></div>
      {error && <div className="assessment-alert">{error}</div>}
      <button className="button button-primary" disabled={busy || eligibility === "qualified" || eligibility === "pending_review"} onClick={() => void start()}>{busy ? "Preparing..." : eligibility === "qualified" ? "Already qualified for this role" : eligibility === "pending_review" ? "Awaiting human review" : payload.activeAttempt ? "Resume assessment" : "Start 30-minute assessment →"}</button>
    </section>
    <p className="assessment-footnote">This is Zora&apos;s first technical-screen pilot, not a complete production coding assessment. Automatic scoring does not grant employer-search eligibility.</p>
  </div>;
}
