import Link from "next/link";
import { BANT_ETIKET, BANT_KART, BANT_SVG } from "@/lib/bantCizim";
import type { OlurVerisi } from "@/lib/olur";

const DURAKLAR = [["fikir", "Fikir"], ["senaryo", "Senaryo"], ["ses", "Ses"], ["kurgu", "Kurgu"], ["yayin", "Yayın"]] as const;
const kacis = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** İzometrik üretim bandı. Olur kapısının önünde gerçekten bekleyen videolar durur (en çok üçü). */
export function Bant({ v }: { v: Pick<OlurVerisi, "bekleyen" | "durak" | "siradaki"> }) {
  const svg = BANT_SVG.replace(/%%B(\d)%%/g, (_, i) => {
    const x = v.bekleyen[+i], k = BANT_KART[+i];
    return !x ? "" : x.kapak ? k.kapakli.replace("%%K%%", () => kacis(x.kapak!)) : k.bos;
  });
  const yer = (k: string) => ({ left: BANT_ETIKET[k][0] + "%", top: BANT_ETIKET[k][1] + "%" });
  return (
    <div className="bant">
      <div className="bant-sahne">
        <div dangerouslySetInnerHTML={{ __html: svg }} />
        {DURAKLAR.map(([k, ad]) => <span key={k} className={"bant-et d-" + k} style={yer(k)}><i /><b>{ad}</b>{v.durak[k] > 0 && v.durak[k]}</span>)}
        <Link href={v.bekleyen.length ? "#olur" : "#nasil"} className="bant-et bant-olur" style={yer("olur")}>Olur{v.durak.olur > 0 && ` ${v.durak.olur}`}</Link>
      </div>
      <p>{v.siradaki}</p>
    </div>
  );
}
