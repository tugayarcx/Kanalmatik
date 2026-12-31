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

/** Telefondaki alt sekmelerin simgeleri, yola göre. */
const SIMGE: Record<string, ReactNode> = {
  "/panel/bugun": <path d="M3.5 10 11 3.5 18.5 10v8h-5v-5h-5v5h-5z" />,
  "/panel/videolar": <><circle cx="11" cy="11" r="8" /><path d="m7.5 11.2 2.4 2.4 4.6-5" /></>,
  "/panel/hafta": <><rect x="3.5" y="4.5" width="15" height="14" rx="3" /><path d="M3.5 9h15M7.5 2.8v3M14.5 2.8v3" /></>,
  "/panel/izlenme": <path d="M4 18v-7M9 18V5M14 18V9M19 18v-5" />,
  "/panel/hesaplar": <><rect x="3.5" y="3.5" width="6" height="6" rx="1.5" /><rect x="12.5" y="3.5" width="6" height="6" rx="1.5" /><rect x="3.5" y="12.5" width="6" height="6" rx="1.5" /><rect x="12.5" y="12.5" width="6" height="6" rx="1.5" /></>,
};

/** `sabit`: sekmeler dar pencerede gizlenmez, telefonda ekranın altına iner. */
export function UstMenu({ ust, diger = [], alt, sabit }: { ust: Baglanti[]; diger?: Baglanti[]; alt?: ReactNode; sabit?: boolean }) {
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
      <nav className={"sekmeler" + (sabit ? " sabit" : "")} aria-label="Bölümler">{ust.map((b, i) => <Bag key={b.yol} b={b} yol={yol} sinif={i && !sabit ? "gizlenir" : undefined} />)}</nav>
      {sabit && <nav className="alt-sekme" aria-label="Bölümler">{ust.map((b) => (
        <Link key={b.yol} href={b.yol} aria-current={yol === b.yol ? "page" : undefined}>
          <svg viewBox="0 0 22 22" aria-hidden="true">{SIMGE[b.yol]}</svg>{b.ad}{!!b.sayi && <span className="ust-sayi">{b.sayi}</span>}
        </Link>))}</nav>}
      <details className="ust-menu" ref={kutu}>
        <summary aria-label={"Menü" + (toplam ? `, ${toplam} karar bekliyor` : "")}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" /></svg><span className="yz">Menü</span>
          {toplam > 0 && <span className="ust-sayi">{toplam}</span>}
        </summary>
        <div className="ust-acilan">
          <div className="ust-dar">{(sabit ? [] : ust.slice(1)).map((b) => <Bag key={b.yol} b={b} yol={yol} />)}</div>
          {diger.map((b) => <Bag key={b.yol} b={b} yol={yol} />)}
          {alt && <div className="ust-alt">{alt}</div>}
        </div>
      </details>
    </>
  );
}
