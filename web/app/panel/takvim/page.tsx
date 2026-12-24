import { Tazeleniyor } from "@/components/Tazeleniyor";
import { alanliOturum } from "@/lib/oturum";
import { alanDurumu } from "@/lib/durum";
import { arkadaTazele } from "@/lib/senk";

const GUN = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const DURUM: Record<string, string> = { scheduled: "planlı", published: "yayında", failed: "hata", publishing: "yükleniyor" };

export const maxDuration = 60; // arka plandaki eşitleme için

export default async function Takvim() {
  const { db, alan } = await alanliOturum();
  const tazeleniyor = await arkadaTazele(alan.id, 10);
  const d = await alanDurumu(db, alan.id);
  return (
    <>
    <header className="baslik"><div><h1>Takvim</h1><p className="soluk">Saatler İstanbul saati. Yeşil yayında, sarı planlı, kırmızı hata.</p></div>{tazeleniyor && <Tazeleniyor />}</header>
    <section className="kart takvim">
      <table>
        <thead><tr><th>Hesap</th>{d.gunler.map((g) => (
          <th key={g} className={g === d.bugun ? "bugun" : ""}>{+g.slice(8)}<br /><span className="soluk">{GUN[new Date(g + "T12:00:00Z").getUTCDay()]}</span></th>))}</tr></thead>
        <tbody>
          {d.hesaplar.map((h) => (
            <tr key={h.id}>
              <th style={{ whiteSpace: "nowrap" }}>{h.gorunen_ad || `${h.kanal} · ${h.dil.toUpperCase()} ${h.platform === "instagram" ? "IG" : h.platform === "youtube" ? "YT" : "TT"}`}</th>
              {d.gunler.map((g) => {
                const p = d.paylasimlar.filter((x) => x.hesap === h.id && x.yerel_gun === g);
                return (
                  <td key={g} className={g === d.bugun ? "bugun" : ""}>
                    {p.length ? p.map((x, i) => {
                      const ic = <span className={"hucre " + x.durum} title={`${x.baslik || ""} · ${DURUM[x.durum] || x.durum}${x.hata ? " · " + x.hata : ""}`}>{x.yerel_saat}</span>;
                      return x.url?.startsWith("https://") ? <a key={i} href={x.url} target="_blank" rel="noopener">{ic}</a> : <span key={i}>{ic}</span>;
                    }) : <span className="hucre bos">·</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
    </>
  );
}
