"use server";

import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

type RegisterInput = {
  fullName: string;
  email: string;
  password: string;
  role: "candidate" | "employer";
};

type RegisterResult = {
  ok: boolean;
  message: string;
  redirectTo?: string;
};

function friendlyAuthError(message: string): string {
  const normalized = message.toLowerCase();
  if (/failed to fetch|fetch failed|networkerror|load failed/.test(normalized)) {
    return "Zora could not reach Supabase Auth. Check that NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local belong to the same active Supabase project, then stop and restart the development server.";
  }
  if (normalized.includes("invalid url") || normalized.includes("invalid supabase url")) {
    return "The Supabase Project URL is invalid. Copy the exact HTTPS Project URL from the same Supabase project as your Publishable key.";
  }
  if (normalized.includes("invalid api key") || normalized.includes("invalid apikey")) {
    return "Supabase rejected the Publishable key. Copy the current Publishable key from the same project as the Project URL.";
  }
  if (normalized.includes("already registered") || normalized.includes("already been registered")) {
    return "An account with this email may already exist. Try logging in or use password recovery.";
  }
  if (normalized.includes("password") && (normalized.includes("weak") || normalized.includes("characters"))) {
    return "Choose a stronger password with at least 8 characters.";
  }
  if (normalized.includes("database error saving new user")) {
    return "Supabase received the signup request but could not create the Zora profile. Check that migration 0001_initial.sql ran successfully in this Supabase project.";
  }
  return message;
}

export async function registerAccount(input: RegisterInput): Promise<RegisterResult> {
  const fullName = input.fullName.trim();
  const email = input.email.trim().toLowerCase();
  const password = input.password;
  const role = input.role;

  if (fullName.length < 2 || fullName.length > 100) {
    return { ok: false, message: "Enter your full name (2–100 characters)." };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { ok: false, message: "Enter a valid email address." };
  }
  if (password.length < 8 || password.length > 128) {
    return { ok: false, message: "Your password must be between 8 and 128 characters." };
  }
  if (role !== "candidate" && role !== "employer") {
    return { ok: false, message: "Choose candidate or employer account type." };
  }

  try {
    const supabase = await createClient();
    const headerStore = await headers();
    const origin = headerStore.get("origin") || process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, role },
        emailRedirectTo: `${origin}/auth/callback`,
      },
    });

    if (error) {
      return { ok: false, message: friendlyAuthError(error.message) };
    }

    if (data.session) {
      return {
        ok: true,
        message: "Your account is ready. Opening your Zora workspace…",
        redirectTo: "/dashboard",
      };
    }

    return {
      ok: true,
      message: "Account created. Check your email and open the confirmation link to activate your account.",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown signup error";
    // Keep secrets and request payloads out of logs.
    console.error("Zora signup connection error:", message);

    if (/fetch failed|failed to fetch|networkerror|load failed/i.test(message)) {
      return {
        ok: false,
        message: "Zora could not reach Supabase Auth. Check that NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local belong to the same active Supabase project, then stop and restart the development server.",
      };
    }
    if (/supabase is not configured/i.test(message)) {
      return {
        ok: false,
        message: "Supabase is not configured. Copy .env.example to .env.local, add your Project URL and Publishable key, then restart the development server.",
      };
    }
    return { ok: false, message: "Zora could not complete signup. Check the server terminal for the connection error, then try again." };
  }
}

export async function loginAccount(emailInput: string, password: string): Promise<RegisterResult> {
  const email = emailInput.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || password.length === 0) {
    return { ok: false, message: "Enter your email address and password." };
  }

  try {
    const supabase = await createClient();
    const { data: authData, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const normalized = error.message.toLowerCase();
      if (normalized.includes("invalid login credentials")) {
        return { ok: false, message: "Email or password is incorrect. Check your details or use password recovery." };
      }
      if (/failed to fetch|fetch failed|networkerror|load failed/.test(normalized)) {
        return { ok: false, message: "Zora could not reach Supabase Auth. Check your .env.local Project URL and Publishable key, then restart the development server." };
      }
      return { ok: false, message: friendlyAuthError(error.message) };
    }

    // Resolve the destination from the trusted database profile after the
    // session has been established. Never trust the role sent by the browser.
    const userId = authData.user?.id;
    if (!userId) {
      return { ok: false, message: "Login succeeded but Supabase did not return a user session. Please try again." };
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();

    if (profileError || !profile) {
      console.error("Zora login profile lookup failed:", profileError?.message ?? "profile missing");
      return { ok: false, message: "You are signed in, but Zora could not find your workspace profile. Ask an administrator to check your profiles table." };
    }

    const redirectTo = profile.role === "admin"
      ? "/admin/dashboard"
      : profile.role === "employer"
        ? "/employer/dashboard"
        : "/candidate/dashboard";

    return { ok: true, message: "Signed in. Opening your Zora workspace…", redirectTo };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown login error";
    console.error("Zora login connection error:", message);
    if (/fetch failed|failed to fetch|networkerror|load failed/i.test(message)) {
      return { ok: false, message: "Zora could not reach Supabase Auth. Check that NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY belong to the same active project, then restart the development server." };
    }
    if (/supabase is not configured/i.test(message)) {
      return { ok: false, message: "Supabase is not configured. Add your Project URL and Publishable key to .env.local, then restart Zora." };
    }
    return { ok: false, message: "Zora could not complete login. Check the server terminal for the connection error." };
  }
}
