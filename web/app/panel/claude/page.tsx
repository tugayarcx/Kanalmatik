import { EylemFormu, Gonder } from "@/components/Form";
import { alanliOturum } from "@/lib/oturum";
import { apiAnahtariIptal, apiAnahtariUret } from "../eylemler";
import { siteAdresi } from "@/lib/ayar";

export default async function Claude() {
  const { db, alan, yonetebilir, kullanici } = await alanliOturum();
  const { data: anahtarlar } = await db.from("api_anahtarlari").select("id, kullanici, ad, onek, yazabilir, son_kullanim, iptal, olusturma")
    .eq("calisma_alani", alan.id).is("iptal", null).eq("ajan", false).order("olusturma", { ascending: false });
  const site = siteAdresi();
  return (
    <>
      <header className="baslik"><h1>Claude</h1></header>
      <section className="kart yigin">
        <h2>Claude'a bağla</h2>
        <p className="soluk">
          Kanalmatik bir MCP sunucusudur. Claude'a eklediğinde Claude bu çalışma alanının hesaplarını, pillerini ve takvimini okur;
          planlama izni verdiysen Relay'e yeni paylaşım da planlar. Önce aşağıdan bir anahtar üret, sonra adresini Claude'a ekle.
        </p>
        <ol className="yigin" style={{ paddingLeft: 18, margin: 0 }}>
          <li><b>claude.ai, Claude masaüstü ve mobil:</b> Ayarlar › Bağlayıcılar (Connectors) › <i>Özel bağlayıcı ekle</i>. Ad: Kanalmatik. Adres:
            <p className="kod">{site}/api/mcp/km_…anahtarın…</p></li>
          <li><b>Claude Code:</b>
            <p className="kod">claude mcp add --transport http kanalmatik {site}/api/mcp --header "Authorization: Bearer km_…"</p></li>
        </ol>
        <p className="soluk kucuk">Anahtar bir şifredir: adresi kimseyle paylaşma. Sızdıysa aşağıdan iptal et, yenisini üret.</p>
      </section>
      <section className="kart yigin">
        <h3>Yeni anahtar</h3>
        <EylemFormu eylem={apiAnahtariUret} dugme="Anahtar üret">
          <label>Ad<input type="text" name="ad" placeholder="ör. Claude masaüstü" /></label>
          <label className="yan"><input type="checkbox" name="yazabilir" disabled={!yonetebilir} />
            Claude paylaşım planlayabilsin ve silebilsin {yonetebilir ? "" : "(yalnız yöneticiler)"}</label>
        </EylemFormu>
      </section>
      <section className="kart">
        <h3>Etkin anahtarlar</h3>
        {(anahtarlar || []).length === 0 ? <p className="soluk">Henüz anahtar yok.</p> : (
          <table>
            <thead><tr><th>Ad</th><th>Başı</th><th>İzin</th><th>Son kullanım</th><th /></tr></thead>
            <tbody>{(anahtarlar || []).map((a) => (
              <tr key={a.id}>
                <td>{a.ad}{a.kullanici === kullanici.id ? "" : <span className="soluk kucuk"> (başkasının)</span>}</td>
                <td><code>{a.onek}…</code></td>
                <td>{a.yazabilir ? <span className="rozet uyari">okur + planlar</span> : <span className="rozet notr">yalnız okur</span>}</td>
                <td className="soluk kucuk">{a.son_kullanim ? new Date(a.son_kullanim).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" }) : "hiç"}</td>
                <td><form action={apiAnahtariIptal}><input type="hidden" name="id" value={a.id} /><Gonder sinif="dugme tehlike">İptal</Gonder></form></td>
              </tr>))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
