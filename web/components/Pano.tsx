import { Pil, pilDurumu } from "./Pil";
import { Platform, platformAdi } from "./Platform";
import type { HesapDurumu } from "@/lib/durum";

const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const gunYaz = (iso: string) => `${+iso.slice(8, 10)} ${AYLAR[+iso.slice(5, 7) - 1]}`;
const bosYaz = (g: string[]) => g.slice(0, 2).map(gunYaz).join(", ") + (g.length > 2 ? ` ve ${g.length - 2} gün` : "") + " boş";

/** Tek cümlelik durum: önce dikkat isteyen şey. */
export function panoOzeti(hesaplar: HesapDurumu[], hedef: number) {
  const hata = hesaplar.reduce((t, h) => t + h.hatalar.length, 0);
  const zayif = hesaplar.filter((h) => h.hazir <= 3).length;
  const tam = hesaplar.filter((h) => h.hazir >= hedef).length;
  return [
    hata && `${hata} paylaşım hata verdi.`,
    zayif && `${zayif} hesabın içeriği 3 gün ya da daha az.`,
    tam === hesaplar.length ? `Bütün hesaplar ${hedef} günlük hedefte.` : `${hesaplar.length} hesabın ${tam} tanesi ${hedef} günlük hedefte.`,
  ].filter(Boolean).join(" ");
}

export function Pano({ hesaplar, hedef }: { hesaplar: HesapDurumu[]; hedef: number }) {
  return [...new Set(hesaplar.map((h) => h.kanal))].map((k) => (
    <section key={k} className="kanal">
      <h2>{k}</h2>
      <div className="izgara">
        {hesaplar.filter((h) => h.kanal === k).map((h) => (
          <article key={h.id} className={"hesap " + pilDurumu(h.hazir, hedef)}>
            <div className="kim">
              <Platform ad={h.platform} />
              <div><h3>{h.gorunen_ad || `${platformAdi(h.platform)} ${h.dil.toUpperCase()}`}</h3>
                <span className="soluk kucuk">{h.kullanici_adi || "Relay'de bağlı değil"}</span></div>
            </div>
            <div className="gunsayi"><b>{h.hazir}</b> gün<span className="soluk kucuk">{h.son ? `son plan ${gunYaz(h.son)}` : "plan yok"}</span></div>
            <Pil gun={h.hazir} hedef={hedef} />
            {(h.bos.length > 0 || h.hatalar.length > 0) && (
              <div className="satir">
                {h.hatalar.length > 0 && <span className="rozet kotu" title={h.hatalar.map((x) => x.hata).join("\n")}>{h.hatalar.length} hata</span>}
                {h.bos.length > 0 && <span className="rozet uyari">{bosYaz(h.bos)}</span>}
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  ));
}

/** Henüz açılmamış TikTok hesapları: en altta, kapalı başlar. */
export function Bekleyenler({ hesaplar }: { hesaplar: HesapDurumu[] }) {
  if (!hesaplar.length) return null;
  return (
    <details className="bekleyen">
      <summary>TikTok<span className="soluk">{hesaplar.length} hesap, henüz açılmadı</span></summary>
      <ul>
        {hesaplar.map((h) => (
          <li key={h.id}><Platform ad={h.platform} /><span>{h.gorunen_ad || `${h.kanal} ${h.dil.toUpperCase()}`}</span></li>
        ))}
      </ul>
    </details>
  );
}
