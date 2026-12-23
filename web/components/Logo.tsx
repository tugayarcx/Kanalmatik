import Link from "next/link";
export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="logo">
      <i aria-hidden="true">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="8" width="16" height="9" rx="2.5" /><path d="M21 11v3" /><path d="M6 11v3M9.5 11v3M13 11v3" /></svg>
      </i>
      Kanalmatik
    </Link>
  );
}
