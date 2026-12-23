import Link from "next/link";
import { Logo } from "@/components/Logo";

export default async function DavetHata({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  return (
    <div className="orta"><div className="kart yigin"><Logo />
      <h2>Davet açılamadı</h2><p className="mesaj hata">{(m || "Bilinmeyen hata").slice(0, 200)}</p>
      <p className="soluk">Davet edildiğin e-postayla giriş yaptığından emin ol. Gerekirse çıkış yapıp doğru e-postayla gir.</p>
      <Link className="dugme" href="/panel">Panele dön</Link></div></div>
  );
}
