import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { PracticeInterview } from "@/components/interview/practice-interview";
import { requireRole } from "@/lib/auth/guards";

export default async function CandidateInterviewPracticePage() {
  const profile = await requireRole("candidate");
  return (
    <DashboardShell profile={profile} role="candidate" title="AI interview practice">
      <div className="breadcrumb-row"><Link href="/candidate/dashboard" className="text-link">← Candidate overview</Link></div>
      <PracticeInterview />
    </DashboardShell>
  );
}
