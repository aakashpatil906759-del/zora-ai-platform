"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { JobInterviewEvidence, questionText, type InterviewMessage } from "@/components/interview/job-interview-evidence";
import { InterviewReportEvidence } from "@/components/interview/interview-report-evidence";
import { defaultInterviewSettings, type InterviewSettings, type InterviewReport, type EvidenceObservation } from "@/lib/job-interview-v2";
import { InterviewGenerationError, interviewRecovery } from "@/lib/job-interview-recovery";
import { providerFallbackNotice } from "@/lib/ai-provider-notice";

type Report = InterviewReport;
type Interview = {
  id: string; status: string; answer_count: number; transcript: InterviewMessage[];
  ai_report: Report | null; created_at: string; submitted_at: string | null;
  interview_settings?: InterviewSettings;
  jobs: { title: string; role_family: string; employer_company_name: string | null } | null;
};
type Turn = { session_complete: boolean; feedback_summary: string; strengths: string[]; improvement_areas: string[]; next_steps: string[]; evidence: EvidenceObservation[]; unanswered_areas: string[] };
type PendingCheck = { id: string; previousCount: number; answer: string; reason: string };
type Recognition = {
  lang: string; interimResults: boolean; maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null; onend: (() => void) | null;
  start: () => void; stop: () => void;
};
type SpeechWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

export function CandidateJobAIInterviews({ compact = false }: { compact?: boolean }) {
  const [items, setItems] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<Interview | null>(null);
  const [answer, setAnswer] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [voiceState, setVoiceState] = useState<"ready" | "speaking" | "listening">("ready");
  const [speechAvailable, setSpeechAvailable] = useState(false);
  const [readAvailable, setReadAvailable] = useState(false);
  const [online, setOnline] = useState(true);
  const [pendingCheck, setPendingCheck] = useState<PendingCheck | null>(null);
  const pendingChecks = useRef<Record<string, PendingCheck>>({});
  const submitting = useRef(false);
  const [notice, setNotice] = useState("");
  const recognition = useRef<Recognition | null>(null);

  const stopVoice = useCallback(() => {
    recognition.current?.stop();
    recognition.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    setVoiceState("ready");
  }, []);

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/v1/job-ai-interviews", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not load interviews.");
      setItems(body.interviews ?? []);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load interviews."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const w = window as SpeechWindow;
      setSpeechAvailable(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
      setReadAvailable("speechSynthesis" in window);
      setOnline(navigator.onLine);
      void load();
    }, 0);
    const updateOnline = () => setOnline(navigator.onLine);
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
      recognition.current?.stop();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, [load]);

  async function post(body: object) {
    const response = await fetch("/api/v1/job-ai-interviews", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) {
      if (result.category && result.provider) throw new InterviewGenerationError(result.error || "AI generation failed.");
      throw new Error(result.error || "Could not update the interview.");
    }
    setNotice(providerFallbackNotice(result.provider));
    return result as { transcript: InterviewMessage[]; answerCount: number; turn: Turn; settings: InterviewSettings };
  }

  async function fetchInterview(id: string): Promise<Interview | undefined> {
    const response = await fetch(`/api/v1/job-ai-interviews?interviewId=${encodeURIComponent(id)}`, { cache: "no-store" });
    if (!response.ok) throw new Error("Could not check saved progress.");
    const body = await response.json() as { interviews?: Interview[] };
    return body.interviews?.find(item => item.id === id);
  }

  async function checkProgress(pending: PendingCheck) {
    try {
      const latest = await fetchInterview(pending.id);
      if (!latest) throw new Error("Interview unavailable.");
      const recovery = interviewRecovery(latest.transcript, latest.answer_count, pending.previousCount, pending.answer);
      delete pendingChecks.current[pending.id];
      setActive(latest); setPendingCheck(null);
      if (recovery === "saved") {
        setAnswer(""); setDrafts(value => ({ ...value, [pending.id]: "" }));
        setError(""); setNotice("Your answer was saved. The interview is up to date.");
      } else {
        setError(recovery === "changed"
          ? "Progress changed in another session. Review the current question and your draft before continuing."
          : `${pending.reason} Your answer was not found in the saved conversation. Review your draft before retrying.`);
      }
    } catch {
      setPendingCheck(pending);
      setError("We could not confirm whether your answer was saved. Check saved progress before retrying.");
    }
  }

  async function start(item: Interview) {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true); setError("");
    try {
      const result = await post({ action: "start", interviewId: item.id, consentAcknowledged: consent });
      setActive({ ...item, status: "in_progress", transcript: result.transcript, answer_count: result.answerCount, interview_settings: result.settings });
      setAnswer(""); setConsent(false); await load();
    } catch (e) {
      if (e instanceof InterviewGenerationError) { setError(e.message); return; }
      try {
        const latest = await fetchInterview(item.id);
        if (latest && (latest.status === "in_progress" || latest.status === "submitted")) {
          setActive(latest); setConsent(false); setNotice("Your interview is ready to continue."); return;
        }
      } catch { /* Keep the original error if progress is unavailable. */ }
      setError(e instanceof Error ? e.message : "Could not start the interview.");
    }
    finally { submitting.current = false; setBusy(false); }
  }

  function open(item: Interview) {
    stopVoice(); setAnswer(drafts[item.id] ?? ""); setActive(item); setError(""); setNotice("");
    const pending = pendingChecks.current[item.id];
    if (pending) {
      setAnswer(pending.answer); setPendingCheck(pending); setBusy(true);
      void checkProgress(pending).finally(() => setBusy(false));
    }
  }
  function exit() {
    stopVoice();
    if (active) setDrafts(value => ({ ...value, [active.id]: answer }));
    setAnswer(""); setActive(null); setConsent(false); setError(""); setNotice(""); setPendingCheck(null); void load();
  }

  const question = active?.transcript.filter(m => m.role === "assistant").at(-1);
  const settings = active?.interview_settings ?? defaultInterviewSettings;
  function readQuestion() {
    if (!question || !readAvailable) return;
    stopVoice();
    const utterance = new SpeechSynthesisUtterance(questionText(question.content));
    utterance.lang = "en-IN";
    utterance.onstart = () => setVoiceState("speaking");
    utterance.onend = () => setVoiceState("ready");
    utterance.onerror = () => setVoiceState("ready");
    window.speechSynthesis.speak(utterance);
  }
  function dictate() {
    if (voiceState === "listening") { stopVoice(); return; }
    stopVoice();
    const w = window as SpeechWindow;
    const Constructor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Constructor) { setError("Voice typing is unavailable in this browser. Type your answer instead."); return; }
    const instance = new Constructor();
    instance.lang = "en-IN"; instance.interimResults = false; instance.maxAlternatives = 1;
    instance.onresult = event => {
      const spoken = event.results[0]?.[0]?.transcript ?? "";
      setAnswer(value => (value ? value + " " : "") + spoken);
    };
    instance.onerror = () => { setError("Voice input stopped. You can continue by typing."); setVoiceState("ready"); };
    instance.onend = () => { recognition.current = null; setVoiceState("ready"); };
    recognition.current = instance;
    try { instance.start(); setError(""); setVoiceState("listening"); }
    catch { recognition.current = null; setError("Voice input could not start. You can type instead."); }
  }

  async function submit() {
    if (!active || pendingCheck || submitting.current || answer.trim().length < 10) return;
    submitting.current = true;
    stopVoice(); setBusy(true); setError(""); setNotice("");
    try {
      const result = await post({ action: "answer", interviewId: active.id, answer, expectedAnswerCount: active.answer_count });
      const report = result.turn.session_complete ? {
        summary: result.turn.feedback_summary, strengths: result.turn.strengths,
        improvement_areas: result.turn.improvement_areas, next_steps: result.turn.next_steps,
        evidence: result.turn.evidence, unanswered_areas: result.turn.unanswered_areas,
      } : null;
      setActive({ ...active, status: report ? "submitted" : "in_progress", transcript: result.transcript, answer_count: result.answerCount, ai_report: report });
      setDrafts(value => ({ ...value, [active.id]: "" }));
      setAnswer(""); await load();
    } catch (e) {
      if (e instanceof InterviewGenerationError) {
        setError(`${e.message} Your draft is still here. Try again when ready.`);
        return;
      }
      const pending = { id: active.id, previousCount: active.answer_count, answer, reason: e instanceof Error ? e.message : "Submission failed." };
      pendingChecks.current[active.id] = pending;
      setPendingCheck(pending); await checkProgress(pending);
    } finally { submitting.current = false; setBusy(false); }
  }

  if (compact) {
    const pending = items.filter(item => item.status === "invited" || item.status === "in_progress");
    const completed = items.filter(item => item.status === "submitted").length;
    return <div>{loading ? <p className="muted">Loading invitations…</p> : error ? <p role="alert">{error}</p> :
      pending.length ? <div className="compact-interview-list">{pending.map(item =>
        <div key={item.id}><strong>{item.jobs?.title ?? "Job interview"}</strong><span className="pill pill-blue">{item.status.replaceAll("_", " ")}</span></div>
      )}</div> : <p className="muted">No pending AI interview invitations.</p>}
      {completed > 0 && <p className="muted">{completed} submitted interview{completed === 1 ? "" : "s"} in history.</p>}
      <Link href="/candidate/ai-interviews" className="text-link">View interview workspace and history →</Link>
    </div>;
  }

  if (active?.status === "submitted") {
    const report = active.ai_report;
    return <section className="job-interview-workspace">
      <button className="button button-secondary" onClick={exit}>← All interviews</button>
      <div className="interview-hero result-hero"><div><span className="eyebrow">INTERVIEW RESULTS</span><h2>Interview submitted</h2>
        <p>{active.jobs?.title ?? "Job interview"} · {active.answer_count} answers saved</p></div><span className="pill pill-green">Complete</span></div>
      <div className="panel"><span className="eyebrow">AI SUMMARY</span><h3>Evidence and feedback</h3><p>{report?.summary ?? "No saved summary is available."}</p>
        {notice && <p role="status">{notice}</p>}
        <div className="feedback-columns"><div><h4>Strengths</h4><ul>{(report?.strengths ?? []).map((v,i) => <li key={i}>{v}</li>)}</ul></div>
          <div><h4>Areas to explore</h4><ul>{(report?.improvement_areas ?? []).map((v,i) => <li key={i}>{v}</li>)}</ul></div></div>
        <h4>Suggested next steps</h4><ul>{(report?.next_steps ?? []).map((v,i) => <li key={i}>{v}</li>)}</ul>
        <InterviewReportEvidence report={report} />
        <p className="privacy-note">The inviting employer can review your transcript. AI feedback does not decide hiring outcomes.</p>
      </div>
      <details className="panel"><summary>Review your interview transcript</summary><JobInterviewEvidence transcript={active.transcript} /></details>
    </section>;
  }

  if (active?.status === "in_progress") {
    return <section className="job-interview-workspace">
      <div className="workspace-toolbar"><button className="button button-secondary" onClick={exit} disabled={busy}>← Pause and exit</button>
        <span className={"pill " + (online ? "pill-green" : "pill-amber")}>{online ? "Online" : "Offline"}</span></div>
      <div className="interview-room-grid"><div className="room-main">
        <div className="panel question-panel"><div className="room-progress-label"><span>Question {Math.min(active.answer_count + 1, settings.length)} of {settings.length}</span><span>{active.answer_count} answered</span></div>
          <div className="room-progress" aria-label={`${active.answer_count} of ${settings.length} answers saved`}>{Array.from({length: settings.length}, (_, i) => <span key={i} className={i < active.answer_count ? "done" : i === active.answer_count ? "current" : ""} />)}</div>
          <span className="eyebrow">ZORA INTERVIEWER{question?.strategy === "follow_up" ? " · FOLLOW-UP" : ""}</span><h2>{question ? questionText(question.content) : "Your next question is unavailable."}</h2>
          {readAvailable && <button className="button button-secondary" type="button" onClick={readQuestion}>Read question aloud</button>}
        </div>
        <form className="panel answer-panel" onSubmit={e => { e.preventDefault(); void submit(); }}>
          <label htmlFor="job-ai-answer">Your answer</label>
          <p className="muted">Explain your approach, trade-offs and relevant examples. Review dictated text before submitting.</p>
          <textarea id="job-ai-answer" rows={7} maxLength={3000} minLength={10} value={answer} onChange={e => setAnswer(e.target.value)} disabled={busy} placeholder="Write your answer here…" />
          <div className="answer-form-footer"><span className="muted">{answer.length}/3000</span>
            {speechAvailable && <button className="button button-secondary" type="button" onClick={dictate} disabled={busy}>{voiceState === "listening" ? "Stop listening" : "Dictate answer"}</button>}
            <button className="button button-primary" disabled={busy || !!pendingCheck || !online || answer.trim().length < 10}>{busy ? "Submitting…" : "Submit answer →"}</button></div>
        </form>
      </div><aside className="room-side"><div className="interviewer-presence"><div className={"voice-orb " + voiceState} aria-hidden="true"><span /></div>
        <strong>Zora AI interviewer</strong><span role="status">{voiceState === "speaking" ? "Speaking" : voiceState === "listening" ? "Listening" : busy ? "Preparing next turn" : "Ready"}</span></div>
        <div className="panel room-note"><h4>Interview details</h4><p>{active.jobs?.title ?? "Job interview"}</p>
          <p className="privacy-note">Submitted answers are saved and shared with the inviting employer. Browser voice services may process speech. Zora does not store audio recordings.</p>
        </div></aside></div>
      <details className="panel" open><summary>Saved conversation</summary><JobInterviewEvidence transcript={active.transcript} /></details>
      {notice && <p role="status">{notice}</p>}
      {error && <div className="assessment-alert" role="alert">{error} {pendingCheck
        ? <button className="button button-secondary" disabled={busy || !online} onClick={() => { setBusy(true); void checkProgress(pendingCheck).finally(() => setBusy(false)); }}>Check saved progress</button>
        : <button className="button button-secondary" onClick={exit}>Return to interview list</button>}</div>}
      {answer && <p className="privacy-note">Your draft stays in this page while you pause. Only submitted answers are saved to the server.</p>}
    </section>;
  }

  if (active) {
    return <section className="job-interview-workspace">
      <button className="button button-secondary" onClick={exit}>← All interviews</button>
      <div className="interview-hero"><div><span className="eyebrow">INTERVIEW SETUP</span><h2>{active.jobs?.title ?? "Job interview"}</h2>
        <p>{active.jobs?.employer_company_name ?? "Inviting employer"} · {active.jobs?.role_family?.replaceAll("-", " ") ?? "Technical role"}</p></div></div>
      <div className="setup-grid"><div className="panel"><h3>What to expect</h3><div className="setup-facts">
        <div><span className="field-caption">Focus</span><strong>{settings.focus.map(x => x.replaceAll("_", " ")).join(" · ")}</strong></div>
        <div><span className="field-caption">Length</span><strong>{settings.length} questions · {settings.difficulty} difficulty</strong></div>
        <div><span className="field-caption">Interaction</span><strong>Text or browser voice</strong></div></div>
        <p>Questions respond to your answers and the job requirements. Take time to explain your reasoning. You can leave and return after submitting a turn.</p>
      </div><div className="panel"><h3>Before you begin</h3><p>Your answers are sent to the configured Google Gemini or OpenAI provider and the saved transcript is available to the inviting employer. Optional dictation asks your browser for microphone access and may use its speech service. Zora does not record audio. AI feedback supports human review.</p>
        <label className="consent-row"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /><span>I consent to this use of my answers and will avoid sensitive personal information.</span></label>
        <button className="button button-primary" disabled={!consent || busy || !online} onClick={() => void start(active)}>{busy ? "Preparing…" : "Start interview →"}</button>
      </div></div>{error && <p className="assessment-alert" role="alert">{error}</p>}
    </section>;
  }

  return <section className="job-interview-workspace">
    {error && <div className="assessment-alert" role="alert">{error} <button className="button button-secondary" onClick={() => void load()}>Retry</button></div>}
    {loading ? <p className="muted">Loading interview invitations…</p> : error ? null : items.length === 0 ?
      <div className="empty-state">No AI interview invitations yet. Employers may invite you after shortlisting your application.</div> :
      <div className="invitation-grid">{items.map(item => <article className="panel invitation-card" key={item.id}>
        <div className="evidence-meta"><span className="eyebrow">JOB INTERVIEW</span><span className={"pill " + (item.status === "submitted" ? "pill-green" : item.status === "cancelled" ? "pill-amber" : "pill-blue")}>{item.status.replaceAll("_", " ")}</span></div>
        <h3>{item.jobs?.title ?? "Job interview"}</h3><p className="muted">{item.jobs?.employer_company_name ?? "Inviting employer"} · {item.jobs?.role_family?.replaceAll("-", " ") ?? "Technical role"}</p>
        <p>{item.answer_count}/{item.interview_settings?.length ?? 6} answers saved</p>
        {item.status === "invited" && <button className="button button-primary" onClick={() => { setConsent(false); open(item); }}>Review setup →</button>}
        {item.status === "in_progress" && <button className="button button-primary" onClick={() => open(item)}>Continue interview →</button>}
        {item.status === "submitted" && <button className="button button-secondary" onClick={() => open(item)}>View results →</button>}
      </article>)}</div>}
  </section>;
}
