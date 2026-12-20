import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { FullStackAssessment } from "@/components/assessments/full-stack-assessment";
import { requireRole } from "@/lib/auth/guards";

export default async function FullStackAssessmentPage() {
  const profile = await requireRole("candidate");
  return (
    <DashboardShell profile={profile} role="candidate" title="Full Stack qualification">
      <div className="breadcrumb-row"><Link href="/candidate/assessments" className="text-link">← Role assessments</Link></div>
      <FullStackAssessment candidateId={profile.id} />
    </DashboardShell>
  );
}
