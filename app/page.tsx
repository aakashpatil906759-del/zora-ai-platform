import Link from "next/link";
import { SiteNav } from "@/components/site-nav";

const steps = [
  ["01", "Define the role", "Publish a technology role with the skills and work context your team needs."],
  ["02", "Review evidence", "Candidates complete short role-specific work samples. A human reviewer makes the qualification decision."],
  ["03", "Discover with consent", "Verified employers can find candidates qualified for the role who have opted into discovery."],
  ["04", "Make the hire", "Request an introduction, schedule interviews and review evidence with your team. Your team makes the decision."],
];

export default function HomePage() {
  return <>
    <SiteNav />
    <main className="pilot-home">
      <section className="pilot-hero">
        <div className="pilot-hero-copy">
          <span className="pilot-kicker"><i /> INDIA-FIRST TECHNOLOGY HIRING</span>
          <h1>Hire from evidence.<br /><em>Meet Zora.</em></h1>
          <p>Bring your next engineering role to a skills-first hiring workspace. Review role-specific work, discover qualified talent with consent and keep people in charge of hiring.</p>
          <div className="pilot-actions">
            <Link className="button button-primary" href="/pilot">Request a hiring pilot <span aria-hidden="true">↗</span></Link>
            <Link className="button button-secondary" href="/signup">Register as a candidate</Link>
          </div>
          <small>Early-stage pilot · Technology roles in India · Free for candidates</small>
        </div>
        <div className="pilot-hero-art" aria-label="Illustrative example of a work-sample review">
          <div className="pilot-art-top"><span className="pilot-art-mark">Z</span><strong>zora</strong><span className="pilot-art-label">WORK SAMPLE</span></div>
          <div className="pilot-art-body">
            <span className="pilot-kicker">ILLUSTRATIVE REVIEW</span>
            <h2>Backend engineering</h2>
            <p>Evidence for a role-specific assessment</p>
            <div className="pilot-evidence"><span>01</span><div><strong>API design</strong><p>Explains retry behavior and trade-offs.</p></div></div>
            <div className="pilot-evidence"><span>02</span><div><strong>Database reasoning</strong><p>Explore transaction boundaries in an interview.</p></div></div>
            <div className="pilot-art-note">✓ Human reviewer decision required</div>
          </div>
          <small>Example only · No real candidate data</small>
        </div>
      </section>
      <section className="pilot-section" id="how-it-works">
        <span className="pilot-kicker">THE HIRING JOURNEY</span>
        <h2>How Zora works</h2>
        <p className="pilot-intro">A connected workflow from the job brief to a human hiring decision.</p>
        <div className="pilot-steps">{steps.map(([number, title, text]) => <article key={number}><span>{number}</span><h3>{title}</h3><p>{text}</p></article>)}</div>
      </section>
      <section className="pilot-section pilot-comparison" id="platform">
        <div><span className="pilot-kicker">WHY ZORA</span><h2>Go beyond the resume.</h2>
          <p className="pilot-intro">A job listing can surface interest. Zora adds a structured view of demonstrated skills and reviewer context.</p></div>
        <div className="pilot-compare-grid">
          <article><h3>Resume-led screening</h3><p>Teams often start with CVs and a first conversation to understand role fit.</p></article>
          <article><h3>Zora&apos;s pilot workflow</h3><p>Review written work samples, qualification decisions and role context. AI can assist with interview questions and evidence summaries when configured.</p></article>
        </div>
      </section>
      <section className="pilot-section" id="trust">
        <span className="pilot-kicker">TRUST BY DESIGN</span><h2>People stay in control.</h2>
        <div className="pilot-steps pilot-trust-grid">
          <article><h3>For candidates</h3><p>Standard assessments are free. Candidates choose discovery visibility and whether to share contact details through introductions.</p></article>
          <article><h3>For employers</h3><p>Company verification is required for qualified talent discovery. Review evidence with your team and own every hiring decision.</p></article>
          <article><h3>For reviewers</h3><p>Human reviewers record qualification decisions and notes. AI-assisted interviews require provider configuration and candidate acknowledgement.</p></article>
        </div>
      </section>
      <section className="pilot-final"><div><span className="pilot-kicker">EMPLOYER PILOT</span><h2>Bring one role to the pilot.</h2><p>Explore the workflow with your hiring team and discuss what you need for your first opening.</p></div>
        <div className="pilot-actions"><Link className="button button-primary" href="/pilot">Request a hiring pilot ↗</Link><Link className="button button-secondary" href="/pilot/guide">View demo walkthrough</Link></div>
      </section>
    </main>
    <footer className="ki-footer"><div className="ki-footer-brand"><span className="ki-mini-mark">Z</span><strong>zora</strong><small>Technology hiring for India.</small></div>
      <div className="ki-footer-links"><Link href="/pilot">Hiring pilot</Link><Link href="/pilot/guide">Demo guide</Link><Link href="/login">Log in</Link></div>
      <div className="ki-footer-copy">© {new Date().getFullYear()} Zora</div></footer>
  </>;
}
