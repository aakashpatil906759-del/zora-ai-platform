import Link from "next/link";
import { SiteNav } from "@/components/site-nav";

const capabilities = [
  {
    number: "01",
    icon: "✳",
    title: "AI profile intelligence",
    description:
      "Turn a resume, portfolio and work history into a structured profile of skills, projects and experience. Candidates review and correct the extracted information.",
    tag: "Understand the person",
  },
  {
    number: "02",
    icon: "◉",
    title: "Adaptive AI interviews",
    description:
      "A role-aware interviewer asks relevant questions, follows up on the candidate&apos;s answers and creates a structured transcript for review.",
    tag: "Go beyond scripted questions",
  },
  {
    number: "03",
    icon: "⌘",
    title: "Practical skill assessments",
    description:
      "Use job-like coding tasks, debugging exercises and work samples. Automated tests provide evidence; expert reviewers handle uncertain or disputed results.",
    tag: "Test real work",
  },
  {
    number: "04",
    icon: "◇",
    title: "Reusable skill passport",
    description:
      "A completed assessment can qualify a candidate for related roles in the same skill family, subject to assessment validity and candidate consent.",
    tag: "Apply once, reuse evidence",
  },
  {
    number: "05",
    icon: "⌕",
    title: "Explainable talent matching",
    description:
      "Match qualified candidates to full-time and contract opportunities using role skills, experience, availability, compensation and work preferences.",
    tag: "Relevant, not random",
  },
  {
    number: "06",
    icon: "▤",
    title: "Employer hiring workspace",
    description:
      "Give startups a focused shortlist, evidence-backed candidate cards, interview coordination and a single place to manage hiring progress.",
    tag: "Less screening overhead",
  },
];

export default function HomePage() {
  return (
    <>
      <SiteNav />
      <main className="ki-home">
        <section className="ki-hero">
          <div className="ki-hero-copy">
            <div className="ki-kicker"><span className="ki-kicker-dot" /> AI TALENT INTELLIGENCE <span className="ki-kicker-divider">/</span> BUILT FOR INDIA</div>
            <h1>Prove what you can do.<br /><span>Get matched to work that fits.</span></h1>
            <p className="ki-hero-lead">
              We&apos;re building an AI-powered talent network for India&apos;s technology workforce. Build a verified picture of your skills, complete role-specific assessments and meet startups looking for people who can do the work.
            </p>
            <div className="ki-hero-actions">
              <Link className="button button-primary ki-button-main" href="/signup">Join as a candidate <span aria-hidden="true">↗</span></Link>
              <Link className="button button-secondary ki-button-secondary" href="/signup?role=employer">Hire qualified talent</Link>
            </div>
            <div className="ki-trust-points">
              <span><i>✓</i> Free for candidates</span>
              <span><i>✓</i> Role-specific assessments</span>
              <span><i>✓</i> Human-reviewed outcomes</span>
            </div>
            <p className="ki-hero-footnote">Early product build · AI previews are illustrative, not live services · Starting with Indian tech roles</p>
          </div>

          <div className="ki-product-stage" aria-label="Illustrative AI interview and evaluation interface">
            <div className="ki-orbit ki-orbit-one" />
            <div className="ki-orbit ki-orbit-two" />
            <div className="ki-ai-window">
              <div className="ki-window-topbar">
                <div className="ki-window-brand"><span className="ki-mini-mark">Z</span><span>zora <small>/ interview studio</small></span></div>
                <span className="ki-live-pill"><b /> AI SESSION</span>
              </div>
              <div className="ki-interview-header">
                <div><span className="ki-label">ROLE-BASED INTERVIEW</span><h3>Python Backend Engineer</h3><p>Round 1 · Problem solving & API design</p></div>
                <div className="ki-time-chip"><span>◷</span> 12:48</div>
              </div>
              <div className="ki-interview-body">
                <div className="ki-ai-avatar"><span>✳</span></div>
                <div className="ki-chat-content">
                  <div className="ki-chat-label">ZORA AI · INTERVIEWER</div>
                  <div className="ki-chat-bubble">You mentioned building REST APIs with FastAPI. How would you handle duplicate requests when a payment endpoint is retried?</div>
                  <div className="ki-follow-up"><span>↳</span> Follow-up generated from the candidate&apos;s answer</div>
                </div>
              </div>
              <div className="ki-candidate-answer">
                <div className="ki-answer-top"><span>YOUR RESPONSE</span><span className="ki-transcript-tag">Live transcript preview</span></div>
                <p>“I would use an idempotency key and persist the request state so a retry returns the original result...”</p>
                <div className="ki-waveform" aria-hidden="true">{Array.from({ length: 42 }, (_, i) => <i key={i} style={{ height: `${8 + ((i * 17 + 9) % 24)}px` }} />)}</div>
              </div>
              <div className="ki-window-footer">
                <span><i className="ki-status-dot" /> Context-aware questions</span>
                <span>Consent-based recording</span>
              </div>
              <div className="ki-demo-caption">ILLUSTRATIVE PRODUCT PREVIEW · NOT A LIVE INTERVIEW</div>
            </div>
            <div className="ki-floating-card ki-float-top"><span className="ki-float-icon">✦</span><div><strong>Adaptive follow-ups</strong><small>Questions respond to the answer</small></div></div>
            <div className="ki-floating-card ki-float-bottom"><span className="ki-float-score">✓</span><div><strong>Evidence-led scorecard</strong><small>Skills · examples · reviewer notes</small></div></div>
          </div>
        </section>

        <section className="ki-signal-strip" aria-label="Platform principles">
          <span>BUILT AROUND DEMONSTRATED SKILLS</span>
          <div><b>AI-assisted</b><i /> <b>Evidence-backed</b><i /> <b>Human accountable</b><i /> <b>India-first</b></div>
        </section>

        <section className="ki-section ki-how" id="how-it-works">
          <div className="ki-section-heading">
            <span className="ki-section-eyebrow">A BETTER WAY TO GET HIRED</span>
            <h2>One profile. A clear signal.<br /><span>More relevant opportunities.</span></h2>
            <p>We bring together AI interviews, practical assessments and a reusable skill record—so candidates don&apos;t have to start from zero for every similar role.</p>
          </div>
          <div className="ki-journey-grid">
            <article className="ki-journey-card"><span className="ki-step">01 / BUILD</span><div className="ki-journey-icon ki-blue">▧</div><h3>Create your skill profile</h3><p>Upload your resume and portfolio. AI helps organise your experience into skills and project evidence that you can review.</p><div className="ki-journey-bottom">Resume + portfolio intelligence <span>↗</span></div></article>
            <article className="ki-journey-card ki-journey-featured"><span className="ki-step">02 / PROVE</span><div className="ki-journey-icon ki-violet">✳</div><h3>Complete your AI assessment</h3><p>Take a challenging role-specific assessment with practical tasks and an adaptive AI interview. Expert review supports fair outcomes.</p><div className="ki-journey-bottom">Assessment + AI interview <span>↗</span></div></article>
            <article className="ki-journey-card"><span className="ki-step">03 / MATCH</span><div className="ki-journey-icon ki-green">⌕</div><h3>Meet relevant startups</h3><p>After qualifying for a role family and choosing to be discoverable, get considered for relevant full-time and contract opportunities.</p><div className="ki-journey-bottom">Role-fit matching <span>↗</span></div></article>
          </div>
        </section>

        <section className="ki-section ki-platform" id="platform">
          <div className="ki-section-heading ki-center-heading">
            <span className="ki-section-eyebrow">THE AI TALENT STACK</span>
            <h2>More than a job portal.<br /><span>A connected intelligence platform.</span></h2>
            <p>Six capabilities work together across the candidate and employer journey. Each one is designed around a clear job to be done.</p>
          </div>
          <div className="ki-capability-grid">
            {capabilities.map((item) => (
              <article className="ki-capability-card" key={item.number}>
                <div className="ki-capability-top"><span className="ki-capability-icon">{item.icon}</span><span>{item.number}</span></div>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                <span className="ki-capability-tag">{item.tag}</span>
              </article>
            ))}
          </div>
        </section>

        <section className="ki-section ki-ai-panel">
          <div className="ki-ai-panel-copy">
            <span className="ki-section-eyebrow">AI WITH HUMAN ACCOUNTABILITY</span>
            <h2>AI does the heavy lifting.<br /><span>People stay in control.</span></h2>
            <p>AI can organise evidence, ask relevant questions, summarise work samples and help recruiters find role-fit. It should not make unreviewable decisions about a person&apos;s future.</p>
            <ul className="ki-check-list">
              <li><span>✓</span> Candidates can review their extracted profile information.</li>
              <li><span>✓</span> Assessments use documented, role-specific rubrics.</li>
              <li><span>✓</span> Disputed or uncertain results can be reviewed by a person.</li>
              <li><span>✓</span> No ranking boosts or paid assessment passes.</li>
            </ul>
          </div>
          <div className="ki-scorecard">
            <div className="ki-scorecard-head"><div><span className="ki-label">SAMPLE EVALUATION</span><h3>Evidence summary</h3></div><span className="ki-review-pill">Human review</span></div>
            <div className="ki-scorecard-role"><span className="ki-role-icon">Py</span><div><strong>Backend engineering</strong><small>Assessment blueprint · v0.1 concept</small></div></div>
            {[ ["API design", "Strong evidence", 88], ["Python fundamentals", "Demonstrated", 82], ["Database reasoning", "Needs review", 68] ].map(([label, note, width]) => (
              <div className="ki-evidence-row" key={String(label)}><div className="ki-evidence-line"><strong>{label}</strong><span>{note}</span></div><div className="ki-evidence-track"><i style={{ width: `${width}%` }} /></div></div>
            ))}
            <div className="ki-scorecard-note"><span>✦</span><p><strong>AI-generated summary</strong><br />“Candidate explained idempotency and request validation clearly. Database transaction handling needs a deeper follow-up.”</p></div>
            <div className="ki-scorecard-foot"><span><i /> Evidence linked</span><span>Example only · not a candidate result</span></div>
          </div>
        </section>

        <section className="ki-section ki-employer-band">
          <div><span className="ki-section-eyebrow">FOR INDIA&apos;S STARTUP TEAMS</span><h2>Stop sorting hundreds of resumes.<br /><span>Start with people who can show the work.</span></h2><p>Define what the role needs. Review a shortlist with skill evidence, assessment context and clear fit explanations.</p></div>
          <div className="ki-employer-actions"><Link className="button button-primary ki-button-main" href="/signup?role=employer">Create an employer account ↗</Link><span>Company verification required before talent discovery.</span></div>
        </section>

        <section className="ki-section ki-trust" id="trust">
          <div className="ki-trust-heading"><span className="ki-section-eyebrow">OUR NON-NEGOTIABLES</span><h2>Trust is a product feature.</h2><p>Talent is personal. We will build safeguards into the workflow—not leave them in a policy document.</p></div>
          <div className="ki-trust-grid">
            <div><span>01</span><strong>Candidate-first pricing</strong><p>Registration and standard assessments stay free for candidates.</p></div>
            <div><span>02</span><strong>Consent-led discovery</strong><p>Passing an assessment does not make a profile public. Candidates control visibility.</p></div>
            <div><span>03</span><strong>Fair assessment</strong><p>Clear rubrics, reasonable accommodations, review and appeal routes.</p></div>
            <div><span>04</span><strong>Human accountability</strong><p>AI supports evaluation. Employers remain responsible for hiring decisions.</p></div>
          </div>
        </section>

        <section className="ki-final-cta">
          <div className="ki-cta-glow" />
          <span className="ki-section-eyebrow">YOUR NEXT STEP STARTS HERE</span>
          <h2>Let your skills speak<br />with evidence.</h2>
          <p>Join the early network as a candidate or bring your next tech role to Zora.</p>
          <div className="ki-hero-actions ki-cta-actions"><Link className="button button-light" href="/signup">Join the talent network ↗</Link><Link className="button button-outline-light" href="/signup?role=employer">I&apos;m hiring</Link></div>
          <small>Early product build · Initial focus: Indian technology roles</small>
        </section>
      </main>
      <footer className="ki-footer"><div className="ki-footer-brand"><span className="ki-mini-mark">Z</span><strong>zora</strong><small>AI talent intelligence for India.</small></div><div className="ki-footer-links"><Link href="/#platform">Platform</Link><Link href="/#how-it-works">How it works</Link><Link href="/#trust">Trust</Link><Link href="/login">Log in</Link></div><div className="ki-footer-copy">© {new Date().getFullYear()} Zora. Working brand; subject to legal and domain checks.</div></footer>
    </>
  );
}
