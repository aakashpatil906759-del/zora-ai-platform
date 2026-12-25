"use client";

import { providerFallbackNotice } from "@/lib/ai-provider-notice";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type CandidateProfileValues = {
  city: string | null;
  headline: string | null;
  profile_summary: string | null;
  experience_years: number | null;
  portfolio_url: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  expected_salary_min: number | null;
  expected_salary_max: number | null;
  availability: string | null;
  is_discoverable: boolean;
  skills: string[];
  resume_path: string | null;
};

type Props = {
  userId: string;
  fullName: string;
  email: string;
  initial: CandidateProfileValues;
  initialResumeUrl: string | null;
  profileTableAvailable: boolean;
};

const MAX_RESUME_BYTES = 10 * 1024 * 1024;
const MIME_BY_EXTENSION: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};
const ACCEPTED_TYPES = new Set(Object.values(MIME_BY_EXTENSION));

function optionalNumber(value: string): number | null {
  if (!value.trim()) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function cleanUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function CandidateProfileForm({ userId, fullName, email, initial, initialResumeUrl, profileTableAvailable }: Props) {
  const router = useRouter();
  const [name, setName] = useState(fullName);
  const [city, setCity] = useState(initial.city ?? "");
  const [headline, setHeadline] = useState(initial.headline ?? "");
  const [profileSummary, setProfileSummary] = useState(initial.profile_summary ?? "");
  const [experience, setExperience] = useState(initial.experience_years?.toString() ?? "");
  const [skills, setSkills] = useState(initial.skills.join(", "));
  const [portfolio, setPortfolio] = useState(initial.portfolio_url ?? "");
  const [linkedin, setLinkedin] = useState(initial.linkedin_url ?? "");
  const [github, setGithub] = useState(initial.github_url ?? "");
  const [salaryMin, setSalaryMin] = useState(initial.expected_salary_min?.toString() ?? "");
  const [salaryMax, setSalaryMax] = useState(initial.expected_salary_max?.toString() ?? "");
  const [availability, setAvailability] = useState(initial.availability ?? "");
  const [discoverable, setDiscoverable] = useState(initial.is_discoverable);
  const [resumePath, setResumePath] = useState(initial.resume_path);
  const [resumeUrl, setResumeUrl] = useState(initialResumeUrl);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [resumeText, setResumeText] = useState("");
  const [aiConsent, setAiConsent] = useState(false);
  const [aiWorking, setAiWorking] = useState(false);
  const [aiError, setAiError] = useState("");
  const [aiDraft, setAiDraft] = useState<{
    professional_headline: string;
    professional_summary: string;
    skills: { name: string; evidence: string; evidence_type: "explicit" | "demonstrated" }[];
    experience_highlights: string[];
    project_highlights: { name: string; description: string; technologies: string[] }[];
    missing_information: string[];
  } | null>(null);
  const [aiRoleFamily, setAiRoleFamily] = useState<"python-backend" | "full-stack">("python-backend");

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    setMessage("");
    setSuccess(false);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const inferredType = MIME_BY_EXTENSION[extension];
    if (!ACCEPTED_TYPES.has(file.type) && !inferredType) {
      setSelectedFile(null);
      event.target.value = "";
      setMessage("Upload a PDF, DOC or DOCX resume.");
      return;
    }
    if (file.size <= 0 || file.size > MAX_RESUME_BYTES) {
      setSelectedFile(null);
      event.target.value = "";
      setMessage("Your resume must be 10 MB or smaller.");
      return;
    }
    setSelectedFile(file);
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSuccess(false);

    const years = optionalNumber(experience);
    const minSalary = optionalNumber(salaryMin);
    const maxSalary = optionalNumber(salaryMax);
    if (experience.trim() && (years === null || years < 0 || years > 60)) {
      setMessage("Enter experience between 0 and 60 years.");
      return;
    }
    if ((salaryMin.trim() && (minSalary === null || minSalary < 0)) || (salaryMax.trim() && (maxSalary === null || maxSalary < 0))) {
      setMessage("Enter valid non-negative salary amounts in INR.");
      return;
    }
    if (minSalary !== null && maxSalary !== null && minSalary > maxSalary) {
      setMessage("Expected minimum salary cannot be greater than maximum salary.");
      return;
    }
    const portfolioUrl = cleanUrl(portfolio);
    const linkedinUrl = cleanUrl(linkedin);
    const githubUrl = cleanUrl(github);
    if ((portfolio.trim() && !portfolioUrl) || (linkedin.trim() && !linkedinUrl) || (github.trim() && !githubUrl)) {
      setMessage("Portfolio, LinkedIn and GitHub links must be valid HTTPS URLs.");
      return;
    }
    const skillList = [...new Set(skills.split(",").map((skill) => skill.trim()).filter(Boolean))].slice(0, 30);
    if (skillList.some((skill) => skill.length > 50)) {
      setMessage("Each skill must be 50 characters or fewer.");
      return;
    }

    setSaving(true);
    try {
      const supabase = createClient();
      const { error: nameError } = await supabase
        .from("profiles")
        .update({ full_name: name.trim() })
        .eq("id", userId);
      if (nameError) throw new Error(`Name update failed: ${nameError.message}`);

      const { error: profileError } = await supabase
        .from("candidate_profiles")
        .update({
          city: city.trim() || null,
          headline: headline.trim() || null,
          profile_summary: profileSummary.trim() || null,
          experience_years: years,
          skills: skillList,
          portfolio_url: portfolioUrl,
          linkedin_url: linkedinUrl,
          github_url: githubUrl,
          expected_salary_min: minSalary,
          expected_salary_max: maxSalary,
          availability: availability || null,
          is_discoverable: discoverable,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", userId);
      if (profileError) throw new Error(`Candidate profile update failed: ${profileError.message}`);

      setSuccess(true);
      setMessage("Your profile has been saved.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save your profile. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function uploadResume() {
    if (!selectedFile) return;
    setUploading(true);
    setMessage("");
    setSuccess(false);
    const safeName = selectedFile.name.toLowerCase().replace(/[^a-z0-9._-]+/g, "-").slice(-100);
    const extension = selectedFile.name.split(".").pop()?.toLowerCase() ?? "";
    const contentType = ACCEPTED_TYPES.has(selectedFile.type) ? selectedFile.type : (MIME_BY_EXTENSION[extension] ?? "application/octet-stream");
    const nextPath = `${userId}/${crypto.randomUUID()}-${safeName}`;

    try {
      const supabase = createClient();
      const { error: uploadError } = await supabase.storage
        .from("candidate-resumes")
        .upload(nextPath, selectedFile, { contentType, upsert: false });
      if (uploadError) {
        if (uploadError.message.toLowerCase().includes("bucket not found")) {
          throw new Error("Resume storage is not configured yet. Apply migration 0003_candidate_profile_and_resume.sql in Supabase SQL Editor.");
        }
        throw new Error(uploadError.message);
      }

      const { error: updateError } = await supabase
        .from("candidate_profiles")
        .update({ resume_path: nextPath, updated_at: new Date().toISOString() })
        .eq("user_id", userId);
      if (updateError) {
        await supabase.storage.from("candidate-resumes").remove([nextPath]);
        throw new Error(`File uploaded, but profile update failed: ${updateError.message}`);
      }

      const { data: signedData, error: signedError } = await supabase.storage
        .from("candidate-resumes")
        .createSignedUrl(nextPath, 300);
      if (signedError) throw new Error(`Resume uploaded, but a preview link could not be created: ${signedError.message}`);

      if (resumePath && resumePath !== nextPath) {
        await supabase.storage.from("candidate-resumes").remove([resumePath]);
      }
      setResumePath(nextPath);
      setResumeUrl(signedData.signedUrl);
      setSelectedFile(null);
      setSuccess(true);
      setMessage("Resume uploaded securely. The file is private to your account.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Resume upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  }

  async function extractWithAI() {
    setAiError("");
    setAiDraft(null);
    if (!aiConsent) {
      setAiError("Please acknowledge the AI data-use notice before sending resume text.");
      return;
    }
    if (resumeText.trim().length < 300) {
      setAiError("Paste at least 300 characters of resume text.");
      return;
    }
    setAiWorking(true);
    try {
      const response = await fetch("/api/v1/ai-profile/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeText, roleFamily: aiRoleFamily, consentAcknowledged: aiConsent }),
      });
      const payload = await response.json() as { draft?: typeof aiDraft; error?: string; provider?: unknown };
      if (!response.ok || !payload.draft) throw new Error(payload.error || "Zora could not prepare profile suggestions.");
      setAiDraft(payload.draft);
      if (providerFallbackNotice(payload.provider)) setMessage(providerFallbackNotice(payload.provider));
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "AI profile extraction failed. Please try again.");
    } finally {
      setAiWorking(false);
    }
  }

  function applyAIDraft() {
    if (!aiDraft) return;
    if (aiDraft.professional_headline) setHeadline(aiDraft.professional_headline);
    if (aiDraft.professional_summary) setProfileSummary(aiDraft.professional_summary);
    if (aiDraft.skills.length) setSkills(aiDraft.skills.map((skill) => skill.name).join(", "));
    setMessage("AI suggestions copied into your editable profile fields. Review them and select Save profile changes.");
    setSuccess(true);
  }

  const completionItems = [name.trim().length >= 2, city.trim().length > 0, headline.trim().length > 0, profileSummary.trim().length > 0, experience.trim().length > 0, skills.trim().length > 0, Boolean(resumePath), Boolean(github.trim() || portfolio.trim() || linkedin.trim())];
  const completion = Math.round((completionItems.filter(Boolean).length / completionItems.length) * 100);

  return (
    <div className="candidate-profile-layout">
      <section className="panel candidate-profile-summary">
        <div className="profile-progress-top"><div><span className="eyebrow">YOUR ZORA PROFILE</span><h2>{name || "Your professional profile"}</h2><p className="muted">A complete profile helps Zora understand your experience. It does not make you searchable until you qualify for a role.</p></div><div className="profile-progress-ring"><strong>{completion}%</strong><span>complete</span></div></div>
        <div className="progress-track"><span style={{ width: `${completion}%` }} /></div>
        <div className="kv-list profile-meta-list"><div className="kv"><span>Account email</span><strong>{email}</strong></div><div className="kv"><span>Role qualification</span><strong>Not assessed yet</strong></div><div className="kv"><span>Employer discovery</span><strong>Locked until qualification</strong></div></div>
      </section>

      {!profileTableAvailable && <div className="notice notice-warning"><span>!</span><div><strong>Profile database is not ready.</strong><br/>Run migrations 0003_candidate_profile_and_resume.sql and 0005_candidate_profile_summary.sql in your Supabase project, then refresh this page.</div></div>}

      <section className="panel ai-profile-assistant">
        <div className="panel-header"><div><span className="eyebrow">ZORA AI · PROFILE INTELLIGENCE</span><h3>Turn your resume into a structured profile</h3><p className="muted">Paste the text from your resume. Zora suggests a headline, summary, skills and project highlights for you to review.</p></div><span className="pill pill-blue">AI assistant</span></div>
        <div className="form-field"><label htmlFor="resume-role-family">Target role</label><select id="resume-role-family" value={aiRoleFamily} onChange={(event) => setAiRoleFamily(event.target.value as "python-backend" | "full-stack")}><option value="python-backend">Python Backend Developer</option><option value="full-stack">Full Stack Developer</option></select></div>
        <div className="form-field"><label htmlFor="resume-text">Resume text</label><textarea id="resume-text" rows={7} maxLength={12000} value={resumeText} onChange={(event) => setResumeText(event.target.value)} placeholder="Open your resume, copy its text and paste it here. Remove phone numbers, home address and other sensitive details first." /><small>{resumeText.length}/12,000 characters · At least 300 characters required.</small></div>
        <label className="consent-row"><input type="checkbox" checked={aiConsent} onChange={(event) => setAiConsent(event.target.checked)} /><span>I agree to send the resume text above to the configured Google Gemini or OpenAI provider (both may receive the request if fallback is enabled) to generate profile suggestions. Zora does not store this text or the AI response in its database. The AI provider may retain API content briefly for abuse monitoring under its data controls. Do not paste passwords, government IDs, contact details or sensitive personal information.</span></label>
        <div className="ai-profile-actions"><button className="button button-primary" type="button" onClick={extractWithAI} disabled={aiWorking || !aiConsent || resumeText.trim().length < 300}>{aiWorking ? "Analysing resume text…" : "Generate profile suggestions with AI →"}</button><span className="muted">AI requests are limited to 6 per hour.</span></div>
        {aiError && <p className="form-note error" role="alert">{aiError}</p>}
        {aiDraft && <div className="ai-draft-review"><div className="ai-draft-header"><div><span className="pill pill-green">Suggestions ready</span><h4>Review before applying</h4></div><button className="button button-secondary" type="button" onClick={applyAIDraft}>Use headline, summary and skills</button></div>
          <div className="ai-draft-section"><strong>Suggested headline</strong><p>{aiDraft.professional_headline || "No supported headline found."}</p></div>
          <div className="ai-draft-section"><strong>Profile summary</strong><p>{aiDraft.professional_summary || "No supported summary found."}</p></div>
          <div className="ai-draft-section"><strong>Skills found in the resume</strong><div className="ai-skill-list">{aiDraft.skills.length ? aiDraft.skills.map((skill, index) => <div className="ai-skill-evidence" key={`${skill.name}-${index}`}><span>{skill.name}</span><small>{skill.evidence_type === "explicit" ? "Named in resume" : "Work example found"} · {skill.evidence}</small></div>) : <p className="muted">No skills could be extracted with supporting evidence.</p>}</div></div>
          {aiDraft.project_highlights.length > 0 && <div className="ai-draft-section"><strong>Project highlights</strong>{aiDraft.project_highlights.map((project, index) => <p key={`${project.name}-${index}`}><b>{project.name}:</b> {project.description}{project.technologies.length ? ` Technologies: ${project.technologies.join(", ")}.` : ""}</p>)}</div>}
          {aiDraft.experience_highlights.length > 0 && <div className="ai-draft-section"><strong>Experience highlights</strong><ul>{aiDraft.experience_highlights.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
          {aiDraft.missing_information.length > 0 && <div className="ai-draft-section"><strong>Details you may want to add</strong><ul>{aiDraft.missing_information.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
          <p className="privacy-note">These are AI-generated suggestions from the text you supplied. They are not verified skills, an assessment score or a hiring decision. Check every detail before saving.</p>
        </div>}
      </section>

      <form className="panel candidate-profile-form" onSubmit={saveProfile}>
        <div className="panel-header"><div><h3>Professional details</h3><p className="muted">Keep this information accurate. You can update it anytime.</p></div><span className="pill pill-blue">Candidate</span></div>
        <div className="profile-form-grid">
          <div className="form-field"><label htmlFor="profile-name">Full name</label><input id="profile-name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={100} /></div>
          <div className="form-field"><label htmlFor="profile-city">Current city</label><input id="profile-city" value={city} onChange={(event) => setCity(event.target.value)} maxLength={100} placeholder="e.g. Pune, Maharashtra" /></div>
          <div className="form-field profile-field-wide"><label htmlFor="profile-headline">Professional headline</label><input id="profile-headline" value={headline} onChange={(event) => setHeadline(event.target.value)} maxLength={160} placeholder="e.g. Python backend developer building APIs" /></div>
          <div className="form-field profile-field-wide"><label htmlFor="profile-summary">Professional summary</label><textarea id="profile-summary" rows={4} maxLength={1500} value={profileSummary} onChange={(event) => setProfileSummary(event.target.value)} placeholder="Summarise your experience, the type of work you do and the problems you have solved." /></div>
          <div className="form-field"><label htmlFor="profile-experience">Experience (years)</label><input id="profile-experience" type="number" min="0" max="60" step="0.5" value={experience} onChange={(event) => setExperience(event.target.value)} placeholder="e.g. 2" /></div>
          <div className="form-field"><label htmlFor="profile-availability">Availability</label><select id="profile-availability" value={availability} onChange={(event) => setAvailability(event.target.value)}><option value="">Select availability</option><option value="immediate">Immediate</option><option value="within_15_days">Within 15 days</option><option value="within_30_days">Within 30 days</option><option value="within_60_days">Within 60 days</option><option value="not_looking">Not currently looking</option></select></div>
          <div className="form-field profile-field-wide"><label htmlFor="profile-skills">Skills (comma-separated)</label><textarea id="profile-skills" rows={3} maxLength={1200} value={skills} onChange={(event) => setSkills(event.target.value)} placeholder="Python, FastAPI, PostgreSQL, REST APIs, Docker" /><small>Enter up to 30 skills. Zora will not treat self-reported skills as verified assessment results.</small></div>
          <div className="form-field"><label htmlFor="profile-portfolio">Portfolio URL</label><input id="profile-portfolio" type="url" value={portfolio} onChange={(event) => setPortfolio(event.target.value)} placeholder="https://your-portfolio.com" /></div>
          <div className="form-field"><label htmlFor="profile-github">GitHub URL</label><input id="profile-github" type="url" value={github} onChange={(event) => setGithub(event.target.value)} placeholder="https://github.com/username" /></div>
          <div className="form-field"><label htmlFor="profile-linkedin">LinkedIn URL</label><input id="profile-linkedin" type="url" value={linkedin} onChange={(event) => setLinkedin(event.target.value)} placeholder="https://linkedin.com/in/username" /></div>
          <div className="form-field"><label htmlFor="profile-salary-min">Expected annual salary minimum (₹)</label><input id="profile-salary-min" type="number" min="0" step="10000" value={salaryMin} onChange={(event) => setSalaryMin(event.target.value)} placeholder="e.g. 400000" /></div>
          <div className="form-field"><label htmlFor="profile-salary-max">Expected annual salary maximum (₹)</label><input id="profile-salary-max" type="number" min="0" step="10000" value={salaryMax} onChange={(event) => setSalaryMax(event.target.value)} placeholder="e.g. 700000" /></div>
        </div>

        <div className="resume-upload-card">
          <div><span className="eyebrow">PRIVATE DOCUMENT</span><h3>Resume</h3><p className="muted">PDF, DOC or DOCX · Maximum 10 MB. Only you can access the stored file in this version.</p>{resumePath ? <span className="pill pill-green">Resume uploaded</span> : <span className="pill pill-amber">No resume uploaded</span>}</div>
          <div className="resume-upload-actions">{resumeUrl && <a className="button button-secondary" href={resumeUrl} target="_blank" rel="noreferrer">View current resume ↗</a>}<input aria-label="Choose resume file" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={handleFileChange} />{selectedFile && <span className="muted">{selectedFile.name}</span>}<button className="button button-secondary" type="button" onClick={uploadResume} disabled={!selectedFile || uploading}>{uploading ? "Uploading securely…" : "Upload resume"}</button></div>
        </div>

        <div className="profile-visibility-card"><div><strong>Allow employer discovery after qualification</strong><p className="muted">Your profile stays hidden from employer search until you pass the relevant role assessment. This setting only records your preference; it does not bypass qualification.</p></div><label className="toggle-control"><input type="checkbox" checked={discoverable} onChange={(event) => setDiscoverable(event.target.checked)} /><span>{discoverable ? "Opted in" : "Not opted in"}</span></label></div>
        {message && <p className={`form-note ${success ? "success" : "error"}`} role="status">{message}</p>}
        <div className="profile-save-row"><span className="muted">Your self-reported skills are separate from assessed skills.</span><button className="button button-primary" type="submit" disabled={saving || !profileTableAvailable}>{saving ? "Saving profile…" : "Save profile changes"}</button></div>
      </form>
    </div>
  );
}
