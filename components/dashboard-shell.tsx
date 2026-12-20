import { Brand } from "@/components/brand";
import { DashboardNavigation } from "@/components/dashboard-navigation";
import { NotificationCenter } from "@/components/notification-center";
import { signOut } from "@/app/actions";
import type { Profile, UserRole } from "@/types/database";

type Props = {
  profile: Profile;
  role: UserRole;
  title: string;
  children: React.ReactNode;
};

const navByRole: Record<UserRole, { label: string; href: string; icon: string }[]> = {
  candidate: [
    { label: "Overview", href: "/candidate/dashboard", icon: "⌂" },
    { label: "My profile", href: "/candidate/profile", icon: "◉" },
    { label: "AI interview practice", href: "/candidate/interview-practice", icon: "✧" },
    { label: "AI job interviews", href: "/candidate/ai-interviews", icon: "◷" },
    { label: "Role assessments", href: "/candidate/assessments", icon: "▤" },
    { label: "Explore jobs", href: "/candidate/jobs", icon: "⌕" },
    { label: "My applications", href: "/candidate/dashboard#applications", icon: "↗" },
  ],
  employer: [
    { label: "Overview", href: "/employer/dashboard", icon: "⌂" },
    { label: "Company profile", href: "/employer/dashboard#company", icon: "▦" },
    { label: "My jobs", href: "/employer/dashboard#jobs", icon: "▤" },
    { label: "Find talent", href: "/employer/dashboard#talent", icon: "⌕" },
  ],
  admin: [
    { label: "Overview", href: "/admin/dashboard", icon: "⌂" },
    { label: "Verifications", href: "/admin/dashboard#verifications", icon: "✓" },
    { label: "Assessments", href: "/admin/dashboard#assessments", icon: "▤" },
    { label: "Review records", href: "/admin/dashboard#audit", icon: "◷" },
  ],
};

export function DashboardShell({ profile, role, title, children }: Props) {
  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <Brand />
        <div className="sidebar-label">Workspace</div>
        <DashboardNavigation items={navByRole[role]} />
        <div className="sidebar-bottom">
          <div className="sidebar-label">Account</div>
          <form action={signOut}>
            <button className="side-link" type="submit" style={{ width: "100%", border: 0, background: "transparent", textAlign: "left" }}>
              <span aria-hidden="true">↪</span> Sign out
            </button>
          </form>
        </div>
      </aside>
      <div className="dashboard-main">
        <header className="topbar">
          <div><strong>{title}</strong><br/><small>{role === "candidate" ? "Candidate workspace" : role === "employer" ? "Employer workspace" : "Platform administration"}</small></div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <NotificationCenter />
            <span className="pill pill-blue">{role}</span>
            <span style={{ fontSize: 13, fontWeight: 700 }}>{profile.full_name}</span>
          </div>
        </header>
        <main className="dashboard-content">{children}</main>
      </div>
    </div>
  );
}
