import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, UserRole } from "@/types/database";

export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    console.error("Zora auth session lookup failed:", {
      error: userError?.message ?? null,
      hasUser: Boolean(user),
    });
    return null;
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, full_name, email, created_at")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !data) {
    // Server-side diagnostics only. Never expose user IDs or database details
    // in the browser response, and never bypass the profiles RLS policy.
    console.error("Zora profile lookup failed:", {
      error: error?.message ?? null,
      code: error?.code ?? null,
      hasProfile: Boolean(data),
    });
    return null;
  }
  return data as Profile;
}

export function dashboardPath(role: UserRole): string {
  if (role === "candidate") return "/candidate/dashboard";
  if (role === "employer") return "/employer/dashboard";
  return "/admin/dashboard";
}

export async function requireRole(role: UserRole): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (profile.role !== role) redirect(dashboardPath(profile.role));
  return profile;
}
