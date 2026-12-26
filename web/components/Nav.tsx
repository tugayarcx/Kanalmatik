"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const ANA = [
  ["/panel", "Sohbet", "M3 4h14v10H9l-4 3v-3H3z"],
  ["/panel/hesaplar", "Hesaplar", "M3 4h6v6H3zM11 4h6v6h-6zM3 12h6v4H3zM11 12h6v4h-6z"],
  ["/panel/takvim", "Takvim", "M3 5h14v12H3zM3 9h14M7 3v4M13 3v4"],
  ["/panel/uretim", "Üretim", "M3 5h14v10H3zM8.5 7.8l4 2.2-4 2.2z"],
] as const;
const DIGER = [
  ["/panel/konular", "Konular", "M4 5h12M4 10h12M4 15h7"],
  ["/panel/istekler", "İstekler", "M10 4v12M4 10h12"],
  ["/panel/marka", "Marka", "M3.5 10.5l7-7h6v6l-7 7zM13 7h.01"],
  ["/panel/ajan", "Ajan", "M10 2.5v3M4 5.5h12v10H4zM7.5 9.5v1.5M12.5 9.5v1.5"],
  ["/panel/baglantilar", "Bağlantılar", "M8.5 11.5l3-3M9 6l1.8-1.8a3.5 3.5 0 0 1 5 5L14 11M11 14l-1.8 1.8a3.5 3.5 0 0 1-5-5L6 9"],
  ["/panel/ekip", "Ekip", "M7.5 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 17c0-3 2.5-5 5.5-5s5.5 2 5.5 5M13 4a3 3 0 0 1 0 5.5M15 12.5c2 .7 3 2.3 3 4.5"],
  ["/panel/claude", "Claude bağlantısı", "M7 3v4M13 3v4M5 7h10v3a5 5 0 0 1-10 0zM10 15v3"],
  ["/panel/ayarlar", "Ayarlar", "M3 6h7M14 6h3M3 14h3M10 14h7M12 4v4M8 12v4"],
] as const;
const YONETIM = ["/admin", "Yönetim", "M10 3l6 2.5v4c0 3.7-2.5 6.3-6 7.5-3.5-1.2-6-3.8-6-7.5v-4z"] as const;

/** Kendi başına bir sayfa: panel iskeletinin dışında açılır. */
const AJANS = ["/panel/ajans", "Ajans", "M10 2.5l6.5 3.7v7.6L10 17.5l-6.5-3.7V6.2zM3.5 6.2L10 10l6.5-3.8M10 10v7.5"] as const;

const URETIM = ["/panel/uretim", "/panel/konular", "/panel/ajan"];
/** Girişsiz görünen sayfalar ve oradaki adresleri. */
const ACIK: Record<string, string> = { "/panel/hesaplar": "/", "/panel/takvim": "/takvim", "/panel/uretim": "/uretim", "/panel/konular": "/konular" };

export function Nav({ admin, acik, uretim, onay = 0 }: { admin?: boolean; onay?: number; acik?: boolean; uretim?: boolean }) {
  const yol = usePathname();
  const goster = (l: readonly (readonly [string, string, string])[]) => l.filter(([h]) => uretim || !URETIM.includes(h));
  const link = ([h, ad, d]: readonly [string, string, string]) => (
    <Link key={h} href={h} aria-current={yol === h || (h.endsWith("/uretim") && yol.startsWith(h + "/")) ? "page" : undefined}>
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
      {ad}{h === "/admin" && onay > 0 && <span className="rozet kotu" title="onay bekliyor">{onay}</span>}
    </Link>
  );
  if (acik) return <nav className="nav" aria-label="Bölümler">{goster([...ANA, ...DIGER]).filter(([h]) => h in ACIK).map(([h, ad, d]) => link([ACIK[h], ad, d]))}</nav>;
  return (
    <nav className="nav" aria-label="Bölümler">
      {goster(ANA).map(link)}
      {admin && <a href={AJANS[0]}><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={AJANS[2]} /></svg>{AJANS[1]}</a>}
      {admin && link(YONETIM)}
      <details key={yol} open={DIGER.some(([h]) => h === yol)}><summary>Diğer</summary>{goster(DIGER).map(link)}</details>
    </nav>
  );
}
