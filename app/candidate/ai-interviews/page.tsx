import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { CandidateJobAIInterviews } from "@/components/candidate/job-ai-interviews";
import { requireRole } from "@/lib/auth/guards";
export default async function CandidateAIInterviewsPage(){
 const profile=await requireRole("candidate");
 return <DashboardShell profile={profile} role="candidate" title="AI job interviews"><div className="breadcrumb-row"><Link href="/candidate/dashboard" className="text-link">← Candidate overview</Link></div><div className="page-title"><div><h1>AI job interviews</h1><p>Complete short, adaptive interviews for jobs where an employer has invited you.</p></div><span className="pill pill-blue">AI-assisted</span></div><CandidateJobAIInterviews/></DashboardShell>;
}
