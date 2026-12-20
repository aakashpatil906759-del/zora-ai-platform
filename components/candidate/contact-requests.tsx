"use client";

import { useCallback, useEffect, useState } from "react";

type IntroductionRequest = {
  id: string;
  status: "pending" | "accepted" | "declined" | "revoked";
  message: string;
  responseNote: string | null;
  createdAt: string;
  respondedAt: string | null;
  jobTitle: string;
  jobLocation: string;
  companyName: string | null;
};

function timeLabel(value: string) {
  return new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export function CandidateContactRequests() {
  const [requests, setRequests] = useState<IntroductionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/candidate/contact-requests", { cache: "no-store" });
      const body = await response.json() as { requests?: IntroductionRequest[]; error?: string };
      if (!response.ok) throw new Error(body.error || "Could not load introduction requests.");
      setRequests(body.requests ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load introduction requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function decide(item: IntroductionRequest, decision: "accepted" | "declined" | "revoked") {
    const verb = decision === "accepted" ? "accept and share your contact email with this employer" :
      decision === "declined" ? "decline this introduction" : "revoke contact sharing";
    if (!window.confirm(`Are you sure you want to ${verb}?`)) return;
    setBusyId(item.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/v1/candidate/contact-requests", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: item.id, decision }),
      });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error || "Could not update introduction.");
      setMessage(decision === "accepted" ? "Introduction accepted. Your contact email is now shared with this employer." :
        decision === "declined" ? "Introduction declined. Your contact details remain private." :
        "Contact sharing revoked. The employer can no longer retrieve your email through Zora.");
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update introduction.");
    } finally {
      setBusyId("");
    }
  }

  return <section className="candidate-introduction-list">
    {error && <div className="assessment-alert" role="alert">{error}</div>}
    {message && <div className="assessment-success" role="status">{message}</div>}
    {loading ? <p className="muted">Loading introduction requests…</p> :
      requests.length === 0 ? <div className="empty-state">Verified employers may request an introduction after you qualify for a role and enable discovery. Requests will appear here for your decision.</div> :
      <div className="candidate-job-results">
        {requests.map(item => <article className="candidate-job-card" key={item.id}>
          <div className="ai-expert-card-heading">
            <div><h3>{item.companyName || "Verified employer"}</h3><p>{item.jobTitle} · {item.jobLocation}</p></div>
            <span className={item.status === "accepted" ? "pill pill-green" : item.status === "pending" ? "pill pill-amber" : "pill pill-blue"}>
              {item.status === "pending" ? "Decision needed" : item.status === "accepted" ? "Accepted" : item.status === "declined" ? "Declined" : "Revoked"}
            </span>
          </div>
          <p>{item.message}</p>
          <p className="muted">Received {timeLabel(item.createdAt)}</p>
          {item.responseNote && <p className="muted">Your note: {item.responseNote}</p>}
          {item.status === "pending" && <div className="suggestion-actions">
            <button className="button button-secondary" disabled={busyId === item.id} onClick={() => void decide(item, "declined")}>Decline</button>
            <button className="button button-primary" disabled={busyId === item.id} onClick={() => void decide(item, "accepted")}>
              {busyId === item.id ? "Saving…" : "Accept & share contact →"}
            </button>
          </div>}
          {item.status === "accepted" && <div className="suggestion-actions">
            <button className="button button-secondary" disabled={busyId === item.id} onClick={() => void decide(item, "revoked")}>
              {busyId === item.id ? "Saving…" : "Revoke contact sharing"}
            </button>
          </div>}
        </article>)}
      </div>}
  </section>;
}
