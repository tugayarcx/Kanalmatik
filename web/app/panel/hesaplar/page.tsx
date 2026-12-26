import Link from "next/link";
import { Bekleyenler, Pano, panoOzeti } from "@/components/Pano";
import { Tazeleniyor } from "@/components/Tazeleniyor";
import { alanliOturum } from "@/lib/oturum";
import { alanDurumu } from "@/lib/durum";
import { arkadaTazele } from "@/lib/senk";
import { senkronizeEt } from "../eylemler";

export const maxDuration = 60; // arka plandaki eşitleme için

export default async function Hesaplar() {
  const { db, alan } = await alanliOturum();
  const tazeleniyor = await arkadaTazele(alan.id, 10);
  const d = await alanDurumu(db, alan.id);
  const hedef = d.alan?.hedef_gun ?? 7;
  const { data: bag } = await db.from("baglantilar").select("id, ad, son_senk, son_hata").eq("calisma_alani", alan.id);
  if (!d.hesaplar.length)
    return (
      <section className="bos-sayfa">
        <h1>Henüz hesap yok</h1>
        <p className="soluk">Relay anahtarını bağla; kanalların ve Instagram/YouTube hesapların otomatik gelsin.</p>
        <Link className="dugme" href="/panel/baglantilar">Hesapları bağla</Link>
      </section>
    );
  const sonSenk = (bag || []).map((b) => b.son_senk).filter(Boolean).sort().at(-1);
  return (
    <>
      <header className="baslik">
        <div><h1>Hesaplar</h1><p className="soluk">{panoOzeti(d.hesaplar, hedef)}</p></div>
        <form action={senkronizeEt} className="satir">
          {tazeleniyor && <Tazeleniyor />}
          <span className="soluk kucuk">Son eşitleme {sonSenk ? new Date(sonSenk).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "yok"}</span>
          <button className="dugme ikincil" type="submit">Şimdi eşitle</button>
        </form>
      </header>
      {(bag || []).filter((b) => b.son_hata).map((b) => <p key={b.id} className="mesaj hata">{b.ad}: {b.son_hata}</p>)}
      <Pano hesaplar={d.hesaplar} hedef={hedef} />
      <Bekleyenler hesaplar={d.bekleyen} />
    </>
  );
}
