import type { ReactNode } from "react";
import { ekOku, fotoLinkleri } from "@/lib/ekler";
import { DILLER, IS_DURUMU, MARKA_ALANLARI, type Harcama, type Is, type MarkaBilgisi } from "@/lib/istek";

const gunYaz = (iso: string) => new Date(iso.slice(0, 10) + "T12:00:00Z").toLocaleDateString("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" });

/** İsteğin ekleri: fotoğraflar, örnek linkler, hazır metin. */
async function EkListesi({ ekler }: { ekler: unknown }) {
  const e = ekOku(ekler), link = await fotoLinkleri(e.foto).catch((h) => (console.error("istek fotoğrafı açılamadı", h), null));
  return (
    <>
      {e.foto.length > 0 && (link ? <ul className="ek-foto">{e.foto.map((y, i) => link.has(y) && <li key={y}><a href={link.get(y)} target="_blank" rel="noopener noreferrer"><img src={link.get(y)} alt={`Eklenen fotoğraf ${i + 1}`} loading="lazy" /></a></li>)}</ul> : <p className="soluk kucuk">{e.foto.length} fotoğraf eklendi, şu an açılamıyor.</p>)}
      {e.linkler.length > 0 && <div><p className="soluk kucuk">Benzeri istenen örnekler</p><ul className="ek-adres">{e.linkler.map((l) => <li key={l}><a href={l} target="_blank" rel="noopener noreferrer nofollow">{l}</a></li>)}</ul></div>}
      {e.metin && <details><summary>Hazır metin</summary><p className="prompt">{e.metin}</p></details>}
    </>
  );
}

export function IsKarti({ is, harcanan, ust, children }: { is: Is; harcanan: Harcama; ust?: string; children?: ReactNode }) {
  const [renk, ad] = IS_DURUMU[is.durum] ?? ["notr", is.durum];
  return (
    <article className="kart yigin">
      <h2>{is.baslik} <span className={"rozet " + renk}>{ad}</span></h2>
      <p className="soluk kucuk">{[ust, is.diller.map((d) => DILLER[d as keyof typeof DILLER] ?? d).join(", "), is.istenen_gun && `${gunYaz(is.istenen_gun)} için`,
        is.kredi_sinir != null && `${harcanan.goruntu} / ${is.kredi_sinir} görüntü kredisi`, harcanan.ses > 0 && `${harcanan.ses} ses kredisi`].filter(Boolean).join(" · ")}</p>
      <p className="prompt">{is.prompt}</p>
      <EkListesi ekler={is.ekler} />
      {is.cevap && <p className="mesaj bilgi">{is.cevap}</p>}
      {is.duzeltme && <p className="soluk">İstenen düzeltme: {is.duzeltme}</p>}
      {is.onizleme && <p><a href={is.onizleme} target="_blank" rel="noopener">Önizlemeyi aç</a></p>}
      {children}
    </article>
  );
}

export function MarkaMetni({ m }: { m: MarkaBilgisi }) {
  return <dl className="marka-metni">{MARKA_ALANLARI.filter(([k]) => m[k]).map(([k, ad]) => <div key={k}><dt>{ad}</dt><dd className="prompt">{m[k]}</dd></div>)}</dl>;
}
