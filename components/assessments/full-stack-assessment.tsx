"use client";

import { useCallback, useEffect, useState } from "react";

type Task = {
  id: string;
  title: string;
  competency: string;
  prompt: string;
  minimumCharacters: number;
};

type Payload = {
  assessment: {
    slug: string;
    version: number;
    title: string;
    durationMinutes: number;
    instructions: string[];
    tasks: Task[];
  };
  eligibility: { status: string; updatedAt: string; reviewNotes?: string | null } | null;
  activeAttempt: { id: string; startedAt: string; expiresAt: string; status: string } | null;
};

type Attempt = NonNullable<Payload["activeAttempt"]>;
type Answers = Record<string, string>;

function formatTime(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function readDraft(candidateId: string, attemptId: string, tasks: Task[]): Answers {
  try {
    const value = window.sessionStorage.getItem(`zora:full-stack-official:${candidateId}:${attemptId}`);
    if (!value) return {};
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return Object.fromEntries(tasks.map(task => [
      task.id,
      typeof (parsed as Record<string, unknown>)[task.id] === "string"
        ? ((parsed as Record<string, unknown>)[task.id] as string).slice(0, 8000)
        : "",
    ]));
  } catch {
    return {};
  }
}

export function FullStackAssessment({ candidateId }: { candidateId: string }) {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [now, setNow] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/assessments/full-stack", { cache: "no-store" });
      const body = await response.json() as Payload & { error?: string };
      if (!response.ok) throw new Error(body.error || "Assessment unavailable.");
      setPayload(body);
      setAttempt(body.activeAttempt ?? null);
      setNow(Date.now());
      setSubmitted(false);
      if (body.activeAttempt) {
        setAnswers(readDraft(candidateId, body.activeAttempt.id, body.assessment.tasks));
      } else {
        setAnswers({});
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load assessment.");
    } finally {
      setLoading(false);
    }
  }, [candidateId]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (!attempt) return;
    const key = `zora:full-stack-official:${candidateId}:${attempt.id}`;
    try {
      window.sessionStorage.setItem(key, JSON.stringify(answers));
    } catch {
      const timer = window.setTimeout(() => setStorageAvailable(false), 0);
      return () => window.clearTimeout(timer);
    }
  }, [answers, attempt, candidateId]);

  useEffect(() => {
    if (!attempt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [attempt]);

  async function start() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/assessments/full-stack", { method: "POST" });
      const body = await response.json() as Attempt & { error?: string };
      if (!response.ok) throw new Error(body.error || "Could not start assessment.");
      setAttempt(body);
      setAnswers({});
      setNow(Date.now());
      setSubmitted(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start assessment.");
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!attempt || !payload || busy) return;
    const incomplete = payload.assessment.tasks.filter(task =>
      (answers[task.id] ?? "").trim().length < task.minimumCharacters
    );
    if (incomplete.length) {
      setError("Complete all four work samples with at least 40 characters each before submitting.");
      return;
    }
    if (remainingSeconds === 0) {
      setError("The assessment time has expired. Refresh to check your attempt status.");
      return;
    }
    if (!window.confirm("Submit your four written work samples for human review? You cannot edit them after submission.")) return;

    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/assessments/full-stack", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptId: attempt.id, answers }),
      });
      const body = await response.json() as { status?: string; error?: string; message?: string };
      if (!response.ok) throw new Error(body.error || "Submission failed.");
      if (body.status === "expired") throw new Error("The assessment time expired before the server received your submission.");
      try { window.sessionStorage.removeItem(`zora:full-stack-official:${candidateId}:${attempt.id}`); } catch { /* storage is optional */ }
      setAttempt(null);
      setSubmitted(true);
      setPayload(current => current ? { ...current, eligibility: { status: "pending_review", updatedAt: new Date().toISOString() } } : current);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Submission failed.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <section className="panel"><p className="muted">Loading official assessment…</p></section>;
  if (!payload) return <section className="panel"><div className="assessment-alert">{error || "Assessment unavailable."}</div><button className="button button-primary" onClick={() => void load()}>Try again</button></section>;

  const eligibility = payload.eligibility?.status ?? "not_started";
  const isBlocked = eligibility === "qualified" || eligibility === "pending_review";
  const remainingSeconds = attempt
    ? Math.max(0, Math.ceil((new Date(attempt.expiresAt).getTime() - now) / 1000))
    : 0;
  const expired = Boolean(attempt && remainingSeconds === 0);
  const completed = payload.assessment.tasks.filter(task => (answers[task.id] ?? "").trim().length >= task.minimumCharacters).length;

  if (submitted || eligibility === "pending_review" || eligibility === "qualified") {
    return <div className="assessment-page">
      <div className="assessment-title-row">
        <div><span className="ki-section-eyebrow">FULL STACK · HUMAN REVIEW</span><h1>{eligibility === "qualified" ? "Role qualification approved" : "Work sample submitted"}</h1>
          <p>{eligibility === "qualified" ? "A Zora reviewer approved your Full Stack qualification." : "Your written evidence is awaiting administrator review. No automatic score or qualification was generated."}</p>
        </div>
        <span className={eligibility === "qualified" ? "pill pill-green" : "pill pill-amber"}>{eligibility === "qualified" ? "Qualified" : "Pending review"}</span>
      </div>
      <section className="panel assessment-instructions">
        <h3>What happens next?</h3>
        <p className="muted">A human reviewer checks your responses against the published competency rubric and records a reasoned decision. Qualification only appears in employer search when you also keep employer discovery enabled in your candidate profile.</p>
      </section>
    </div>;
  }

  if (attempt) {
    return <div className="assessment-page">
      <div className="assessment-title-row">
        <div><span className="ki-section-eyebrow">OFFICIAL ROLE QUALIFICATION · V{payload.assessment.version}</span><h1>{payload.assessment.title}</h1>
          <p>Four short work samples. Explain the decision, trade-offs and verification—not just a list of tools.</p>
        </div>
        <div className={expired || remainingSeconds <= 180 ? "assessment-timer is-warning" : "assessment-timer"}>
          <small>TIME REMAINING</small><strong>{formatTime(remainingSeconds)}</strong>
        </div>
      </div>
      {error && <div className="assessment-alert" role="alert">{error}</div>}
      {!storageAvailable && <div className="assessment-alert">Browser draft storage is unavailable. Keep this page open until you submit.</div>}
      {expired && <div className="assessment-alert" role="alert">Time expired. Your responses are locked. Refresh to check the attempt status and start a new attempt if allowed.</div>}
      <div className="assessment-progress"><span style={{ width: (completed / payload.assessment.tasks.length * 100) + "%" }} /></div>
      <div className="assessment-progress-label"><span>{completed} of {payload.assessment.tasks.length} responses complete</span><span>40 characters minimum each</span></div>
      <div className="assessment-question-list">
        {payload.assessment.tasks.map((task, index) => (
          <section className="panel assessment-question-card" key={task.id}>
            <div className="assessment-question-meta"><span>WORK SAMPLE {index + 1} / {payload.assessment.tasks.length}</span><span>{task.competency}</span></div>
            <h3>{task.title}</h3>
            <p>{task.prompt}</p>
            <label className="assessment-review-notes">
              <strong>Your response</strong>
              <textarea rows={7} maxLength={8000} minLength={task.minimumCharacters} readOnly={expired || busy}
                value={answers[task.id] ?? ""}
                onChange={event => setAnswers(current => ({ ...current, [task.id]: event.target.value }))}
                placeholder="Explain the implementation, trade-offs and how you would verify it…" />
              <small>{(answers[task.id] ?? "").length}/8,000 characters · minimum {task.minimumCharacters}</small>
            </label>
          </section>
        ))}
      </div>
      <div className="assessment-submit-bar">
        <p>Your work is submitted for human review. There is no automatic pass/fail.</p>
        <button className="button button-primary" disabled={busy || expired || completed !== payload.assessment.tasks.length} onClick={() => void submit()}>
          {busy ? "Submitting…" : "Submit for human review →"}
        </button>
      </div>
    </div>;
  }

  return <div className="assessment-page">
    <div className="assessment-title-row">
      <div><span className="ki-section-eyebrow">ZORA ROLE ASSESSMENTS</span><h1>Show how you build and debug.</h1>
        <p>Official Full Stack qualification through four realistic engineering work samples.</p>
      </div>
      <span className={eligibility === "rejected" ? "pill pill-amber" : "pill pill-blue"}>{eligibility === "rejected" ? "Retake available" : "Human review required"}</span>
    </div>
    {eligibility === "rejected" && payload.eligibility?.reviewNotes && <section className="panel assessment-instructions">
      <span className="ki-section-eyebrow">HUMAN REVIEW FEEDBACK</span>
      <h3>What the reviewer noted</h3>
      <p>{payload.eligibility.reviewNotes}</p>
      <p className="muted">This feedback is from a human reviewer. Use it to prepare before attempting the role assessment again.</p>
    </section>}
    <section className="assessment-hero-card">
      <div className="assessment-hero-main"><span className="ki-section-eyebrow">ASSESSMENT · FULL STACK</span><h2>{payload.assessment.title}</h2>
        <p>Short, difficult scenarios covering frontend state, resilient APIs, safe database change and production incident response.</p>
        <div className="assessment-facts"><span>◷ {payload.assessment.durationMinutes} minutes</span><span>▤ {payload.assessment.tasks.length} work samples</span><span>◈ Human review</span></div>
      </div>
      <div className="assessment-hero-side"><strong>Evidence over guesswork</strong><p>Each response is reviewed against a competency rubric. The result is not an automated score or AI hiring recommendation.</p><span className="pill pill-blue">Version {payload.assessment.version}</span></div>
    </section>
    <section className="panel assessment-instructions">
      <h3>Before you begin</h3>
      <ul>{payload.assessment.instructions.map(line => <li key={line}>{line}</li>)}</ul>
      {error && <div className="assessment-alert" role="alert">{error}</div>}
      <button className="button button-primary" disabled={busy} onClick={() => void start()}>{busy ? "Preparing…" : "Start 25-minute assessment →"}</button>
    </section>
    <p className="assessment-footnote">Your submission is stored securely in Zora for administrator review. Completing practice or editing your profile never creates a qualification.</p>
  </div>;
}
