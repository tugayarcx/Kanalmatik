import Link from "next/link";
import { Kabuk } from "@/components/Kabuk";
import { onayBekleyen } from "@/lib/istek";
import { oturum } from "@/lib/oturum";
import { uretimVar } from "@/lib/uretim";
import { cikis } from "../giris/eylemler";
import { alanSec } from "./eylemler";

export default async function PanelDuzen({ children }: { children: React.ReactNode }) {
  const { profil, alanlar, alan } = await oturum();
  return (
    <Kabuk admin={!!profil?.yonetici} onay={profil?.yonetici ? await onayBekleyen() : 0} menu={!!alan} uretim={!!alan && await uretimVar(alan.id)} alt={<>
      {alanlar.length > 1 && (
        <form action={alanSec} className="alan-sec">
          <select name="id" defaultValue={alan?.id} aria-label="Çalışma alanı">
            {alanlar.map((a) => <option key={a.id} value={a.id}>{a.ad}</option>)}
          </select>
          <button className="dugme ikincil" type="submit">Geç</button>
        </form>
      )}
      {profil?.yonetici && alan && <Link className="yazi-dugme" href="/panel/baslangic">Yeni alan aç</Link>}
      <div className="ben-kim"><b>{profil?.ad || profil?.email}</b>{alanlar.length === 1 && <span className="soluk kucuk">{alan?.ad}</span>}</div>
      <form action={cikis}><button className="yazi-dugme" type="submit">Çıkış yap</button></form>
    </>}>{children}</Kabuk>
  );
}
