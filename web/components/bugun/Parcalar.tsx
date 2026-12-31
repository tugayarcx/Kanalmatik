import Link from "next/link";
import type { BugunVerisi } from "@/lib/bugun";

export const Nokta = ({ renk }: { renk: string }) => <i className="bg-nokta" style={{ background: renk }} aria-hidden="true" />;

/** Marka süzgeci: seçim adreste durur, sayfa sunucuda yeniden kurulur. */
export function MarkaCipleri({ v, yol }: { v: BugunVerisi; yol: string }) {
  if (v.tumMarkalar.length < 2) return null;
  return (
    <nav className="bg-cipler" aria-label="Markaya göre süz">
      <Link href={yol} aria-current={v.secili ? undefined : "true"}>Bütün markalar</Link>
      {v.tumMarkalar.map((m) => <Link key={m.id} href={`${yol}?m=${m.id}`} aria-current={v.secili === m.id ? "true" : undefined}><Nokta renk={m.renk} />{m.ad}</Link>)}
    </nav>
  );
}

/** Dolu gün pili: hedef kadar kutu, 3 gün ve altı kırmızı. */
export function GunPili({ gun, hedef }: { gun: number; hedef: number | null }) {
  const n = Math.max(hedef ?? 7, Math.min(gun, 10));
  return (
    <span className={"bg-pil" + (gun <= 3 ? " az" : "")}>
      <b>{gun} gün</b>
      <span role="img" aria-label={`${gun} gün dolu${hedef ? `, hedef ${hedef}` : ""}`}>{Array.from({ length: n }, (_, i) => <i key={i} className={i < gun ? "dolu" : undefined} />)}</span>
    </span>
  );
}

export const Artis = ({ n }: { n: number | null }) => n == null ? <small className="soluk">yeni</small> : <small className={n > 0 ? "bg-arti" : "soluk"}>{n > 0 ? "+" : ""}{n.toLocaleString("tr-TR")}</small>;

export const Bos = () => <section className="bos-sayfa"><h1>Kayıt henüz gelmedi</h1><p className="soluk">Ajansın kaydı gelince bugünün özeti burada görünür.</p></section>;
