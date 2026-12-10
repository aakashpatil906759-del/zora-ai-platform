import Link from "next/link";
import { SiteNav } from "@/components/site-nav";
import { LoginForm } from "@/components/login-form";

export default function LoginPage() {
  return <><SiteNav /><main className="auth-wrap"><section className="auth-card"><span className="eyebrow">Welcome back</span><h1>Log in to Zora</h1><p>Continue to your candidate or employer workspace.</p><LoginForm /><div className="auth-bottom">New to Zora? <Link className="text-link" href="/signup">Create an account</Link></div></section></main></>;
}
