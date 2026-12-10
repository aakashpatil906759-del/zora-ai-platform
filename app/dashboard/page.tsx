import { redirect } from "next/navigation";
import { getCurrentProfile, dashboardPath } from "@/lib/auth/guards";

export default async function DashboardRedirectPage() {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  redirect(dashboardPath(profile.role));
}
