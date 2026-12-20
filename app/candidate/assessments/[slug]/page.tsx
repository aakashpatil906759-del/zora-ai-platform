import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { RoleWorkSampleAssessment } from "@/components/assessments/role-work-sample-assessment";
import { roleWorkSampleTracks } from "@/lib/assessments/role-work-sample-tracks";
import { requireRole } from "@/lib/auth/guards";

type Props = { params: Promise<{ slug: string }> };

export default async function RoleWorkSamplePage({ params }: Props) {
  const profile = await requireRole("candidate");
  const { slug } = await params;
  const track = roleWorkSampleTracks.find(item => item.slug === slug);
  if (!track) notFound();
  return <DashboardShell profile={profile} role="candidate" title={track.name + " qualification"}>
    <div className="breadcrumb-row"><Link href="/candidate/assessments" className="text-link">← Role assessments</Link></div>
    <RoleWorkSampleAssessment candidateId={profile.id} slug={track.slug} roleName={track.name} />
  </DashboardShell>;
}
