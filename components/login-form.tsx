"use client";

import { useState, type FormEvent } from "react";
import { loginAccount } from "@/app/auth/actions";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    try {
      const result = await loginAccount(email, password);
      setMessage(result.message);
      if (result.ok && result.redirectTo) {
        // Force a full request after the Server Action response has committed
        // Supabase auth cookies. The destination then reads the fresh session.
        window.location.assign(result.redirectTo);
      }
    } catch {
      setMessage("Zora could not complete login. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <form onSubmit={handleSubmit}>
    <div className="form-field"><label htmlFor="email">Email address</label><input id="email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></div>
    <div className="form-field"><label htmlFor="password">Password</label><input id="password" type="password" autoComplete="current-password" required maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Your password" /></div>
    {message && <p className={`form-note ${message.startsWith("Signed in") ? "success" : "error"}`} role="status">{message}</p>}
    <button className="button button-primary button-full" type="submit" disabled={busy}>{busy ? "Logging in…" : "Log in"}</button>
    <p className="form-note"><a className="text-link" href="/api/v1/system/health" target="_blank" rel="noreferrer">Check Supabase setup ↗</a></p>
  </form>;
}
