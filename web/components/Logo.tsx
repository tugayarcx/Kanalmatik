import Link from "next/link";
import { headers } from "next/headers";
import { ajansEvi } from "@/lib/adres";
import { KANALMATIK_LOGO, OLUR_LOGO } from "@/lib/logolar";
import { AJANS } from "@/lib/menu";

/** Adresin logosu: Olur'da el yazısı, ajansta Kanalmatik. `sinif="ad"`: üst satırdaki hâli. Ajans tam sayfa açılır, önceden yüklenmez. */
export async function Logo({ href = "/", sinif = "logo" }: { href?: string; sinif?: string }) {
  const ajans = ajansEvi(await headers());
  return (
    <Link href={href} className={sinif + (ajans ? " km" : "")} aria-label={ajans ? "Kanalmatik" : "Olur"} prefetch={href === AJANS ? false : undefined}>
      <span dangerouslySetInnerHTML={{ __html: ajans ? KANALMATIK_LOGO : OLUR_LOGO }} />
    </Link>
  );
}
