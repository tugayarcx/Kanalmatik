import { Kabuk } from "@/components/Kabuk";
import { oturum } from "@/lib/oturum";
import { uretimVar } from "@/lib/uretim";
import { cikis } from "../giris/eylemler";
import { alanSec } from "./eylemler";

export default async function PanelDuzen({ children }: { children: React.ReactNode }) {
  const { profil, alanlar, alan } = await oturum();
  return (
    <Kabuk admin={!!profil?.yonetici} menu={!!alan} uretim={!!alan && await uretimVar(alan.id)} alt={<>
      {alanlar.length > 1 && (
        <form action={alanSec} className="alan-sec">
          <select name="id" defaultValue={alan?.id} aria-label="Çalışma alanı">
            {alanlar.map((a) => <option key={a.id} value={a.id}>{a.ad}</option>)}
          </select>
          <button className="dugme ikincil" type="submit">Geç</button>
        </form>
      )}
      <div className="ben-kim"><b>{profil?.ad || profil?.email}</b>{alanlar.length === 1 && <span className="soluk kucuk">{alan?.ad}</span>}</div>
      <form action={cikis}><button className="yazi-dugme" type="submit">Çıkış yap</button></form>
    </>}>{children}</Kabuk>
  );
}
