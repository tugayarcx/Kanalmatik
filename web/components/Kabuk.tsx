import Link from "next/link";
import type { ReactNode } from "react";
import { cikis } from "@/app/giris/eylemler";
import { bekleyenSayisi } from "@/lib/istek";
import { AJANS, acikMenu, menuKur, type Baglanti } from "@/lib/menu";
import { oturum } from "@/lib/oturum";
import { uretimVar } from "@/lib/uretim";
import { AlanSec } from "./AlanSec";
import { Logo } from "./Logo";
import { UstMenu } from "./UstMenu";

function Iskelet({ ev, ust, diger, alt, children }: { ev: string; ust: Baglanti[]; diger?: Baglanti[]; alt?: ReactNode; children: ReactNode }) {
  return (
    <div className="kabuk">
      <header className="ust"><div className="ust-ic"><Logo href={ev} sinif="ad" /><UstMenu ust={ust} diger={diger} alt={alt} /></div></header>
      <main>{children}</main>
    </div>
  );
}

/** Girişli sayfaların iskeleti: üstte ajans ekranıyla aynı satır, gerisi "Menü" içinde. */
export async function Kabuk({ children }: { children: ReactNode }) {
  const { profil, alanlar, alan } = await oturum(), admin = !!profil?.yonetici;
  const [bekleyen, uretim] = await Promise.all([admin ? bekleyenSayisi() : undefined, alan ? uretimVar(alan.id) : false]);
  const { ust, diger } = alan || admin ? menuKur({ admin, uretim, ...bekleyen }) : { ust: [], diger: [] };
  return (
    <Iskelet ev={admin ? AJANS : "/panel"} ust={ust.filter((b) => !b.yol.includes("#"))} diger={diger} alt={<>
      <div className="ben-kim"><b>{profil?.ad || profil?.email}</b>{alanlar.length === 1 && <span className="soluk kucuk">{alan?.ad}</span>}</div>
      {admin && alan && <Link className="yazi-dugme" href="/panel/baslangic">Yeni alan aç</Link>}
      <form action={cikis}><button className="yazi-dugme" type="submit">Çıkış yap</button></form>
    </>}>
      <AlanSec alanlar={alanlar.map(({ id, ad }) => ({ id, ad }))} secili={alan?.id} />
      {children}
    </Iskelet>
  );
}

/** Girişsiz sayfaların iskeleti. */
export const AcikIskelet = ({ uretim, children }: { uretim?: boolean; children: ReactNode }) =>
  <Iskelet ev="/" ust={acikMenu(uretim)} alt={<Link className="yazi-dugme" href="/giris">Yönetici girişi</Link>}>{children}</Iskelet>;
