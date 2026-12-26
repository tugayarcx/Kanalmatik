import type { ReactNode } from "react";
import { siraliKonular, type Konu, type UretimDurumu } from "@/lib/uretim";

export function konuOzeti(d: UretimDurumu) {
  const acik = d.havuz.filter((k) => !d.secim.atla.includes(k.id)).length;
  return `Ajan Masalsı Tarih videolarını bu sırayla yapar. Havuzda ${acik} konu var${d.bakiye != null ? `, Higgsfield bakiyesi ${d.bakiye} kredi` : ""}.`;
}

export function Konular({ d, dugmeler }: { d: UretimDurumu; dugmeler?: (k: Konu) => ReactNode }) {
  if (!d.havuz.length) return <p className="kart soluk">Havuzda konu yok.</p>;
  return (
    <ol className="konular">
      {siraliKonular(d.havuz, d.secim).map((k) => {
        const atla = d.secim.atla.includes(k.id);
        return (
          <li key={k.id} className={"kart" + (atla ? " atlandi" : "")}>
            <div><h2>{k.ad} {d.secim.hemen.includes(k.id) ? <span className="rozet kotu">ilk turda üretilecek</span> : atla ? <span className="rozet notr">atlanıyor</span> : d.secim.one.includes(k.id) && <span className="rozet uyari">öne alındı</span>}</h2>
              <p>{k.kanca}</p><p className="soluk kucuk">{k.yer}{k.kredi ? ` · yaklaşık ${k.kredi} kredi` : ""}</p></div>
            {dugmeler && <div className="satir">{dugmeler(k)}</div>}
          </li>
        );
      })}
    </ol>
  );
}
