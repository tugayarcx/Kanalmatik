"use client";
import Link from "next/link";
import { useState } from "react";
import type { OlurVerisi } from "@/lib/olur";
import { Istenen, Kapak, Karar, mudureYaz, UYE_SONUC, useIzle, VideoKarti, type Sonuc } from "./Izle";

/** Olurunu bekleyen videolar, altında düzeltmeye gidenler. Son kararın sonucu üstte yazar. */
export function Bekleyenler({ v }: { v: OlurVerisi }) {
  const [sonuc, setSonuc] = useState<Sonuc | null>(null), [ac, izle] = useIzle(setSonuc);
  return (
    <section id="olur" className="ob-bolum">
      <h2>{v.yonetici || v.bekleyen.some((x) => x.karar) ? "Olurunu bekleyenler" : "Olur bekleyenler"}</h2>
      {sonuc && <p className={"karar-sonuc" + (sonuc.olur ? "" : " dz")} role="status"><b>{sonuc.olur ? "Olur verdin" : "Düzeltmeye gitti"}</b>“{sonuc.ad}”. {sonuc.olur ? sonuc.uye ? UYE_SONUC : "Takvime girecek." : "Yeni sürümü gelince burada yeniden olurunu bekler."}</p>}
      {!v.bekleyen.length && <p className="ob-bos">Şu an bekleyen video yok.</p>}
      {v.bekleyen.map((x) => (
        <article key={x.id} className="bekleyen-karti">
          <button type="button" className="kucuk-kapak" aria-label={`${x.ad} videosunu izle`} onClick={() => ac(x)}><Kapak v={x} /></button>
          <div className="bekleyen-yazi"><h3>{x.ad}</h3><p className="soluk">{x.marka} · {x.yer}</p><Istenen v={x} /></div>
          <Karar v={x} bitti={setSonuc} />
        </article>
      ))}
      {v.duzeltmede.length > 0 && <h3 className="ob-ara">Düzeltmede, yeni sürümü bekleniyor</h3>}
      {v.duzeltmede.map((x) => (
        <article key={x.id} className="bekleyen-karti duzeltmede">
          <button type="button" className="kucuk-kapak" aria-label={`${x.ad} videosunu izle`} onClick={() => ac(x)}><Kapak v={x} /></button>
          <div className="bekleyen-yazi"><h3>{x.ad}</h3><p className="soluk">{x.marka} · {x.yer}</p><Istenen v={x} /></div>
        </article>
      ))}
      {izle}
    </section>
  );
}

/** Ana ekrandaki video sırası: bekleyenler ve düzeltmedekiler zaten yukarıda olduğu için burada sıradakiler ve çıkanlar durur. */
export function VideoSirasi({ v }: { v: OlurVerisi }) {
  const [ac, izle] = useIzle(), l = v.videolar.filter((x) => x.durum !== "bekliyor" && x.durum !== "duzeltmede").slice(0, 6);
  return (
    <section className="ob-bolum">
      <div className="ob-bas"><h2>Videolar</h2><Link href="/panel/videolar">Tümünü gör<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4" /></svg></Link></div>
      {l.length ? <div className="video-ray">{l.map((x) => <VideoKarti key={x.id} v={x} ac={ac} />)}</div> : <p className="ob-bos">Takvimde henüz video yok.</p>}
      {izle}
    </section>
  );
}

export function Mudur({ m }: { m: NonNullable<OlurVerisi["mudur"]> }) {
  const [yazi, setYazi] = useState(""), [durum, setDurum] = useState(""), [mesgul, setMesgul] = useState(false);
  const gonder = async () => {
    if (!yazi.trim() || mesgul) return;
    setMesgul(true); setDurum("");
    try { await mudureYaz(yazi.trim()); setYazi(""); setDurum("Kaydedildi, Müdür okuyunca cevaplar."); } catch (e) { setDurum((e as Error).message); } finally { setMesgul(false); }
  };
  return (
    <section className="ob-bolum">
      <h2>Müdür ne diyor</h2>
      <div className="mudur">
        <div className="mudur-kim"><span aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="4.5" fill="#fff" /><rect x="8" y="10" width="2.4" height="5" rx="1.2" fill="#14213d" /><rect x="13.6" y="10" width="2.4" height="5" rx="1.2" fill="#14213d" /><path d="M12 6V3" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" /><circle cx="12" cy="2.6" r="1.4" fill="#fff" /></svg></span><div><b>Müdür</b><small>{m.zaman}</small></div></div>
        <p>{m.metin}</p>
        <form onSubmit={(e) => { e.preventDefault(); gonder(); }}>
          <input type="text" aria-label="Müdüre yaz" placeholder="Müdüre yaz" maxLength={1800} value={yazi} onChange={(e) => setYazi(e.target.value)} />
          <button type="submit" aria-label="Gönder" disabled={mesgul}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg></button>
        </form>
        <small role="status">{durum}</small>
      </div>
    </section>
  );
}
