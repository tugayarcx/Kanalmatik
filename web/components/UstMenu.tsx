"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { AJANS, type Baglanti } from "@/lib/menu";

/** Ajans sayfası panel iskeletinin dışındadır, tam sayfa olarak açılır. */
function Bag({ b, yol, sinif }: { b: Baglanti; yol: string; sinif?: string }) {
  const buradayim = yol === b.yol || (b.yol === "/panel/uretim" || b.yol === "/uretim") && yol.startsWith(b.yol + "/");
  const o = { href: b.yol, className: sinif, "aria-current": buradayim ? ("page" as const) : undefined };
  const ic = <>{b.ad}{!!b.sayi && <span className="ust-sayi">{b.sayi}</span>}</>;
  return b.yol.startsWith(AJANS) ? <a {...o}>{ic}</a> : <Link {...o}>{ic}</Link>;
}

export function UstMenu({ ust, diger = [], alt }: { ust: Baglanti[]; diger?: Baglanti[]; alt?: ReactNode }) {
  const yol = usePathname(), kutu = useRef<HTMLDetailsElement>(null), toplam = diger.reduce((t, b) => t + (b.sayi ?? 0), 0);
  useEffect(() => {
    const kapat = () => { if (kutu.current) kutu.current.open = false; };
    const bas = (e: PointerEvent) => { if (!kutu.current?.contains(e.target as Node)) kapat(); };
    const tus = (e: KeyboardEvent) => { if (e.key === "Escape") kapat(); };
    kapat();
    addEventListener("pointerdown", bas); addEventListener("keydown", tus);
    return () => { removeEventListener("pointerdown", bas); removeEventListener("keydown", tus); };
  }, [yol]);
  return (
    <>
      <nav className="sekmeler" aria-label="Bölümler">{ust.map((b, i) => <Bag key={b.yol} b={b} yol={yol} sinif={i ? "gizlenir" : undefined} />)}</nav>
      <details className="ust-menu" ref={kutu}>
        <summary aria-label={"Menü" + (toplam ? `, ${toplam} karar bekliyor` : "")}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" /></svg><span className="yz">Menü</span>
          {toplam > 0 && <span className="ust-sayi">{toplam}</span>}
        </summary>
        <div className="ust-acilan">
          <div className="ust-dar">{ust.slice(1).map((b) => <Bag key={b.yol} b={b} yol={yol} />)}</div>
          {diger.map((b) => <Bag key={b.yol} b={b} yol={yol} />)}
          {alt && <div className="ust-alt">{alt}</div>}
        </div>
      </details>
    </>
  );
}
