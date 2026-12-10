import Link from "next/link";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      href="/"
      className={`brand ${light ? "brand-light" : ""}`}
      aria-label="Zora home"
    >
      <span className="brand-mark" aria-hidden="true">
        <span className="brand-mark-core">Z</span>
        <span className="brand-mark-spark">✦</span>
      </span>
      <span className="brand-word">zora</span>
    </Link>
  );
}
