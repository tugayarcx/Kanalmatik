"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { duzeltmeIste, hazirKarar, uyeOlurVer } from "@/app/panel/istekEylemleri";
import { AdimYazisi } from "./Bant";
import { Planla } from "./Planla";
import { DURUM_ADI, type OlurVideo } from "@/lib/olurTipleri";

const AJANS = "/panel/ajans/veri";
async function ajansIste(yol: string, govde?: object) {
  const r = await fetch(AJANS + yol, govde ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(govde) } : { cache: "no-store" });
  if (r.redirected) throw new Error("Oturumun kapanmış. Yeniden gir.");
  const v = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(v.hata || "Şu an olmadı. Yeniden dene.");
  return v;
}
export const mudureYaz = (metin: string) => ajansIste("", { kutu: "mudur", kutu_ad: "Müdür", tur: "not", metin });

/** Olur ya da düzeltme. Yetki sunucuda yeniden sorulur; burada yalnız doğru kapıya gönderilir. */
async function kararVer(v: OlurVideo, duzeltme: string | null) {
  if (v.karar?.tur === "ajans")
    await ajansIste("", { kutu: "onay", kutu_ad: "Onay Kapısı", marka: v.karar.m || null, video: v.id, surum: v.karar.surum, tur: duzeltme === null ? "onay" : "duzelt",
      metin: duzeltme === null ? `Onaylıyorum: “${v.ad}”${v.dil ? ` (${v.marka}, ${v.dil})` : ""} takvime girsin.` : `“${v.ad}” için düzeltme: ${duzeltme}` });
  else { const s = await (v.karar?.tur === "uye" ? duzeltme === null ? uyeOlurVer(v.id, v.video ?? v.link ?? "") : duzeltmeIste(v.id, duzeltme) : hazirKarar(v.id, duzeltme)); if (s?.hata) throw new Error(s.hata); }
}

/** Olur ve Düzelt düğmeleri. Olur takvime soktuğu için bir kez daha sorar. */
export type Sonuc = { ad: string; olur: boolean; uye?: boolean };
export const UYE_SONUC = "Bağlı hesabın varsa videoyu açıp gününü seçebilirsin.";
/** `hepsi`: aynı videonun öteki dilleri; karar hepsine birden gider. */
export function Karar({ v, buyuk, bitti, hepsi }: { v: OlurVideo; buyuk?: boolean; bitti?: (s: Sonuc) => void; hepsi?: OlurVideo[] }) {
  const [hal, setHal] = useState<"soru" | "emin" | "duzelt" | "bitti">("soru"), [yazi, setYazi] = useState(""), [hata, setHata] = useState(""), [mesgul, setMesgul] = useState(false), [olur, setKarar] = useState(true), yol = useRouter();
  if (!v.karar) return <p className="olur-not">Onay bekliyor.</p>;
  const uye = v.karar.tur === "uye";
  const gonder = async (duzeltme: string | null) => {
    setMesgul(true); setHata("");
    try { for (const x of hepsi?.length ? hepsi : [v]) await kararVer(x, duzeltme); setHal("bitti"); setKarar(duzeltme === null); bitti?.({ ad: v.ad, olur: duzeltme === null, uye }); yol.refresh(); } catch (e) { setHata((e as Error).message); if (hepsi && hepsi.length > 1) yol.refresh(); } finally { setMesgul(false); }
  };
  const geri = <button type="button" className="ob-ikincil" disabled={mesgul} onClick={() => { setHal("soru"); setHata(""); }}>Vazgeç</button>;
  return (
    <div className={"karar-kutu" + (buyuk ? " buyuk-karar" : "")}>
      {hal === "soru" && <div className="karar-sira"><button type="button" className="ob-olur" onClick={() => setHal("emin")}>Olur</button><button type="button" className="ob-ikincil" onClick={() => setHal("duzelt")}>Düzelt</button></div>}
      {hal === "emin" && <div className="karar-sira"><button type="button" className="ob-olur" disabled={mesgul} onClick={() => gonder(null)}>{hepsi && hepsi.length > 1 ? `Evet, ${hepsi.length} dil de çıksın` : "Evet, çıksın"}</button>{geri}</div>}
      {hal === "duzelt" && (
        <form className="karar-form" onSubmit={(e) => { e.preventDefault(); if (yazi.trim()) gonder(yazi.trim()); }}>
          <label>Ne değişsin?<textarea rows={2} maxLength={600} autoFocus value={yazi} onChange={(e) => setYazi(e.target.value)} placeholder="Örnek: son cümle daha yavaş okunsun" /></label>
          <div className="karar-sira"><button type="submit" className="dugme" disabled={mesgul || !yazi.trim()}>Gönder</button>{geri}</div>
        </form>)}
      {hal === "bitti" && <p className={"karar-oldu" + (olur ? "" : " dz")} role="status">{olur ? uye ? `Olur verdin. ${UYE_SONUC}` : "Olur verdin, takvime girecek." : uye ? "Düzeltme isteğin iletildi." : "Düzeltmeye gitti, yeni sürümü bekleniyor."}</p>}
      {hata && <p className="mesaj hata" role="alert">{hata}</p>}
    </div>
  );
}

/** Panel'de hazır bir isteğe karar: yalnız kimliği ve adı yeter. */
export const IsKarari = ({ id, ad }: { id: string; ad: string }) => <Karar v={{ id, ad, marka: "", dil: "", yer: "", kapak: null, video: null, link: null, durum: "bekliyor", karar: { tur: "is" } }} />;

const Oynat = () => <span className="oynat"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 2.5l9 5.5-9 5.5z" /></svg></span>;
export function Kapak({ v }: { v: OlurVideo }) {
  const izlenir = v.video || v.link || v.karar?.tur === "ajans";
  return <span className="kapak">{v.kapak ? <img src={v.kapak} alt="" loading="lazy" /> : v.video ? <video src={v.video + "#t=1"} muted playsInline preload="metadata" tabIndex={-1} aria-hidden="true" /> : <span className="kapak-yok">{v.marka}</span>}{izlenir && <Oynat />}</span>;
}
export const Rozet = ({ v }: { v: OlurVideo }) => <span className={"dr dr-" + v.durum}>{DURUM_ADI[v.durum]}</span>;

/** İstenen düzeltme; yeni sürümü geldiyse bunu da söyler. */
export const Istenen = ({ v }: { v: OlurVideo }) => v.istenen ? <p className="istenen">{v.durum === "bekliyor" && <b>Yeni sürüm</b>}İstediğin: “{v.istenen}”</p> : null;

/** Kapak kartı: dokununca video açılır. */
export function VideoKarti({ v, ac }: { v: OlurVideo; ac: (v: OlurVideo) => void }) {
  return (
    <button type="button" className="video-karti" onClick={() => ac(v)}>
      <Kapak v={v} /><Rozet v={v} /><b>{v.ad}</b><span className="soluk">{v.marka} · {v.yer}</span>
    </button>
  );
}

function Film({ v }: { v: OlurVideo }) {
  const ajans = v.karar?.tur === "ajans" && !v.video, [adres, setAdres] = useState(ajans ? null : v.video), [hata, setHata] = useState("");
  // Onay kapısındaki video kapalı depoda parçalar hâlinde durur, burada birleştirilir.
  useEffect(() => {
    if (!ajans) return;
    let url = "", bitti = false;
    (async () => {
      const s = await ajansIste("?video=" + encodeURIComponent(v.id));
      const p = await Promise.all((s.parcalar as string[]).map(async (a) => { const r = await fetch(a); if (!r.ok) throw new Error("Video şu an getirilemedi."); return r.blob(); }));
      const b = new Blob(p, { type: "video/mp4" });
      if (b.size !== s.boy) throw new Error("Video eksik geldi. Yeniden dene.");
      if (!bitti) setAdres(url = URL.createObjectURL(b));
    })().catch((e) => { if (!bitti) setHata((e as Error).message); });
    return () => { bitti = true; if (url) URL.revokeObjectURL(url); };
  }, [ajans, v.id]);
  if (adres) return <video src={adres} poster={v.kapak ?? undefined} controls playsInline autoPlay />;
  return <>{v.kapak ? <img src={v.kapak} alt="" /> : <span className="kapak-yok">{v.marka}</span>}
    {(ajans || hata) && <span className="film-not" role="status">{hata || "Video getiriliyor"}</span>}</>;
}

/** Videoyu izleme ekranı. `ac` ile açılır. */
export function useIzle(bitti?: (s: Sonuc) => void): [(v: OlurVideo) => void, ReactNode] {
  const [v, setV] = useState<OlurVideo | null>(null), kutu = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (v) kutu.current?.showModal(); }, [v]);
  return [setV, v && (
    <dialog ref={kutu} className="izle" aria-labelledby="izle-ad" onClose={() => setV(null)} onClick={(e) => { if (e.target === kutu.current) kutu.current.close(); }}>
      <div className="izle-ic">
        <header><button type="button" className="izle-geri" onClick={() => kutu.current?.close()}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3L5 8l5 5" /></svg>Kapat</button><Rozet v={v} /></header>
        <div className="izle-film"><div><Film key={v.id} v={v} /></div></div>
        <div className="izle-alt">
          <p className="soluk">{[v.marka, v.dil].filter(Boolean).join(" · ")}</p><h2 id="izle-ad">{v.ad}</h2><Istenen v={v} />
          {v.durum === "bekliyor" ? <Karar v={v} buyuk bitti={bitti} /> : <p className="soluk">{v.yer}</p>}
          {v.neden && <p className="mesaj hata">{v.neden}</p>}
          <Planla key={v.id} v={v} />
          {!!v.adimlar?.length && <details className="yapilis"><summary>Nasıl yapıldı</summary><ol>{v.adimlar.map((a, i) => <li key={i}><AdimYazisi a={a} /></li>)}</ol></details>}
          {v.link && <a href={v.link} target="_blank" rel="noopener">{v.durum === "yayinda" ? "Paylaşımı aç" : "Videoyu aç"}</a>}
        </div>
      </div>
    </dialog>
  )];
}
