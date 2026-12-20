"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Event = { id: string; toStatus: string; note: string | null; createdAt: string };
type Application = { jobs: { title: string } | null; events: Event[] };
type Update = Event & { title: string };

export function CandidateActivityUpdates() {
  const [updates, setUpdates] = useState<Update[] | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/candidate/applications", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Could not load updates.");
        const apps = (body.applications ?? []) as Application[];
        setUpdates(apps.flatMap(app => app.events.map(event => ({ ...event, title: app.jobs?.title ?? "Job application" })))
          .sort((a,b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5));
      }).catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "Could not load updates."); });
    return () => controller.abort();
  }, []);
  if (error) return <p role="alert" className="assessment-alert">{error}</p>;
  if (!updates) return <p className="muted">Loading recent updates…</p>;
  if (!updates.length) return <p className="muted">Application updates will appear here when there is activity.</p>;
  return <div className="recent-updates">{updates.map(update => <div key={update.id}>
    <div><strong>{update.title}</strong><p>{update.toStatus === "applied" ? "Application received" : "Stage: " + update.toStatus}</p></div>
    <time dateTime={update.createdAt}>{new Date(update.createdAt).toLocaleDateString("en-IN")}</time>
  </div>)}<Link href="#applications" className="text-link">View application timelines →</Link></div>;
}
