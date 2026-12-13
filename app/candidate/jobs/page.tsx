import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { CandidateJobBoard } from "@/components/candidate/job-board";
import { requireRole } from "@/lib/auth/guards";
export default async function CandidateJobsPage(){
 const profile=await requireRole("candidate");
 return <DashboardShell profile={profile} role="candidate" title="Explore jobs">
  <div className="breadcrumb-row"><Link href="/candidate/dashboard" className="text-link">← Candidate overview</Link></div>
  <div className="page-title"><div><h1>Explore jobs</h1><p>Find opportunities across technology, business and operations roles.</p></div><span className="pill pill-blue">Open positions</span></div>
  <section className="panel"><CandidateJobBoard/></section>
 </DashboardShell>;
}
