"use client";

import { providerFallbackNotice } from "@/lib/ai-provider-notice";

import { useMemo, useState } from "react";
import type { FormEvent } from "react";

type ChatMessage = { role: "assistant" | "user"; content: string; competency?: string; why?: string };
type InterviewTurn = {
  question: string;
  competency: string;
  why_this_question: string;
  session_complete: boolean;
  feedback_summary: string;
  strengths: string[];
  improvement_areas: string[];
  next_steps: string[];
};

type ExperienceLevel = "beginner" | "intermediate" | "advanced";

export function PracticeInterview() {
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>("intermediate");
  const [consentAcknowledged, setConsentAcknowledged] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);
  const [started, setStarted] = useState(false);
  const [complete, setComplete] = useState(false);
  const [turn, setTurn] = useState<InterviewTurn | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const answerCount = useMemo(() => messages.filter((message) => message.role === "user").length, [messages]);
  const retryPending = Boolean(error) && messages.length > 0 && messages[messages.length - 1]?.role === "user";

  async function requestTurn(action: "start" | "answer", nextMessages: ChatMessage[]) {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/ai-interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          roleFamily: "python-backend",
          experienceLevel,
          consentAcknowledged,
          messages: nextMessages,
        }),
      });
      const payload = await response.json() as { turn?: InterviewTurn; error?: string; provider?: unknown };
      setNotice(providerFallbackNotice(payload.provider));
      if (!response.ok || !payload.turn) {
        throw new Error(payload.error || "The interview could not continue.");
      }

      setTurn(payload.turn);
      if (payload.turn.session_complete) {
        setComplete(true);
      } else {
        setMessages([...nextMessages, {
          role: "assistant",
          content: payload.turn.question,
          competency: payload.turn.competency,
          why: payload.turn.why_this_question,
        }]);
      }
      setStarted(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function startInterview() {
    if (!consentAcknowledged) {
      setError("Please read and acknowledge the AI data-use notice before starting.");
      return;
    }
    setMessages([]);
    setTurn(null);
    setComplete(false);
    await requestTurn("start", []);
  }

  async function submitAnswer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanAnswer = answer.trim();
    if (!cleanAnswer || loading || complete) return;
    const nextMessages: ChatMessage[] = [...messages, { role: "user", content: cleanAnswer }];
    setAnswer("");
    setMessages(nextMessages);
    await requestTurn("answer", nextMessages);
  }

  function resetInterview() {
    setMessages([]);
    setAnswer("");
    setTurn(null);
    setError("");
    setStarted(false);
    setComplete(false);
  }

  const visibleMessages = messages;

  return (
    <div className="interview-page">
      <div className="interview-heading">
        <div>
          <span className="eyebrow">ZORA AI · PRACTICE MODE</span>
          <h1>Python Backend <span>AI Interview</span></h1>
          <p>Practice with an adaptive AI interviewer that follows your technical reasoning and gives you specific learning feedback.</p>
        </div>
        <div className="interview-meta-card">
          <span className="pill pill-blue">Practice only</span>
          <strong>Up to 6 questions</strong>
          <span>About 15–25 minutes</span>
        </div>
      </div>

      <div className="interview-disclaimer">
        <strong>This is not a hiring assessment.</strong> It does not produce a score, pass/fail decision or Zora qualification. Your answers are not saved to your Zora profile in this prototype.
      </div>
      {notice && <p role="status">{notice}</p>}

      {!started && (
        <section className="panel interview-setup">
          <div className="interview-section-kicker">BEFORE YOU BEGIN</div>
          <h2>Set up your practice session</h2>
          <p className="muted">The interviewer will adapt question depth to your selected experience level.</p>
          <div className="form-field">
            <label htmlFor="experience-level">Your experience level</label>
            <select id="experience-level" value={experienceLevel} onChange={(event) => setExperienceLevel(event.target.value as ExperienceLevel)}>
              <option value="beginner">Beginner / 0–1 years</option>
              <option value="intermediate">Intermediate / 1–3 years</option>
              <option value="advanced">Advanced / 3+ years</option>
            </select>
          </div>
          <label className="consent-row">
            <input type="checkbox" checked={consentAcknowledged} onChange={(event) => setConsentAcknowledged(event.target.checked)} />
            <span>I understand that my interview answers will be sent to the configured AI provider to generate questions and feedback. I will not enter passwords, contact details or sensitive personal information.</span>
          </label>
          <p className="privacy-note">The configured provider may be Google Gemini or OpenAI. If fallback is enabled, both may receive the request. Review the <a href="https://ai.google.dev/gemini-api/docs/usage-policies" target="_blank" rel="noreferrer">Google data terms</a> and <a href="https://developers.openai.com/api/docs/guides/your-data" target="_blank" rel="noreferrer">OpenAI data controls</a>.</p>
          <button className="button button-primary" type="button" onClick={startInterview} disabled={loading || !consentAcknowledged}>
            {loading ? "Preparing your interview…" : "Start AI practice interview →"}
          </button>
          {error && <p className="form-note error" role="alert">{error}</p>}
        </section>
      )}

      {started && (
        <section className="interview-workspace">
          <div className="interview-chat panel">
            <div className="panel-header interview-chat-header">
              <div>
                <div className="interview-section-kicker">LIVE PRACTICE SESSION</div>
                <h2>Zora technical interviewer</h2>
              </div>
              <span className="pill pill-blue">{complete ? "Completed" : `${Math.min(answerCount + 1, 6)} / 6 questions`}</span>
            </div>

            <div className="interview-message-list" aria-live="polite">
              {visibleMessages.map((message, index) => (
                <div className={`interview-message ${message.role === "user" ? "candidate-message" : "ai-message"}`} key={`${message.role}-${index}`}>
                  <div className="message-author">{message.role === "user" ? "YOU" : "ZORA AI INTERVIEWER"}</div>
                  <p>{message.content}</p>
                  {message.role === "assistant" && message.competency && <span className="message-competency">Competency: {message.competency}</span>}
                </div>
              ))}
              {loading && <div className="interview-thinking"><span className="thinking-dot"/><span className="thinking-dot"/><span className="thinking-dot"/> Zora is thinking through your response…</div>}
            </div>

            {!complete && (
              <form className="interview-answer-form" onSubmit={submitAnswer}>
                <label htmlFor="candidate-answer">Your answer</label>
                <textarea id="candidate-answer" rows={4} maxLength={3000} value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder="Explain your approach. You can include examples, trade-offs or code snippets…" disabled={loading || retryPending}/>
                <div className="answer-form-footer">
                  <span>{answer.length}/3000 characters · Be specific about your reasoning.</span>
                  <button className="button button-primary" type="submit" disabled={loading || retryPending || !answer.trim()}>{loading ? "Sending…" : "Send answer →"}</button>
                </div>
              </form>
            )}
            {error && (
              <div className="interview-retry-row">
                <p className="form-note error" role="alert">{error}</p>
                {messages.length > 0 && messages[messages.length - 1]?.role === "user" && !complete && (
                  <button className="button button-secondary" type="button" disabled={loading} onClick={() => requestTurn("answer", messages)}>Retry AI response</button>
                )}
              </div>
            )}
          </div>

          {complete && turn && (
            <aside className="panel interview-feedback">
              <span className="pill pill-green">Practice session complete</span>
              <h2>Your learning feedback</h2>
              <p>{turn.feedback_summary}</p>
              <div className="feedback-columns">
                <div>
                  <h3>What went well</h3>
                  {turn.strengths.length ? <ul>{turn.strengths.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p className="muted">No specific strengths were identified in this short session.</p>}
                </div>
                <div>
                  <h3>Areas to practise</h3>
                  {turn.improvement_areas.length ? <ul>{turn.improvement_areas.map((item, index) => <li key={index}>{item}</li>)}</ul> : <p className="muted">Keep practising the topics you discussed.</p>}
                </div>
              </div>
              <h3>Suggested next steps</h3>
              <ul>{turn.next_steps.map((item, index) => <li key={index}>{item}</li>)}</ul>
              <p className="privacy-note">This feedback is generated by AI for practice. It is not an official assessment or hiring recommendation.</p>
              <button className="button button-secondary" onClick={resetInterview} type="button">Start another practice interview</button>
            </aside>
          )}
        </section>
      )}
    </div>
  );
}
