import { Logo } from "@/components/Logo";
import { Nav } from "@/components/Nav";
import { oturum } from "@/lib/oturum";
import { cikis } from "../giris/eylemler";
import { alanSec } from "./eylemler";

export default async function PanelDuzen({ children }: { children: React.ReactNode }) {
  const { profil, alanlar, alan } = await oturum();
  return (
    <div className="kap">
      <header className="ustbar">
        <Logo href="/panel" />
        <span className="bosluk" />
        {alanlar.length > 1 && (
          <form action={alanSec} className="satir">
            <select name="id" defaultValue={alan?.id} aria-label="Çalışma alanı">
              {alanlar.map((a) => <option key={a.id} value={a.id}>{a.ad}</option>)}
            </select>
            <button className="dugme ikincil" type="submit">Geç</button>
          </form>
        )}
        {alanlar.length === 1 && <span className="soluk">{alan?.ad}</span>}
        <span className="soluk kucuk">{profil?.ad || profil?.email}</span>
        <form action={cikis}><button className="dugme ikincil" type="submit">Çıkış</button></form>
      </header>
      {alan && <Nav admin={!!profil?.yonetici} />}
      <main>{children}</main>
    </div>
  );
}
