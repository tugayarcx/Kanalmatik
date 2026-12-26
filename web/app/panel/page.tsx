import Link from "next/link";
import { Sohbet } from "@/components/Sohbet";
import { Tazeleniyor } from "@/components/Tazeleniyor";
import { alanliOturum } from "@/lib/oturum";
import { sohbetVerisi } from "@/lib/sohbet";

export const maxDuration = 60; // Claude'un cevabı ve arka plandaki eşitleme için

export default async function SohbetSayfasi() {
  const veri = await sohbetVerisi(await alanliOturum());
  if (!veri.hesaplar.length && !veri.kararlar.length)
    return (
      <section className="bos-sayfa">
        <h1>Henüz hesap yok</h1>
        <p className="soluk">Relay anahtarını bağla; kanalların ve Instagram/YouTube hesapların otomatik gelsin.</p>
        <Link className="dugme" href="/panel/baglantilar">Hesapları bağla</Link>
      </section>
    );
  return <Sohbet veri={veri} tazeleniyor={veri.tazeleniyor && <Tazeleniyor />} />;
}
