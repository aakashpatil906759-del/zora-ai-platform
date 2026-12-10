"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type DashboardNavItem = { label: string; href: string; icon: string };

export function DashboardNavigation({ items }: { items: DashboardNavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Dashboard navigation">
      {items.map((item) => (
        <Link key={item.href} className={`side-link ${item.href === pathname ? "active" : ""}`} href={item.href}>
          <span aria-hidden="true">{item.icon}</span>{item.label}
        </Link>
      ))}
    </nav>
  );
}
