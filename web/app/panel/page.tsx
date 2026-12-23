import Link from "next/link";
import { Pil } from "@/components/Pil";
import { alanliOturum } from "@/lib/oturum";
import { alanDurumu } from "@/lib/durum";
import { alaniTazele } from "@/lib/senk";
import { senkronizeEt } from "./eylemler";

const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const gunYaz = (iso: string | null) => (iso ? `${+iso.slice(8, 10)} ${AYLAR[+iso.slice(5, 7) - 1]}` : "plan yok");
const PL: Record<string, string> = { instagram: "IG", youtube: "YT", tiktok: "TT" };

export default async function Hesaplar() {
  const { db, alan } = await alanliOturum();
  await alaniTazele(alan.id, 10);
  const d = await alanDurumu(db, alan.id);
  const hedef = d.alan?.hedef_gun ?? 7;
  const { data: bag } = await db.from("baglantilar").select("id, ad, son_senk, son_hata").eq("calisma_alani", alan.id);
  if (!d.hesaplar.length)
    return (
      <section className="kart yigin">
        <h2>Henüz hesap yok</h2>
        <p className="soluk">Relay anahtarını bağla; kanalların ve Instagram/YouTube hesapların otomatik gelsin.</p>
        <div><Link className="dugme" href="/panel/baglantilar">Hesapları bağla</Link></div>
      </section>
    );
  const tam = d.hesaplar.filter((h) => h.hazir >= hedef).length;
  const enAz = Math.min(...d.hesaplar.map((h) => h.hazir));
  const hata = d.hesaplar.reduce((t, h) => t + h.hatalar.length, 0);
  const kanallar = [...new Set(d.hesaplar.map((h) => h.kanal))];
  const sonSenk = (bag || []).map((b) => b.son_senk).filter(Boolean).sort().at(-1);
  return (
    <>
      <section className="ozet">
        <div className="kart"><b>{tam}<small className="soluk">/{d.hesaplar.length}</small></b><span className="soluk">hesap hedefte ({hedef} gün)</span></div>
        <div className="kart"><b style={{ color: enAz <= 3 ? "var(--kotu)" : undefined }}>{enAz}</b><span className="soluk">en düşük pil (gün)</span></div>
        <div className="kart"><b style={{ color: hata ? "var(--kotu)" : undefined }}>{hata}</b><span className="soluk">hatalı paylaşım</span></div>
      </section>
      {(bag || []).filter((b) => b.son_hata).map((b) => <p key={b.id} className="mesaj hata">{b.ad}: {b.son_hata}</p>)}
      <div className="satir">
        <span className="soluk kucuk">Son eşitleme: {sonSenk ? new Date(sonSenk).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" }) : "yok"}</span>
        <form action={senkronizeEt}><button className="dugme ikincil" type="submit">Şimdi eşitle</button></form>
      </div>
      {kanallar.map((k) => (
        <section key={k} className="yigin">
          <h2>{k}</h2>
          <div className="izgara">
            {d.hesaplar.filter((h) => h.kanal === k).map((h) => (
              <div key={h.id} className={"hesap" + (h.hazir <= 3 ? " kotu" : "")}>
                <div className="kim"><span className={"pl " + h.platform}>{PL[h.platform]}</span>
                  <span>{h.gorunen_ad || `${h.dil.toUpperCase()} ${h.platform === "instagram" ? "Instagram" : h.platform === "youtube" ? "YouTube" : "TikTok"}`}</span></div>
                <span className="soluk kucuk">{h.kullanici_adi || "Relay'de bağlı değil"}</span>
                <Pil gun={h.hazir} hedef={hedef} />
                <div className="gunsayi"><b>{h.hazir}<small> gün</small></b><span className="soluk kucuk">son {gunYaz(h.son)}</span></div>
                {h.bos.length > 0 && <span className="rozet uyari">boş: {h.bos.map(gunYaz).join(", ")}</span>}
                {h.hatalar.length > 0 && <span className="rozet kotu" title={h.hatalar.map((x) => x.hata).join("\n")}>{h.hatalar.length} hata</span>}
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
