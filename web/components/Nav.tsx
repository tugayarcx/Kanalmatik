"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const SAYFALAR = [
  ["/panel", "Hesaplar"], ["/panel/takvim", "Takvim"], ["/panel/baglantilar", "Bağlantılar"],
  ["/panel/ekip", "Ekip"], ["/panel/claude", "Claude"], ["/panel/ayarlar", "Ayarlar"],
] as const;

export function Nav({ admin }: { admin: boolean }) {
  const yol = usePathname();
  return (
    <nav className="nav" aria-label="Bölümler">
      {SAYFALAR.map(([h, ad]) => <Link key={h} href={h} aria-current={yol === h ? "page" : undefined}>{ad}</Link>)}
      {admin && <Link href="/admin" aria-current={yol === "/admin" ? "page" : undefined}>Yönetim</Link>}
    </nav>
  );
}
