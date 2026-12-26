import Link from "next/link";
import { ASAMA, MARKA, type Marka, type UretimDurumu, type Video } from "@/lib/uretim";

const gunYaz = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "short", timeZone: "UTC" });
const ilkGun = (v: Video) => Object.values(v.hesap).map((x) => x.g).sort()[0] ?? null;
const DURUM: Record<string, [string, string]> = { published: ["iyi", "yayında"], failed: ["kotu", "hata"], publishing: ["uyari", "yükleniyor"] };

export function uretimOzeti(d: UretimDurumu) {
  const say = (f: (v: Video) => boolean) => d.videolar.filter(f).length;
  const rv = d.revizeler.filter((r) => !r.yapildi).length;
  return [`${say((v) => v.asama > 1 && v.asama < 7)} video sırada ya da yapılıyor, ${say((v) => v.asama === 7)} video planlı.`, rv > 0 && `${rv} revize bekliyor.`].filter(Boolean).join(" ");
}

export function UretimListe({ d, marka, kok }: { d: UretimDurumu; marka: Marka; kok: string }) {
  const videolar = d.videolar.filter((v) => v.marka === marka);
  if (!d.zaman) return <p className="mesaj hata">Üretim verisi şu an okunamıyor. Birazdan yeniden dene.</p>;
  return (
    <>
      {d.tikanmalar.map((t) => <p key={t.baslik} className="mesaj hata"><b>{t.baslik}</b> {t.detay} {t.yap}</p>)}
      <nav className="sekme marka-sec" aria-label="Sayfa">
        {(Object.keys(MARKA) as Marka[]).map((m) => <Link key={m} href={`${kok}/uretim?marka=${m}`} aria-current={m === marka ? "page" : undefined}>{MARKA[m]}</Link>)}
      </nav>
      {ASAMA.map((ad, a) => {
        const grup = videolar.filter((v) => v.asama === a).sort((x, y) => (ilkGun(x) ?? "9").localeCompare(ilkGun(y) ?? "9"));
        if (!grup.length) return null;
        return (
          <details key={ad} className="asama" open={a < 8}>
            <summary>{ad}<span className="soluk">{grup.length} video</span></summary>
            <ul>{grup.map((v) => (
              <li key={v.id}><Link href={`${kok}/uretim/${v.id}`}>
                {v.kapak ? <img src={v.kapak} alt="" loading="lazy" /> : <span className="kapaksiz">{v.yil}</span>}
                <b>{v.ad}</b>
                <span className="soluk kucuk">{ilkGun(v) ? gunYaz(ilkGun(v)!) : v.yil}</span>
                {v.bekleyen > 0 && <span className="rozet uyari">revize bekliyor</span>}
              </Link></li>))}
            </ul>
          </details>
        );
      })}
    </>
  );
}

const hesapAdi = (a: string) => { const [, dil, pl] = a.split("-"); return `${{ tr: "Türkçe", en: "İngilizce", es: "İspanyolca" }[dil] ?? dil} ${pl === "ig" ? "Instagram" : "YouTube"}`; };

/** Videonun aşaması, önizlemesi, çıkış günleri. Revize bölümü yalnız panelden `children` ile gelir. */
export function VideoDetay({ v, d, kok, children }: { v: Video; d: UretimDurumu; kok: string; children?: React.ReactNode }) {
  const notlar = d.revizeler.filter((r) => r.video === v.id);
  const hesaplar = ["tr", "en", "es"].flatMap((dil) => ["ig", "yt"].map((p) => `${v.marka}-${dil}-${p}`));
  return (
    <>
      <header className="baslik"><div>
        <Link className="soluk kucuk" href={`${kok}/uretim?marka=${v.marka}`}>← {MARKA[v.marka]}</Link>
        <h1>{v.ad}</h1><p className="soluk">{v.yil} · Aşama {v.asama}/8: {ASAMA[v.asama]}</p></div></header>
      <div className="video-detay">
        {v.video ? <video src={v.video} poster={v.kapak ?? undefined} controls playsInline preload="none" /> : v.kapak ? <img src={v.kapak} alt="" /> : <span className="kapaksiz">Önizleme yok</span>}
        <div className="yigin">
          {(children || notlar.length > 0) && (
            <section className="kart yigin"><h2>Revize</h2>
              {notlar.map((n) => (
                <div key={n.id} className="revize-not"><span className={"rozet " + (n.yapildi ? "iyi" : "uyari")}>{n.yapildi ? "yapıldı" : "bekliyor"}</span>
                  <p>{n.metin}{n.cevap && <><br /><span className="soluk">Ajan: {n.cevap}</span></>}</p></div>))}
              {children}
            </section>)}
          <section className="kart"><h2>Nerede, ne zaman</h2>
            <table><tbody>{hesaplar.map((a) => {
              const h = v.hesap[a], [renk, ad] = !h ? ["notr", "plan yok"] : DURUM[h.d] ?? ["uyari", "planlı"];
              return <tr key={a}><td>{hesapAdi(a)}</td><td>{h && `${gunYaz(h.g)} ${h.s ?? ""}`}</td><td><span className={"rozet " + renk}>{ad}</span></td>
                <td>{h?.u && <a href={h.u} target="_blank" rel="noopener">aç</a>}</td></tr>;
            })}</tbody></table>
          </section>
        </div>
      </div>
    </>
  );
}
