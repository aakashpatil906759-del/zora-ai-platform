import Link from "next/link";
import { DashboardShell } from "@/components/dashboard-shell";
import { CandidateProfileForm } from "@/components/candidate/profile-form";
import { ResumeWorkspace } from "@/components/candidate/resume-workspace";
import { requireRole } from "@/lib/auth/guards";
import { createClient } from "@/lib/supabase/server";

type CandidateRow = {
  city: string | null;
  headline: string | null;
  profile_summary: string | null;
  experience_years: number | null;
  portfolio_url: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  expected_salary_min: number | null;
  expected_salary_max: number | null;
  availability: string | null;
  is_discoverable: boolean;
  skills: string[] | null;
  resume_path: string | null;
};

const emptyProfile: CandidateRow = {
  city: null,
  headline: null,
  profile_summary: null,
  experience_years: null,
  portfolio_url: null,
  linkedin_url: null,
  github_url: null,
  expected_salary_min: null,
  expected_salary_max: null,
  availability: null,
  is_discoverable: false,
  skills: [],
  resume_path: null,
};

export default async function CandidateProfilePage() {
  const profile = await requireRole("candidate");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("candidate_profiles")
    .select("city, headline, profile_summary, experience_years, portfolio_url, linkedin_url, github_url, expected_salary_min, expected_salary_max, availability, is_discoverable, skills, resume_path")
    .eq("user_id", profile.id)
    .maybeSingle();

  const candidate = (data as CandidateRow | null) ?? emptyProfile;
  let resumeUrl: string | null = null;
  if (candidate.resume_path) {
    const { data: signed } = await supabase.storage
      .from("candidate-resumes")
      .createSignedUrl(candidate.resume_path, 300);
    resumeUrl = signed?.signedUrl ?? null;
  }

  return (
    <DashboardShell profile={profile} role="candidate" title="My professional profile">
      <div className="breadcrumb-row"><Link href="/candidate/dashboard" className="text-link">← Candidate overview</Link></div>
      <div className="page-title"><div><h1>Your professional profile</h1><p>Build a clear, accurate record of your experience, skills and work.</p></div><span className="pill pill-blue">Editable profile</span></div>
      <ResumeWorkspace />
      <CandidateProfileForm
        userId={profile.id}
        fullName={profile.full_name}
        email={profile.email}
        initial={{ ...candidate, skills: candidate.skills ?? [] }}
        initialResumeUrl={resumeUrl}
        profileTableAvailable={!error}
      />
    </DashboardShell>
  );
}
