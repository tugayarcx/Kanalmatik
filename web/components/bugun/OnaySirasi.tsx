"use client";
import { useState } from "react";
import type { OlurVideo } from "@/lib/olurTipleri";
import { Istenen, Kapak, Karar, useIzle, type Sonuc } from "@/components/olur/Izle";

/** Aynı videonun dilleri tek satırdır: tek karar hepsine gider, dile dokununca o dil izlenir. */
const anahtar = (x: OlurVideo) => x.karar?.tur === "ajans" ? `${x.karar.m}|${x.ad}` : x.id;
const ILK = 5;

export function OnaySirasi({ bekleyen, duzeltmede }: { bekleyen: OlurVideo[]; duzeltmede: OlurVideo[] }) {
  const [sonuc, setSonuc] = useState<Sonuc | null>(null), [ac, izle] = useIzle(setSonuc), [hepsi, setHepsi] = useState(false);
  const grup = new Map<string, OlurVideo[]>();
  for (const x of bekleyen) grup.set(anahtar(x), [...(grup.get(anahtar(x)) ?? []), x]);
  const l = [...grup.values()], gorunen = hepsi ? l : l.slice(0, ILK);
  return (
    <section id="olur" className="bg-kart bg-onay">
      <div className="bg-bas"><h2>Olurunu bekleyenler</h2>{bekleyen.length > 0 && <span className="soluk kucuk">{bekleyen.length} video</span>}</div>
      {sonuc && <p className={"karar-sonuc" + (sonuc.olur ? "" : " dz")} role="status"><b>{sonuc.olur ? "Olur verdin" : "Düzeltmeye gitti"}</b>“{sonuc.ad}”. {sonuc.olur ? "Takvime girecek." : "Yeni sürümü gelince burada yeniden olurunu bekler."}</p>}
      {!l.length && <p className="ob-bos">Şu an bekleyen video yok.</p>}
      {gorunen.map((g) => { const x = g[0]; return (
        <article key={anahtar(x)} className="bg-satir">
          <button type="button" className="kucuk-kapak" aria-label={`${x.ad} videosunu izle`} onClick={() => ac(x)}><Kapak v={x} /></button>
          <div className="bg-yazi">
            <h3>{x.ad}</h3>
            <p className="soluk">{x.marka}{g.length === 1 && <> · {[x.dil, x.yer].filter((y, i, d) => y && d.indexOf(y) === i).join(" · ")}</>}</p>
            {g.length > 1 && <div className="bg-diller" role="group" aria-label="Dil seç, izle">{g.map((d) => <button key={d.id} type="button" onClick={() => ac(d)}>{d.dil} · {d.yer}</button>)}</div>}
            <Istenen v={x} />
          </div>
          <Karar v={x} hepsi={g} bitti={setSonuc} />
        </article>); })}
      {l.length > ILK && <button type="button" className="bg-daha" aria-expanded={hepsi} onClick={() => setHepsi(!hepsi)}>{hepsi ? "Daha az göster" : `${l.length - ILK} video daha`}</button>}
      {duzeltmede.length > 0 && <p className="soluk kucuk">Düzeltmede, yeni sürümü bekleniyor: {duzeltmede.map((x) => x.ad).filter((a, i, d) => d.indexOf(a) === i).join(", ")}.</p>}
      {izle}
    </section>
  );
}
