import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { PythonBackendAssessment } from "@/components/assessments/python-backend-assessment";
import { requireRole } from "@/lib/auth/guards";

export default async function CandidateAssessmentsPage() {
  const profile = await requireRole("candidate");
  return (
    <DashboardShell profile={profile} role="candidate" title="Role assessments">
      <div className="breadcrumb-row"><Link href="/candidate/dashboard" className="text-link">← Candidate overview</Link></div>
      <PythonBackendAssessment />
    </DashboardShell>
  );
}
