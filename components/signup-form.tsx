"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { registerAccount } from "@/app/auth/actions";

type Role = "candidate" | "employer";

export function SignupForm({ initialRole = "candidate" }: { initialRole?: Role }) {
  const router = useRouter();
  const [role, setRole] = useState<Role>(initialRole);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    setSuccess(false);

    try {
      const result = await registerAccount({ fullName, email, password, role });
      setSuccess(result.ok);
      setMessage(result.message);
      if (result.ok && result.redirectTo) {
        router.replace(result.redirectTo);
        router.refresh();
      }
    } catch {
      setSuccess(false);
      setMessage("Zora could not complete signup. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className="form-field">
        <label>I&apos;m joining as</label>
        <div className="role-picker">
          <label className="role-option"><input type="radio" name="role" value="candidate" checked={role === "candidate"} onChange={() => setRole("candidate")} /> Candidate</label>
          <label className="role-option"><input type="radio" name="role" value="employer" checked={role === "employer"} onChange={() => setRole("employer")} /> Employer</label>
        </div>
      </div>
      <div className="form-field"><label htmlFor="fullName">Your full name</label><input id="fullName" autoComplete="name" required minLength={2} maxLength={100} value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Full name" /></div>
      <div className="form-field"><label htmlFor="signupEmail">Email address</label><input id="signupEmail" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></div>
      <div className="form-field"><label htmlFor="signupPassword">Password</label><input id="signupPassword" type="password" autoComplete="new-password" required minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" /></div>
      {message && <p className={`form-note ${success ? "success" : "error"}`} role="status">{message}</p>}
      <button className="button button-primary button-full" type="submit" disabled={busy}>{busy ? "Creating account…" : "Create free account"}</button>
      <p className="form-note">By creating an account, you agree to review our platform terms and privacy notice before using the service. This starter does not yet include production-ready legal consent capture.</p>
      <p className="form-note"><a className="text-link" href="/api/v1/system/health" target="_blank" rel="noreferrer">Check Supabase setup ↗</a> · This diagnostic never displays your API key.</p>
    </form>
  );
}
