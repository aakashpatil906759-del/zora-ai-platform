import Link from "next/link";
import { SiteNav } from "@/components/site-nav";
import { SignupForm } from "@/components/signup-form";

type SignupPageProps = {
  searchParams: Promise<{ role?: string | string[] }>;
};

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const params = await searchParams;
  const initialRole = params.role === "employer" ? "employer" : "candidate";

  return (
    <>
      <SiteNav />
      <main className="auth-wrap">
        <section className="auth-card">
          <span className="eyebrow">Create your account</span>
          <h1>Join Zora</h1>
          <p>Choose how you&apos;ll use the platform. Candidate accounts are free.</p>
          <SignupForm initialRole={initialRole} />
          <div className="auth-bottom">
            Already registered? <Link className="text-link" href="/login">Log in</Link>
          </div>
        </section>
      </main>
    </>
  );
}
