import Link from "next/link";
export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="logo">
      <svg aria-hidden="true" width="30" height="18" viewBox="0 0 30 18">
        <rect x="1" y="1" width="24" height="16" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
        <rect x="27" y="6" width="3" height="6" rx="1.5" fill="currentColor" />
        <rect x="5" y="5" width="4" height="8" rx="1.5" fill="var(--somon-koyu)" /><rect x="11" y="5" width="4" height="8" rx="1.5" fill="var(--somon-koyu)" />
      </svg>
      Kanalmatik
    </Link>
  );
}
