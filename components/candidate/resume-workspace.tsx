"use client";

import { useState, type ChangeEvent } from "react";
import { applyResumeSuggestions, resumeSections, type ResumeDecision, type ResumeSuggestion } from "@/lib/resume-review";
import { providerFallbackNotice } from "@/lib/ai-provider-notice";

export function ResumeWorkspace() {
  const [text, setText] = useState("");
  const [role, setRole] = useState("");
  const [consent, setConsent] = useState(false);
  const [working, setWorking] = useState<"file" | "review" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [suggestions, setSuggestions] = useState<ResumeSuggestion[] | null>(null);
  const [decisions, setDecisions] = useState<ResumeDecision[]>([]);
  const [filter, setFilter] = useState<string>("All");
  const [preview, setPreview] = useState(false);
  const accepted = decisions.filter(d => d.status === "accepted").length;
  const reviewed = decisions.filter(d => d.status !== "pending").length;
  const result = applyResumeSuggestions(text.trim(), suggestions ?? [], decisions);

  function changeText(value: string) {
    setText(value); setConsent(false); setSuggestions(null); setDecisions([]); setPreview(false); setError("");
  }

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";
    if (!/\.(pdf|doc|docx)$/i.test(file.name) || file.size === 0 || file.size > 10 * 1024 * 1024) {
      setError("Choose a PDF, DOC or DOCX file up to 10 MB."); return;
    }
    setWorking("file"); setError("");
    try {
      const form = new FormData(); form.set("file", file);
      const response = await fetch("/api/v1/candidate/resume-text", { method: "POST", body: form });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not read the file.");
      changeText(body.text);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not read the file."); }
    finally { setWorking(null); }
  }

  async function review() {
    setWorking("review"); setError(""); setNotice("");
    try {
      const response = await fetch("/api/v1/ai-resume/review", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, targetRole: role, consentAcknowledged: consent }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Could not review the resume.");
      setNotice(providerFallbackNotice(body.provider));
      const next = body.suggestions as ResumeSuggestion[];
      setText(text.trim()); setSuggestions(next); setDecisions(next.map(s => ({ status: "pending", after: s.after })));
      setFilter("All"); setPreview(false);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not review the resume."); }
    finally { setWorking(null); }
  }

  function decide(index: number, status: "accepted" | "skipped") {
    if (status === "accepted") {
      if (!decisions[index].after.trim() || /\[[^\]]*\]/.test(decisions[index].after)) {
        setError("Replace or remove bracketed placeholders before accepting this edit."); return;
      }
      const next = decisions.map((d,i) => i === index ? { ...d, status } : d);
      if (!applyResumeSuggestions(text.trim(), suggestions ?? [], next).applied.includes(index)) {
        setError("This edit overlaps another accepted edit. Undo that edit first."); return;
      }
    }
    setError(""); setDecisions(value => value.map((d,i) => i === index ? { ...d, status } : d));
  }

  function download() {
    const url = URL.createObjectURL(new Blob([result.text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "zora-reviewed-resume.txt";
    link.click(); window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <section className="panel resume-workspace" id="resume-workspace">
    {notice && <p role="status">{notice}</p>}
    <div className="panel-header"><div><span className="eyebrow">RESUME WORKSPACE</span><h2>Review your resume</h2>
      <p className="muted">Extract a copy, review suggestions and export only the edits you confirm.</p></div></div>
    {!suggestions && <>
      <div className="resume-upload"><div><strong>Upload a resume for review</strong><p>PDF, DOC or DOCX · up to 10 MB. This copy is used for text extraction.</p></div>
        <label className="button button-secondary">Choose file<input type="file" accept=".pdf,.doc,.docx" onChange={upload} disabled={Boolean(working)} /></label></div>
      {working === "file" && <p role="status" className="muted">Extracting text…</p>}
      <label className="workspace-field"><span>Resume text</span><textarea rows={8} maxLength={12000} value={text}
        onChange={e => changeText(e.target.value)} placeholder="Upload a file or paste your resume text here…" /></label>
      <p className="privacy-note">Check the extracted text for accuracy. Scanned PDFs may require pasted text. The original profile resume is managed separately below.</p>
      <label className="workspace-field"><span>Target role</span><input value={role} maxLength={100} onChange={e => setRole(e.target.value)} placeholder="e.g. Python Backend Developer" /></label>
      <label className="consent-row"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} />
        <span>I consent to sending this text and target role to the configured Google Gemini or OpenAI provider (both may receive the request if fallback is enabled) for suggestions. I will verify every change.</span></label>
      <button className="button button-primary" disabled={Boolean(working) || !consent || text.trim().length < 100 || role.trim().length < 2}
        onClick={() => void review()}>{working === "review" ? "Preparing suggestions…" : "Generate suggestions →"}</button>
    </>}
    {suggestions && <>
      <div className="resume-review-header"><div><strong>{reviewed} of {suggestions.length} suggestions reviewed</strong>
        <p className="muted">{accepted} accepted · {decisions.filter(d => d.status === "skipped").length} skipped</p></div>
        <button className="button button-secondary" onClick={() => { setSuggestions(null); setDecisions([]); setPreview(false); setError(""); setConsent(false); }}>Edit source</button></div>
      <progress className="resume-progress" value={reviewed} max={suggestions.length || 1} aria-label="Suggestions reviewed" />
      {!suggestions.length ? <p className="empty-state">No grounded suggestions were returned. You can edit the source and try again.</p> : <>
        <div className="resume-filters" aria-label="Filter suggestions">{["All", ...resumeSections].map(section =>
          <button className={"filter-chip " + (filter === section ? "selected" : "")} aria-pressed={filter === section} key={section}
            onClick={() => setFilter(section)}>{section}</button>)}</div>
        <div className="resume-suggestions">{suggestions.map((suggestion, index) => (filter === "All" || filter === suggestion.section) && <article className="suggestion-card" key={index}>
          <div className="evidence-meta"><span className="eyebrow">{suggestion.section}</span><span className="pill pill-blue">{decisions[index].status}</span></div>
          <div className="suggestion-compare"><div><span className="field-caption">Before</span><p>{suggestion.before}</p></div>
            <label><span className="field-caption">After · edit before accepting</span><textarea rows={4} maxLength={2000} value={decisions[index].after}
              disabled={decisions[index].status !== "pending"} onChange={e => setDecisions(value => value.map((d,i) => i === index ? { ...d, after: e.target.value } : d))} /></label></div>
          <p className="muted"><strong>Why:</strong> {suggestion.reason}</p>
          <div className="suggestion-actions">{decisions[index].status === "pending" ? <>
            <button className="button button-primary" onClick={() => decide(index, "accepted")}>Accept edit</button>
            <button className="button button-secondary" onClick={() => decide(index, "skipped")}>Skip</button>
          </> : <button className="button button-secondary" onClick={() => { setError(""); setDecisions(value => value.map((d,i) => i === index ? { ...d, status: "pending" } : d)); }}>Undo decision</button>}</div>
        </article>)}</div>
      </>}
      <div className="suggestion-actions"><button className="button button-secondary" onClick={() => setPreview(!preview)}>{preview ? "Hide preview" : "Preview reviewed text"}</button>
        <button className="button button-primary" disabled={!accepted || result.applied.length !== accepted} onClick={download}>Download text copy</button></div>
      {preview && <pre className="resume-preview">{result.text}</pre>}
      <p className="privacy-note">Only accepted edits appear in the text export. Layout is not preserved. Your original file remains unchanged.</p>
    </>}
    {error && <p className="assessment-alert" role="alert">{error}</p>}
  </section>;
}
