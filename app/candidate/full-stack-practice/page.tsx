import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { WorkSamplePractice } from "@/components/assessments/work-sample-practice";
import { fullStackV1 } from "@/lib/assessments/role-work-samples";
import { requireRole } from "@/lib/auth/guards";

export default async function FullStackPracticePage() {
  const profile = await requireRole("candidate");
  return <DashboardShell profile={profile} role="candidate" title="Full Stack practice">
    <div className="breadcrumb-row"><Link href="/candidate/assessments" className="text-link">← Role assessments</Link></div>
    <WorkSamplePractice blueprint={fullStackV1} candidateId={profile.id} />
  </DashboardShell>;
}
