import Link from "next/link";
import { BuyukPil } from "@/components/BuyukPil";
import { Logo } from "@/components/Logo";
import { Pil } from "@/components/Pil";
import { Platform } from "@/components/Platform";
import { bugunIstanbul, gunEkle } from "@/lib/pil";

export const revalidate = 1800; // pildeki günler bugünden başlar

const ORNEK = [
  ["instagram", "Türkçe", 7], ["youtube", "Türkçe", 7], ["instagram", "İngilizce", 5], ["youtube", "İngilizce", 6], ["instagram", "İspanyolca", 2],
] as const;

export default function Acilis() {
  const bugun = bugunIstanbul();
  const gunler = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(gunEkle(bugun, i) + "T12:00:00Z");
    const ad = (weekday: "short" | "long") => d.toLocaleDateString("tr-TR", { weekday, timeZone: "UTC" });
    return { kisa: ad("short"), uzun: ad("long"), no: d.getUTCDate() };
  });
  return (
    <div className="acilis">
      <header><Logo /><Link className="dugme ikincil" href="/giris">Giriş yap</Link></header>
      <main>
        <section className="on">
          <h1>Kanalların kaç&nbsp;gün daha dolu?</h1>
          <div>
            <p>Kanalmatik, Instagram ve YouTube hesaplarında hazır bekleyen içeriğin kaç gün yettiğini gösterir.</p>
            <Link className="dugme buyukce" href="/giris?kayit=1">Hesap aç</Link>
          </div>
          <BuyukPil gunler={gunler} />
        </section>

        <section className="ikili">
          <div><h2>Her hesabın kendi pili var</h2>
            <p>Relay anahtarını bir kez gir, bütün hesapların gelsin. Üç güne inen hesap kırmızıya döner.</p></div>
          <ul className="ornek" aria-label="Örnek hesap listesi">
            {ORNEK.map(([p, ad, g]) => (
              <li key={p + ad}><Platform ad={p} /><span>{ad}</span><Pil gun={g} hedef={7} /><b>{g} gün</b></li>
            ))}
          </ul>
        </section>

        <section className="ikili">
          <div><h2>Claude'a sor, planlasın</h2>
            <p>Hesaplarını Claude'a bağla. Durumu okur, izin verirsen boş günlere paylaşım planlar.</p></div>
          <div className="sohbet" aria-label="Örnek konuşma">
            <p className="ben">Bu hafta hangi hesap boşalıyor?</p>
            <p>İspanyolca Instagram. İki günlük içerik kalmış, {gunler[2].uzun} boş.</p>
          </div>
        </section>
      </main>
      <footer><Logo /><Link href="/giris?kayit=1">Hesap aç</Link></footer>
    </div>
  );
}
