import Link from "next/link";
import {DashboardShell} from "@/components/dashboard-shell";
import {AiExpertAssessment} from "@/components/assessments/ai-expert-assessment";
import {requireRole} from "@/lib/auth/guards";
export default async function AiExpertAssessmentPage(){const profile=await requireRole("candidate");return <DashboardShell profile={profile} role="candidate" title="AI expert qualification"><div className="breadcrumb-row"><Link href="/candidate/dashboard" className="text-link">← Candidate overview</Link></div><AiExpertAssessment/></DashboardShell>}
