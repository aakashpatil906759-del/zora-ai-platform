"use client";

import { useEffect, useState } from "react";
import { defaultEmailPreferences, notificationCategories, type EmailPreferences } from "@/lib/notification-preferences";

export function NotificationPreferences() {
  const [preferences, setPreferences] = useState<EmailPreferences>(defaultEmailPreferences);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/v1/notification-preferences", { cache: "no-store", signal: controller.signal })
      .then(async response => { const body = await response.json(); if (!response.ok) throw new Error(body.error || "Could not load preferences."); setPreferences(body.preferences); })
      .catch(cause => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not load preferences."); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  async function save() {
    setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/v1/notification-preferences", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(preferences) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not save preferences.");
      setPreferences(body.preferences); setMessage("Email preferences saved.");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save preferences."); }
    finally { setSaving(false); }
  }
  return <section className="notification-preferences"><h4>Email preferences</h4>
    <p>Choose categories for future email delivery. In-app updates remain available. Email delivery is not enabled yet.</p>
    {loading ? <p>Loading preferences…</p> : <>
      {notificationCategories.map(key => <label key={key}><input type="checkbox" checked={preferences[key]} onChange={e => { setMessage(""); setPreferences(p => ({ ...p, [key]: e.target.checked })); }} />{key[0].toUpperCase() + key.slice(1)}</label>)}
      <button type="button" disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save preferences"}</button>
    </>}
    {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
  </section>;
}
