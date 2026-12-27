import Link from "next/link";
/** `sinif="ad"`: üst satırdaki hâli. Ajans adresi tam sayfa açılır, önceden yüklenmez. */
export function Logo({ href = "/", sinif = "logo" }: { href?: string; sinif?: string }) {
  return (
    <Link href={href} className={sinif} prefetch={href === "/panel/ajans" ? false : undefined}>
      <svg aria-hidden="true" width="32" height="20" viewBox="0 0 32 20">
        <rect width="28" height="20" rx="6" fill="currentColor" /><rect x="29.5" y="6.5" width="2.5" height="7" rx="1.25" fill="currentColor" />
        <rect x="4" y="4" width="5.5" height="12" rx="2" fill="var(--vurgu)" /><rect x="11.2" y="4" width="5.5" height="12" rx="2" fill="var(--vurgu)" />
      </svg>
      <span>Kanalmatik</span>
    </Link>
  );
}
