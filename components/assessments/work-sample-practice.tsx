"use client";

import { useEffect, useState } from "react";
import { countCompleted, secondsRemaining, type WorkSampleBlueprint } from "@/lib/assessments/role-work-samples";

type Session = {
  version: number;
  expiresAt: number;
  answers: Record<string, string>;
  finished: boolean;
};

function readSession(value: string | null, blueprint: WorkSampleBlueprint): Session | null {
  if (!value) return null;
  try {
    const data: unknown = JSON.parse(value);
    if (!data || typeof data !== "object") return null;
    const session = data as Partial<Session>;
    if (session.version !== blueprint.version || typeof session.expiresAt !== "number" ||
      !Number.isFinite(session.expiresAt) || typeof session.finished !== "boolean" ||
      !session.answers || typeof session.answers !== "object" || Array.isArray(session.answers)) return null;
    const answers = Object.fromEntries(blueprint.tasks.map(task => [task.id,
      typeof session.answers?.[task.id] === "string" ? session.answers[task.id].slice(0, 8000) : ""]));
    return { version: session.version, expiresAt: session.expiresAt, finished: session.finished, answers };
  } catch {
    return null;
  }
}

export function WorkSamplePractice({ blueprint, candidateId }: { blueprint: WorkSampleBlueprint; candidateId: string }) {
  const storageKey = `zora:practice:${candidateId}:${blueprint.slug}`;
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { setSession(readSession(window.sessionStorage.getItem(storageKey), blueprint)); }
      catch { setStorageAvailable(false); }
      setNow(Date.now());
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [blueprint, storageKey]);

  useEffect(() => {
    if (!ready || !session) return;
    try { window.sessionStorage.setItem(storageKey, JSON.stringify(session)); }
    catch { const timer = window.setTimeout(() => setStorageAvailable(false), 0); return () => window.clearTimeout(timer); }
  }, [ready, session, storageKey]);

  useEffect(() => {
    if (!session || session.finished) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [session]);

  function start() {
    const time = Date.now();
    setNow(time);
    setSession({ version: blueprint.version, expiresAt: time + blueprint.durationMinutes * 60_000, answers: {}, finished: false });
  }

  function exportWorksheet() {
    if (!session) return;
    const content = [ `${blueprint.title} practice · v${blueprint.version}`, "Practice only. No qualification decision.",
      ...blueprint.tasks.map(task => `${task.title}\n${task.prompt}\n\n${session.answers[task.id] || "No response"}`),
      "Self-review rubric", ...blueprint.rubric.map(item => `${item.label}: ${item.evidence}`) ].join("\n\n");
    const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${blueprint.slug}-practice.txt`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (!ready) return <section className="panel"><p className="muted">Loading practice workspace…</p></section>;
  const remaining = session ? secondsRemaining(session.expiresAt, now) : 0;
  const finished = Boolean(session && (session.finished || remaining === 0));
  return <div className="assessment-page">
    <div className="assessment-title-row"><div><span className="ki-section-eyebrow">ROLE WORK SAMPLE · V{blueprint.version}</span>
      <h1>{blueprint.title}</h1><p>Practise engineering judgment across realistic work scenarios.</p></div>
      <span className="pill pill-blue">{blueprint.durationMinutes} minutes</span></div>
    {!storageAvailable && <div className="assessment-alert">Browser storage is unavailable. Your draft may be lost on refresh.</div>}
    {!session ? <>
      <section className="assessment-hero-card"><div className="assessment-hero-main"><span className="ki-section-eyebrow">PRACTICE WORKSPACE</span>
        <h2>Reason through the trade-offs.</h2><p>{blueprint.tasks.length} practical exercises covering the application stack.</p>
        <div className="assessment-facts"><span>{blueprint.durationMinutes} minutes</span><span>{blueprint.tasks.length} exercises</span><span>Self-review</span></div></div>
        <div className="assessment-hero-side"><strong>What is evaluated?</strong><p>{blueprint.rubric.map(item => item.label).join(" · ")}</p></div></section>
      <section className="panel assessment-instructions"><h3>Before you begin</h3><ul>{blueprint.instructions.map(item => <li key={item}>{item}</li>)}</ul>
        <p className="muted">Drafts stay in this browser tab. This practice does not submit work to an administrator.</p>
        <button className="button button-primary" onClick={start}>Start practice →</button></section>
    </> : <>
      <div className="assessment-submit-bar"><p>{countCompleted(blueprint, session.answers)} of {blueprint.tasks.length} exercises answered</p>
        <span className="pill pill-blue">{finished ? "Practice complete" : `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, "0")} remaining`}</span></div>
      {finished && <section className="panel"><h3>Review your work</h3><p className="muted">Compare your answers with these criteria. No qualification or hiring decision has been made.</p>
        <ul>{blueprint.rubric.map(item => <li key={item.id}><strong>{item.label}</strong> · {item.evidence}</li>)}</ul></section>}
      <div className="assessment-question-list">{blueprint.tasks.map((task, index) => <section className="panel assessment-question-card" key={task.id}>
        <div className="assessment-question-meta"><span>EXERCISE {index + 1}</span><span>{task.competency}</span></div>
        <h3>{task.title}</h3><p>{task.prompt}</p>
        <label className="assessment-review-notes">Your response<textarea rows={8} maxLength={8000} readOnly={finished}
          value={session.answers[task.id] || ""} onChange={event => { const value = event.target.value; setSession(current => current ? { ...current, answers: { ...current.answers, [task.id]: value } } : current); }}
          placeholder="Explain your approach, trade-offs and verification…" /></label>
      </section>)}</div>
      <div className="assessment-submit-bar">
        {finished ? <button className="button button-primary" onClick={exportWorksheet}>Download worksheet</button> :
          <button className="button button-primary" onClick={() => setSession(current => current ? { ...current, finished: true } : current)}>Finish practice</button>}
        <button className="button button-secondary" onClick={() => { if (window.confirm("Discard this practice session and start again?")) start(); }}>Restart</button>
      </div>
    </>}
  </div>;
}
