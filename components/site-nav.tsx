import Link from "next/link";
import { Brand } from "@/components/brand";

export function SiteNav() {
  return (
    <header className="site-nav site-nav-home">
      <Brand />
      <nav className="nav-links" aria-label="Main navigation">
        <Link className="hide-mobile" href="/#platform">Platform</Link>
        <Link className="hide-mobile" href="/#how-it-works">How it works</Link>
        <Link className="hide-mobile" href="/#trust">Trust</Link>
        <Link href="/login">Log in</Link>
        <Link className="button button-primary nav-cta" href="/signup">Join the network <span aria-hidden="true">↗</span></Link>
      </nav>
    </header>
  );
}
