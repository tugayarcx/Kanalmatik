import Link from "next/link";
/** `sinif="ad"`: üst satırdaki hâli. Ajans adresi tam sayfa açılır, önceden yüklenmez. */
export function Logo({ href = "/", sinif = "logo" }: { href?: string; sinif?: string }) {
  return (
    <Link href={href} className={sinif} aria-label="Olur" prefetch={href === "/panel/ajans" ? false : undefined}>
      <svg aria-hidden="true" width="70" height="32" viewBox="0 -68 474 216" fill="none" strokeLinecap="round" strokeLinejoin="round"><defs><linearGradient id="olur-g" gradientUnits="userSpaceOnUse" x1="14" y1="0" x2="462" y2="0"><stop offset="0" stopColor="#ff7419"/><stop offset=".34" stopColor="#f0560f"/><stop offset=".64" stopColor="#d8261e"/><stop offset="1" stopColor="#ff7419"/></linearGradient></defs><path d="M291.5 56.5C281.5 82.5 279.5 104.5 293.5 108.5C327.5 114.5 381.5 8.5 461.5 -43.5" stroke="url(#olur-g)" strokeWidth="14"/><path d="M18 132C96 120 214 116 340 126C290 126 236 130 196 137" stroke="url(#olur-g)" strokeWidth="11.2"/><path d="M58 46C34 34 12 56 14 80C16 104 50 106 62 82C70 62 60 44 46 48C58 66 92 60 110 34C130 4 138 -40 122 -46C104 -50 98 20 102 62C105 94 120 104 136 94C152 82 158 62 162 44C155 68 152 98 170 100C190 101 204 72 210 44C203 70 202 100 218 100C236 98 246 66 252 38C254 50 268 54 282 48C272 74 270 96 284 100C318 106 372 0 452 -52" stroke="#14213d" strokeWidth="14"/></svg>
    </Link>
  );
}
