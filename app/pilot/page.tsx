import type { Metadata } from "next";
import Link from "next/link";
import { SiteNav } from "@/components/site-nav";
import { PilotInquiryForm } from "@/components/pilot-inquiry-form";
import { isContactEmail } from "@/lib/pilot-intake";

export const metadata: Metadata = { title: "Request a hiring pilot | Zora" };
export const dynamic = "force-dynamic";

export default function PilotPage() {
  const contact = process.env.ZORA_PILOT_CONTACT_EMAIL?.trim();
  return <><SiteNav /><main className="pilot-page">
    <Link className="text-link" href="/">← Back to Zora</Link>
    <p className="pilot-kicker">EMPLOYER PILOT</p>
    <h1>Request a hiring pilot.</h1>
    <p className="pilot-page-lead">Start with one technology role. Tell us what you need to hire for so we can discuss the pilot process with your team.</p>
    <div className="pilot-page-grid">
      <section className="pilot-page-card">
        {isContactEmail(contact) ? <PilotInquiryForm contact={contact} /> : <>
          <h2>Contact setup in progress</h2>
          <p>Pilot email inquiries are not available on this deployment yet. You can create an employer account to explore onboarding.</p>
          <Link className="button button-primary" href="/signup?role=employer">Create employer account</Link>
        </>}
      </section>
      <aside className="pilot-page-card"><h2>What to prepare</h2>
        <ul><li>A role title and the skills it requires.</li><li>Your expected hiring timeline and work location.</li><li>A team member who can review evidence and make hiring decisions.</li></ul>
        <p>Company verification is required before job publishing and talent discovery.</p>
        <Link className="text-link" href="/pilot/guide">Explore the demo walkthrough →</Link>
      </aside>
    </div>
  </main></>;
}
