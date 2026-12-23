"use client";

import { useState, type FormEvent } from "react";
import { buildPilotEmail, type PilotInquiry } from "@/lib/pilot-intake";

export function PilotInquiryForm({ contact }: { contact: string }) {
  const [fields, setFields] = useState<PilotInquiry>({ name: "", email: "", company: "", role: "", timeline: "" });
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  function update(key: keyof PilotInquiry, value: string) {
    setFields(previous => ({ ...previous, [key]: value }));
    setDraft(null);
    setError("");
  }
  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const link = buildPilotEmail(contact, fields);
    if (!link) { setError("Check the required fields and email address."); return; }
    setDraft(link);
  }
  return <form onSubmit={prepare}>
    <h2>Prepare your inquiry</h2>
    <p>Fill in your details to prepare an email draft. Your email app opens when you choose the next step.</p>
    {([
      ["name", "Your name", "text", true], ["email", "Work email", "email", true],
      ["company", "Company", "text", true], ["role", "Role you want to hire for", "text", true],
      ["timeline", "Hiring timeline (optional)", "text", false],
    ] as const).map(([key, label, type, required]) => <div className="form-field" key={key}>
      <label htmlFor={"pilot-" + key}>{label}</label>
      <input id={"pilot-" + key} type={type} required={required} maxLength={160} value={fields[key]}
        onChange={event => update(key, event.target.value)} />
    </div>)}
    {error && <p className="form-note error" role="alert">{error}</p>}
    <button className="button button-secondary" type="submit">Prepare email draft</button>
    {draft && <div className="notice" role="status"><div><strong>Your draft is ready.</strong><p>Review and send it from your email app when you are ready.</p>
      <a className="button button-primary" href={draft}>Open email app ↗</a></div></div>}
  </form>;
}
