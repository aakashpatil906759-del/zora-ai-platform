"use client";
import { useCallback, useEffect, useState } from "react";

type ApplicationEvent = {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  actorRole: string;
  createdAt: string;
};
type Application = {
  id: string;
  status: string;
  created_at: string;
  jobs: { id: string; title: string; role_family: string; location: string; workplace_type: string; employment_type: string; status?: string } | null;
  events: ApplicationEvent[];
};
const labels: Record<string, string> = {
  applied: "Applied",
  shortlisted: "Shortlisted",
  interview: "Interview",
  rejected: "Not selected",
  hired: "Hired",
  withdrawn: "Withdrawn",
};
const statusLabel = (status: string) => labels[status] ?? status;

export function CandidateApplications() {
  const [items, setItems] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/v1/candidate/applications", { cache: "no-store" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not load applications.");
      setItems(body.applications ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load applications.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => { void load(); }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function act(application: Application, action: "withdraw" | "reapply") {
    const verb = action === "withdraw" ? "withdraw" : "apply again";
    if (!window.confirm(`Are you sure you want to ${verb} for ${application.jobs?.title ?? "this job"}?`)) return;
    setBusyId(application.id);
    setError("");
    try {
      const response = await fetch("/api/v1/candidate/applications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ applicationId: application.id, action }),
      });
      const body = await response.json() as { error?: string };
      if (!response.ok) throw new Error(body.error || `Could not ${verb}.`);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not ${verb}.`);
    } finally {
      setBusyId("");
    }
  }

  return (
    <section>
      {error && <div className="assessment-alert" role="alert">{error}</div>}
      {loading ? <p className="muted">Loading applications…</p> : items.length === 0
        ? <div className="empty-state">You have not applied to any jobs yet. Explore open roles to get started.</div>
        : <div className="candidate-job-results">
          {items.map((application) => (
            <article className="candidate-job-card" key={application.id}>
              <div className="ai-expert-card-heading">
                <div>
                  <h3>{application.jobs?.title ?? "Job opening"}</h3>
                  <p>{application.jobs?.role_family} · {application.jobs?.location}</p>
                </div>
                <span className={"pill " + (application.status === "hired" || application.status === "shortlisted"
                  ? "pill-green" : application.status === "rejected" || application.status === "withdrawn" ? "pill-amber" : "pill-blue")}>
                  {statusLabel(application.status)}
                </span>
              </div>
              <p className="muted">Applied {new Date(application.created_at).toLocaleDateString("en-IN")}</p>
              {application.events.length > 0 && (
                <div className="application-activity" aria-label="Application activity">
                  <h4>Activity and feedback</h4>
                  <ol>
                    {application.events.map((event) => (
                      <li key={event.id}>
                        <div className="application-activity-heading">
                          <strong>{event.actorRole === "system" && event.toStatus === "applied"
                            ? "Application received" : statusLabel(event.toStatus)}</strong>
                          <time dateTime={event.createdAt}>
                            {new Date(event.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
                          </time>
                        </div>
                        {event.note && <p>{event.note}</p>}
                      </li>
                    ))}
                  </ol>
                </div>
              )}
              {(application.status === "applied" || application.status === "shortlisted" || application.status === "interview") && (
                <div className="suggestion-actions">
                  <button className="button button-secondary" disabled={busyId === application.id}
                    onClick={() => void act(application, "withdraw")}>
                    {busyId === application.id ? "Updating…" : "Withdraw application"}
                  </button>
                </div>
              )}
              {application.status === "withdrawn" && (
                <div className="suggestion-actions">
                  <button className="button button-primary" disabled={busyId === application.id || application.jobs?.status === "closed"}
                    onClick={() => void act(application, "reapply")}>
                    {busyId === application.id ? "Updating…" : application.jobs?.status === "closed" ? "Job closed" : "Apply again"}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>}
    </section>
  );
}
