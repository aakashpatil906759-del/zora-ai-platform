import type { Metadata } from "next";
import Link from "next/link";
import { SiteNav } from "@/components/site-nav";

export const metadata: Metadata = { title: "Employer demo walkthrough | Zora" };

const steps = [
  { title: "Complete company onboarding", text: "Create an employer account and submit company details for review. Job publishing and talent discovery become available after verification.", href: "/employer/dashboard#company", link: "Company workspace" },
  { title: "Create and publish a role", text: "In My jobs, add a role family, description, required skills and location. Publish the opening when it is ready for candidates.", href: "/employer/dashboard#jobs", link: "Job workspace" },
  { title: "Review applications", text: "Open a job to view its applicants. Review any qualification evidence the candidate chose to share, then update the hiring stage or schedule an interview.", href: "/employer/dashboard#jobs", link: "Open job workspace" },
  { title: "Find qualified talent", text: "Select a published job in Find talent. Search candidates qualified for that role who have opted into discovery. Results depend on available candidates.", href: "/employer/dashboard#talent", link: "Talent workspace" },
  { title: "Request an introduction", text: "Request contact from an eligible candidate. The candidate can accept, decline or revoke sharing. Contact details appear only when sharing is permitted.", href: "/employer/dashboard#talent", link: "Talent workspace" },
  { title: "Review interviews and decide", text: "From the job’s applicant view, coordinate interviews and review available interview reports. AI interviews require a configured provider. Your team records the hiring decision.", href: "/employer/dashboard#jobs", link: "Job workspace" },
];

export default function PilotGuidePage() {
  return <><SiteNav /><main className="pilot-page">
    <Link className="text-link" href="/pilot">← Hiring pilot</Link>
    <p className="pilot-kicker">EMPLOYER WALKTHROUGH</p>
    <h1>Explore the hiring journey.</h1>
    <p className="pilot-page-lead">Use this guide alongside the employer workspace. The walkthrough uses your actual account and available records. A verified company, published role and participating candidates are needed for the full journey.</p>
    <div className="pilot-guide-list">{steps.map((step, index) => <article className="pilot-page-card" key={step.title}>
      <span className="pilot-guide-number">{String(index + 1).padStart(2, "0")}</span>
      <div><h3>{step.title}</h3><p>{step.text}</p></div>
      <Link className="button button-secondary" href={step.href}>{step.link} →</Link>
    </article>)}</div>
    <div className="pilot-actions"><Link className="button button-primary" href="/signup?role=employer">Create employer account</Link>
      <Link className="button button-secondary" href="/login">Log in</Link>
      <Link className="text-link" href="/pilot">Request a hiring pilot →</Link></div>
  </main></>;
}
